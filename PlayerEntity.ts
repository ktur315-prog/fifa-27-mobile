import * as THREE from 'three';
import { AnimationController } from '../animation/AnimationController';
import { modelAssetManager } from '../assets/ModelAssetManager';
import { RiggedPlayerBuild } from '../rigging/AutoRigger';
import { AnimationName, KitColors, PlayerMeta, PlayerPosition } from '../types';
import { HALF_LENGTH, HALF_WIDTH } from '../stadium/PitchDimensions';

export type PendingKickType =
  | 'short_pass'
  | 'long_pass'
  | 'through_ball'
  | 'lob_pass'
  | 'shot_low'
  | 'shot_power'
  | 'shot_finesse'
  | 'volley'
  | 'header'
  | 'gk_throw'
  | 'gk_kick';

export interface PendingKick {
  type: PendingKickType;
  timer: number;
  vx: number;
  vy: number;
  vz: number;
  spinY: number;
  targetTeammateId?: string;
}

export class PlayerEntity {
  public readonly id: string;
  public readonly team: 'home' | 'away';
  public readonly meta: PlayerMeta;
  public readonly role: PlayerPosition;
  public readonly isGoalkeeper: boolean;
  public readonly root: THREE.Group;
  public readonly rigBuild: RiggedPlayerBuild;
  public readonly anim: AnimationController;

  public position = new THREE.Vector3();
  public velocity = new THREE.Vector3();
  public facingAngle = 0; // radians; 0 = facing +Z
  public homeAnchor = new THREE.Vector3();

  public stamina = 1.0;
  public hasBall = false;
  public pickupCooldown = 0;
  public slideTimer = 0;
  public slideCooldown = 0;
  public slideDir = new THREE.Vector3();
  public stunTimer = 0;
  public skillTimer = 0;
  public pendingKick: PendingKick | null = null;
  public dribbleTouchPhase = 0;

  private selectionRing: THREE.Mesh;
  private contactShadow: THREE.Mesh;
  private arrowMesh: THREE.Mesh;
  private isControlled = false;

  constructor(
    scene: THREE.Scene,
    team: 'home' | 'away',
    meta: PlayerMeta,
    kit: KitColors,
    role: PlayerPosition
  ) {
    this.id = `${team}_${meta.id}`;
    this.team = team;
    this.meta = meta;
    this.role = role;
    this.isGoalkeeper = role === 'GK';

    this.root = new THREE.Group();
    this.rigBuild = modelAssetManager.createPlayerRig(kit, meta, this.isGoalkeeper);
    this.root.add(this.rigBuild.group);
    this.anim = new AnimationController(this.rigBuild.group);

    // Contact shadow beneath feet
    const shGeo = new THREE.CircleGeometry(0.42, 16);
    shGeo.rotateX(-Math.PI / 2);
    const shMat = new THREE.MeshBasicMaterial({
      color: '#000000',
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.contactShadow = new THREE.Mesh(shGeo, shMat);
    this.contactShadow.position.y = 0.025;
    this.root.add(this.contactShadow);

    // Controlled player ground ring
    const ringGeo = new THREE.RingGeometry(0.55, 0.72, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: team === 'home' ? '#10b981' : '#f59e0b',
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.selectionRing = new THREE.Mesh(ringGeo, ringMat);
    this.selectionRing.position.y = 0.035;
    this.selectionRing.visible = false;
    this.root.add(this.selectionRing);

    // Subtle facing triangle chevron on ground ring
    const arrowGeo = new THREE.ConeGeometry(0.16, 0.28, 3);
    arrowGeo.rotateX(Math.PI / 2);
    this.arrowMesh = new THREE.Mesh(arrowGeo, ringMat);
    this.arrowMesh.position.set(0, 0.04, 0.85);
    this.arrowMesh.visible = false;
    this.root.add(this.arrowMesh);

    scene.add(this.root);
  }

  public setControlled(controlled: boolean): void {
    this.isControlled = controlled;
    this.selectionRing.visible = controlled;
    this.arrowMesh.visible = controlled;
  }

  public setRingColor(hex: string): void {
    (this.selectionRing.material as THREE.MeshBasicMaterial).color.set(hex);
  }

  public getMaxSpeed(sprinting: boolean, withBall: boolean): number {
    const paceFactor = 0.9 + (this.meta.pace / 100) * 0.18;
    const base = sprinting && this.stamina > 0.08 ? 8.3 : 5.75;
    const dribblePenalty = withBall ? 0.92 : 1.0;
    return base * paceFactor * dribblePenalty;
  }

  public startPendingKick(kick: PendingKick, animName: AnimationName): void {
    this.pendingKick = kick;
    this.anim.playOneShot(animName, 1.05, 0.06);
  }

  public startSlideTackle(dirX: number, dirZ: number): void {
    if (this.slideTimer > 0 || this.slideCooldown > 0 || this.stunTimer > 0) return;
    const len = Math.hypot(dirX, dirZ);
    if (len > 0.01) {
      this.slideDir.set(dirX / len, 0, dirZ / len);
    } else {
      this.slideDir.set(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
    }
    this.facingAngle = Math.atan2(this.slideDir.x, this.slideDir.z);
    this.slideTimer = 0.72;
    this.slideCooldown = 1.15;
    this.velocity.copy(this.slideDir).multiplyScalar(9.6);
    this.anim.playOneShot('sliding_tackle', 1.0, 0.05);
  }

  public triggerSkillMove(): void {
    if (this.skillTimer > 0 || this.slideTimer > 0) return;
    this.skillTimer = 0.52;
    this.anim.playOneShot('skill_stepover', 1.1, 0.06);
  }

  public updateMovement(
    dt: number,
    desiredDirX: number,
    desiredDirZ: number,
    sprinting: boolean,
    allowInput: boolean
  ): void {
    if (this.pickupCooldown > 0) this.pickupCooldown = Math.max(0, this.pickupCooldown - dt);
    if (this.slideCooldown > 0) this.slideCooldown = Math.max(0, this.slideCooldown - dt);
    if (this.stunTimer > 0) this.stunTimer = Math.max(0, this.stunTimer - dt);
    if (this.skillTimer > 0) this.skillTimer = Math.max(0, this.skillTimer - dt);

    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
      // Grass deceleration during slide
      this.velocity.multiplyScalar(Math.exp(-3.4 * dt));
      this.position.addScaledVector(this.velocity, dt);
    } else if (this.stunTimer > 0) {
      this.velocity.multiplyScalar(Math.exp(-6.0 * dt));
      this.position.addScaledVector(this.velocity, dt);
    } else if (allowInput) {
      const mag = Math.hypot(desiredDirX, desiredDirZ);
      const maxSpd = this.getMaxSpeed(sprinting, this.hasBall);

      if (mag > 0.05) {
        const nx = desiredDirX / mag;
        const nz = desiredDirZ / mag;
        const targetSpeed = maxSpd * Math.min(mag, 1);
        const targetVx = nx * targetSpeed;
        const targetVz = nz * targetSpeed;

        // Smooth athletic acceleration & deceleration
        const accel = this.hasBall ? 10.5 : 13.0;
        const alpha = 1 - Math.exp(-accel * dt);
        this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, targetVx, alpha);
        this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, targetVz, alpha);

        // Smoothly turn towards movement direction
        const targetAngle = Math.atan2(nx, nz);
        let diff = targetAngle - this.facingAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.facingAngle += diff * (1 - Math.exp(-13 * dt));

        // Stamina drain & regen
        if (sprinting) {
          this.stamina = Math.max(0, this.stamina - dt * 0.085);
        } else {
          this.stamina = Math.min(1, this.stamina + dt * 0.045);
        }
      } else {
        const decelAlpha = 1 - Math.exp(-9.5 * dt);
        this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, 0, decelAlpha);
        this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, 0, decelAlpha);
        if (this.velocity.lengthSq() < 0.01) this.velocity.set(0, 0, 0);
        this.stamina = Math.min(1, this.stamina + dt * 0.09);
      }

      this.position.addScaledVector(this.velocity, dt);
    } else {
      this.velocity.set(0, 0, 0);
    }

    // Keep players inside pitch runoff margin
    this.position.x = THREE.MathUtils.clamp(this.position.x, -HALF_WIDTH - 2.5, HALF_WIDTH + 2.5);
    this.position.z = THREE.MathUtils.clamp(this.position.z, -HALF_LENGTH - 2.5, HALF_LENGTH + 2.5);
    this.position.y = 0;

    // Choose speed-matched locomotion clip
    if (!this.anim.isPlayingOneShot()) {
      const spd = Math.hypot(this.velocity.x, this.velocity.z);
      if (spd < 0.28) {
        this.anim.setLocomotion('idle', 1);
      } else if (this.hasBall) {
        if (spd > 6.4) {
          this.anim.setLocomotion('sprint', spd / 7.8);
        } else if (spd > 3.2) {
          this.anim.setLocomotion('dribble', spd / 5.2);
        } else {
          this.anim.setLocomotion('close_control', spd / 3.0);
        }
      } else if (spd < 2.5) {
        this.anim.setLocomotion('walk', spd / 1.9);
      } else if (spd < 6.4) {
        this.anim.setLocomotion('jog', spd / 5.0);
      } else {
        this.anim.setLocomotion('sprint', spd / 8.0);
      }
    }

    this.anim.update(dt);

    // Sync Three.js group transform
    this.root.position.copy(this.position);
    this.root.rotation.y = this.facingAngle;

    if (this.isControlled) {
      this.selectionRing.rotation.z += dt * 1.4;
    }
  }

  public dispose(): void {
    this.anim.dispose();
    this.root.parent?.remove(this.root);
    this.rigBuild.skinnedMeshes.forEach((m) => {
      if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
      else m.material.dispose();
    });
  }
}
