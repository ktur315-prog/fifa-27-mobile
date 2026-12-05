import * as THREE from 'three';
import {
  BALL_RADIUS,
  GOAL_DEPTH,
  GOAL_HALF_WIDTH,
  GOAL_HEIGHT,
  HALF_LENGTH,
  HALF_WIDTH,
  POST_RADIUS,
} from '../stadium/PitchDimensions';
import { audioEngine } from '../audio/AudioEngine';

export type BallOutEvent =
  | { type: 'goal'; scoringTeam: 'home' | 'away' }
  | { type: 'sideline'; side: 'left' | 'right'; x: number; z: number }
  | { type: 'endline'; end: 'home' | 'away'; x: number; z: number };

function createSoccerBallTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 256);

  // Classic pentagon/geometric match-ball panels
  ctx.fillStyle = '#111827';
  const centers: [number, number][] = [
    [64, 64],
    [192, 64],
    [320, 64],
    [448, 64],
    [128, 192],
    [256, 192],
    [384, 192],
    [0, 192],
    [512, 192],
  ];
  for (const [cx, cy] of centers) {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const px = cx + Math.cos(a) * 26;
      const py = cy + Math.sin(a) * 26;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Seam lines
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 3;
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class BallPhysics {
  public readonly mesh: THREE.Mesh;
  public readonly shadowMesh: THREE.Mesh;
  public position = new THREE.Vector3(0, BALL_RADIUS, 0);
  public velocity = new THREE.Vector3(0, 0, 0);
  public spin = new THREE.Vector3(0, 0, 0); // angular spin vector (curve/Magnus)

  public lastTouchTeam: 'home' | 'away' | null = null;
  public lastTouchPlayerName: string | null = null;
  public ownerId: string | null = null;
  public kickoffGraceTimer = 0;

  private readonly rollAxis = new THREE.Vector3();
  private readonly tmpCross = new THREE.Vector3();
  private readonly disposables: { dispose: () => void }[] = [];

  constructor(scene: THREE.Scene) {
    const tex = createSoccerBallTexture();
    const geo = new THREE.SphereGeometry(BALL_RADIUS, 20, 16);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.42,
      metalness: 0.05,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.castShadow = true;
    this.mesh.position.copy(this.position);

    // Ground contact shadow under ball
    const shGeo = new THREE.CircleGeometry(BALL_RADIUS * 1.4, 16);
    shGeo.rotateX(-Math.PI / 2);
    const shMat = new THREE.MeshBasicMaterial({
      color: '#000000',
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    this.shadowMesh = new THREE.Mesh(shGeo, shMat);
    this.shadowMesh.position.set(0, 0.02, 0);

    this.disposables.push(tex, geo, mat, shGeo, shMat);
    scene.add(this.mesh, this.shadowMesh);
  }

  public reset(x = 0, z = 0): void {
    this.position.set(x, BALL_RADIUS, z);
    this.velocity.set(0, 0, 0);
    this.spin.set(0, 0, 0);
    this.ownerId = null;
    this.syncVisuals(0);
  }

  public applyImpulse(vx: number, vy: number, vz: number, spinY = 0): void {
    this.velocity.set(vx, vy, vz);
    this.spin.set(0, spinY, 0);
    this.ownerId = null;
  }

  public update(dt: number, checkBounds = true): BallOutEvent | null {
    if (this.kickoffGraceTimer > 0) {
      this.kickoffGraceTimer = Math.max(0, this.kickoffGraceTimer - dt);
    }

    const onGround = this.position.y <= BALL_RADIUS + 0.015;

    // Gravity
    if (!onGround || this.velocity.y > 0) {
      this.velocity.y -= 14.5 * dt;
    }

    // Magnus curve in flight
    if (!onGround && this.spin.lengthSq() > 0.001) {
      this.tmpCross.crossVectors(this.spin, this.velocity).multiplyScalar(0.18 * dt);
      this.velocity.add(this.tmpCross);
    }

    // Air drag vs Ground rolling friction
    const drag = onGround ? Math.exp(-2.15 * dt) : Math.exp(-0.28 * dt);
    this.velocity.x *= drag;
    this.velocity.z *= drag;
    if (onGround && Math.hypot(this.velocity.x, this.velocity.z) < 0.04) {
      this.velocity.x = 0;
      this.velocity.z = 0;
    }

    // Integrate position
    this.position.addScaledVector(this.velocity, dt);

    // Ground bounce
    if (this.position.y < BALL_RADIUS) {
      this.position.y = BALL_RADIUS;
      if (this.velocity.y < -1.1) {
        this.velocity.y = -this.velocity.y * 0.62;
      } else {
        this.velocity.y = 0;
      }
    }

    // Goalpost & Crossbar collisions (z = ±HALF_LENGTH)
    for (const zSign of [-1, 1]) {
      const gz = zSign * HALF_LENGTH;
      if (Math.abs(this.position.z - gz) < POST_RADIUS + BALL_RADIUS + 0.25) {
        // Left & right goalposts
        for (const xSign of [-1, 1]) {
          const px = xSign * GOAL_HALF_WIDTH;
          if (this.position.y <= GOAL_HEIGHT + BALL_RADIUS) {
            const dx = this.position.x - px;
            const dz = this.position.z - gz;
            const dist = Math.hypot(dx, dz);
            const minD = POST_RADIUS + BALL_RADIUS;
            if (dist < minD && dist > 0.0001) {
              const nx = dx / dist;
              const nz = dz / dist;
              this.position.x = px + nx * minD;
              this.position.z = gz + nz * minD;
              const dot = this.velocity.x * nx + this.velocity.z * nz;
              if (dot < 0) {
                this.velocity.x -= 1.78 * dot * nx;
                this.velocity.z -= 1.78 * dot * nz;
                audioEngine.playPostHit();
              }
            }
          }
        }
        // Crossbar
        if (Math.abs(this.position.x) <= GOAL_HALF_WIDTH + BALL_RADIUS) {
          const dy = this.position.y - GOAL_HEIGHT;
          const dz = this.position.z - gz;
          const dist = Math.hypot(dy, dz);
          const minD = POST_RADIUS + BALL_RADIUS;
          if (dist < minD && dist > 0.0001) {
            const ny = dy / dist;
            const nz = dz / dist;
            this.position.y = GOAL_HEIGHT + ny * minD;
            this.position.z = gz + nz * minD;
            const dot = this.velocity.y * ny + this.velocity.z * nz;
            if (dot < 0) {
              this.velocity.y -= 1.78 * dot * ny;
              this.velocity.z -= 1.78 * dot * nz;
              audioEngine.playPostHit();
            }
          }
        }
      }

      // Inside goal net damping (keeps scored balls realistically inside the net pocket)
      const inGoalX = Math.abs(this.position.x) < GOAL_HALF_WIDTH - BALL_RADIUS * 0.5;
      const inGoalY = this.position.y < GOAL_HEIGHT - BALL_RADIUS * 0.3;
      const pastLine = zSign === 1 ? this.position.z > HALF_LENGTH : this.position.z < -HALF_LENGTH;
      const insideDepth = Math.abs(this.position.z) < HALF_LENGTH + GOAL_DEPTH;

      if (inGoalX && inGoalY && pastLine && insideDepth) {
        // Net back & side containment
        const maxZ = HALF_LENGTH + GOAL_DEPTH - BALL_RADIUS;
        if (Math.abs(this.position.z) >= maxZ) {
          this.position.z = zSign * maxZ;
          this.velocity.z *= -0.22;
          this.velocity.x *= 0.5;
        }
        if (Math.abs(this.position.x) >= GOAL_HALF_WIDTH - BALL_RADIUS) {
          this.position.x = Math.sign(this.position.x) * (GOAL_HALF_WIDTH - BALL_RADIUS);
          this.velocity.x *= -0.25;
        }
      }
    }

    this.syncVisuals(dt);

    if (!checkBounds) return null;

    // Goal detection (whole ball crosses goal line between posts & under crossbar)
    if (Math.abs(this.position.x) < GOAL_HALF_WIDTH - BALL_RADIUS * 0.4 && this.position.y < GOAL_HEIGHT) {
      if (this.position.z > HALF_LENGTH + BALL_RADIUS) {
        return { type: 'goal', scoringTeam: 'home' };
      }
      if (this.position.z < -HALF_LENGTH - BALL_RADIUS) {
        return { type: 'goal', scoringTeam: 'away' };
      }
    }

    // Sidelines (throw-ins)
    if (this.position.x > HALF_WIDTH + BALL_RADIUS * 1.8) {
      return {
        type: 'sideline',
        side: 'right',
        x: HALF_WIDTH,
        z: THREE.MathUtils.clamp(this.position.z, -HALF_LENGTH + 1, HALF_LENGTH - 1),
      };
    }
    if (this.position.x < -HALF_WIDTH - BALL_RADIUS * 1.8) {
      return {
        type: 'sideline',
        side: 'left',
        x: -HALF_WIDTH,
        z: THREE.MathUtils.clamp(this.position.z, -HALF_LENGTH + 1, HALF_LENGTH - 1),
      };
    }

    // Endlines (corners / goal kicks)
    if (this.position.z > HALF_LENGTH + BALL_RADIUS * 1.8) {
      return {
        type: 'endline',
        end: 'away',
        x: THREE.MathUtils.clamp(this.position.x, -HALF_WIDTH + 1, HALF_WIDTH - 1),
        z: HALF_LENGTH,
      };
    }
    if (this.position.z < -HALF_LENGTH - BALL_RADIUS * 1.8) {
      return {
        type: 'endline',
        end: 'home',
        x: THREE.MathUtils.clamp(this.position.x, -HALF_WIDTH + 1, HALF_WIDTH - 1),
        z: -HALF_LENGTH,
      };
    }

    return null;
  }

  private syncVisuals(dt: number): void {
    this.mesh.position.copy(this.position);

    // Realistic rolling rotation from ground velocity
    const speedXZ = Math.hypot(this.velocity.x, this.velocity.z);
    if (speedXZ > 0.02 && dt > 0) {
      this.rollAxis.set(this.velocity.z, 0, -this.velocity.x).normalize();
      const angle = (speedXZ * dt) / BALL_RADIUS;
      this.mesh.rotateOnWorldAxis(this.rollAxis, angle);
    }

    // Ground shadow tracks ball height
    this.shadowMesh.position.set(this.position.x, 0.02, this.position.z);
    const hFactor = THREE.MathUtils.clamp(1 - (this.position.y - BALL_RADIUS) / 8, 0.25, 1);
    this.shadowMesh.scale.setScalar(1.25 - hFactor * 0.25);
    (this.shadowMesh.material as THREE.MeshBasicMaterial).opacity = 0.36 * hFactor;
  }

  public dispose(): void {
    this.mesh.parent?.remove(this.mesh);
    this.shadowMesh.parent?.remove(this.shadowMesh);
    this.disposables.forEach((d) => d.dispose());
  }
}
