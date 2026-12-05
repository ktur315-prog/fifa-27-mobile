import * as THREE from 'three';
import { CameraPreset } from '../types';

export class CameraController {
  public readonly camera: THREE.PerspectiveCamera;
  public preset: CameraPreset = 'broadcast';

  private currentPos = new THREE.Vector3(-48, 25, 0);
  private currentTarget = new THREE.Vector3(0, 0.8, 0);
  private tmpDesiredPos = new THREE.Vector3();
  private tmpDesiredTarget = new THREE.Vector3();

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(44, aspect, 0.5, 420);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentTarget);
  }

  public setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  public setPreset(preset: CameraPreset): void {
    this.preset = preset;
  }

  public cyclePreset(): CameraPreset {
    const order: CameraPreset[] = ['broadcast', 'dynamic', 'close'];
    const idx = order.indexOf(this.preset);
    this.preset = order[(idx + 1) % order.length];
    return this.preset;
  }

  /**
   * Returns camera-projected XZ forward and right unit vectors so player movement
   * always aligns naturally with the current camera perspective.
   */
  public getCameraBasisXZ(): {
    forwardX: number;
    forwardZ: number;
    rightX: number;
    rightZ: number;
  } {
    const fx = this.currentTarget.x - this.currentPos.x;
    const fz = this.currentTarget.z - this.currentPos.z;
    const fLen = Math.hypot(fx, fz) || 1;
    const forwardX = fx / fLen;
    const forwardZ = fz / fLen;
    // Right = Forward x Up(0,1,0) => (-forwardZ, 0, forwardX)
    const rightX = -forwardZ;
    const rightZ = forwardX;
    return { forwardX, forwardZ, rightX, rightZ };
  }

  public updateMenuShowcase(dt: number, elapsed: number): void {
    const angle = elapsed * 0.16;
    const r = 34;
    this.tmpDesiredPos.set(Math.cos(angle) * r, 11.5, Math.sin(angle) * r);
    this.tmpDesiredTarget.set(0, 1.3, 0);

    const alpha = 1 - Math.exp(-3.5 * dt);
    this.currentPos.lerp(this.tmpDesiredPos, alpha);
    this.currentTarget.lerp(this.tmpDesiredTarget, alpha);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentTarget);
  }

  public updateIntroOrbit(dt: number, progress01: number): void {
    const angle = -Math.PI * 0.65 + progress01 * Math.PI * 0.6;
    const r = 30 - progress01 * 8;
    this.tmpDesiredPos.set(Math.cos(angle) * r, 9 + progress01 * 8, Math.sin(angle) * r);
    this.tmpDesiredTarget.set(0, 1.2, 0);
    const alpha = 1 - Math.exp(-4.5 * dt);
    this.currentPos.lerp(this.tmpDesiredPos, alpha);
    this.currentTarget.lerp(this.tmpDesiredTarget, alpha);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentTarget);
  }

  public updateGameplay(
    dt: number,
    ballPos: THREE.Vector3,
    controlledPos: THREE.Vector3,
    attackDirZ: number
  ): void {
    // Blend focus slightly toward controlled player and ball
    const focusX = THREE.MathUtils.lerp(ballPos.x, controlledPos.x, 0.25);
    const focusZ = THREE.MathUtils.lerp(ballPos.z, controlledPos.z, 0.22);

    if (this.preset === 'broadcast') {
      // Classic wide TV broadcast camera from -X side looking across the pitch
      const clampedZ = THREE.MathUtils.clamp(focusZ * 0.78, -32, 32);
      const clampedX = THREE.MathUtils.clamp(focusX * 0.42, -16, 16);
      this.tmpDesiredPos.set(-49 + clampedX * 0.45, 25.5, clampedZ);
      this.tmpDesiredTarget.set(clampedX * 0.55, 0.6, focusZ * 0.92);
    } else if (this.preset === 'dynamic') {
      // Elevated angled follow cam with dynamic zoom near penalty boxes
      const boxZoom = Math.max(0, (Math.abs(focusZ) - 24) / 28);
      this.tmpDesiredPos.set(
        -32 + focusX * 0.55 - boxZoom * 3,
        17.5 - boxZoom * 2.2,
        focusZ * 0.88 - attackDirZ * 5.5
      );
      this.tmpDesiredTarget.set(focusX * 0.75, 0.8, focusZ + attackDirZ * 2.5);
    } else {
      // Close action cam behind controlled player looking toward opponent goal
      const backZ = -attackDirZ * 13.5;
      this.tmpDesiredPos.set(
        controlledPos.x * 0.85,
        6.4,
        controlledPos.z + backZ
      );
      this.tmpDesiredTarget.set(
        THREE.MathUtils.lerp(controlledPos.x, ballPos.x, 0.55),
        1.2,
        THREE.MathUtils.lerp(controlledPos.z, ballPos.z, 0.55) + attackDirZ * 8
      );
    }

    const posDamp = 1 - Math.exp(-5.4 * dt);
    const tgtDamp = 1 - Math.exp(-7.2 * dt);
    this.currentPos.lerp(this.tmpDesiredPos, posDamp);
    this.currentTarget.lerp(this.tmpDesiredTarget, tgtDamp);

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentTarget);
  }
}
