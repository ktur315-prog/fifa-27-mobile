import * as THREE from 'three';

export const BONE_NAMES = [
  'Root',
  'Hips',
  'Spine',
  'Chest',
  'Neck',
  'Head',
  'LeftShoulder',
  'LeftUpperArm',
  'LeftForeArm',
  'RightShoulder',
  'RightUpperArm',
  'RightForeArm',
  'LeftThigh',
  'LeftShin',
  'LeftFoot',
  'RightThigh',
  'RightShin',
  'RightFoot',
] as const;

export type BoneName = (typeof BONE_NAMES)[number];

export interface HumanoidRig {
  rootBone: THREE.Bone;
  bones: Record<BoneName, THREE.Bone>;
  boneArray: THREE.Bone[];
  skeleton: THREE.Skeleton;
}

/**
 * Builds an 18-bone anatomical humanoid skeleton normalized to 1.82m player height
 * with feet grounded at y = 0.
 *
 * Joint elevations (in meters):
 *   Foot / Sole : 0.00 - 0.08
 *   Ankle       : 0.08
 *   Knee        : 0.49
 *   Hip         : 0.94
 *   Spine       : 1.10
 *   Chest       : 1.32
 *   Neck        : 1.52
 *   Head        : 1.62 (top ~1.82)
 *   Shoulders   : y=1.45, x=±0.14 -> UpperArm x=±0.22 -> ForeArm y=1.18 -> Hand y=0.95
 */
export function createHumanoidSkeleton(): HumanoidRig {
  const b = {} as Record<BoneName, THREE.Bone>;
  for (const name of BONE_NAMES) {
    const bone = new THREE.Bone();
    bone.name = name;
    b[name] = bone;
  }

  // Root -> Hips
  b.Root.position.set(0, 0, 0);
  b.Hips.position.set(0, 0.94, 0);
  b.Root.add(b.Hips);

  // Upper body hierarchy
  b.Spine.position.set(0, 0.16, 0); // 1.10
  b.Hips.add(b.Spine);

  b.Chest.position.set(0, 0.22, 0); // 1.32
  b.Spine.add(b.Chest);

  b.Neck.position.set(0, 0.20, 0); // 1.52
  b.Chest.add(b.Neck);

  b.Head.position.set(0, 0.10, 0); // 1.62
  b.Neck.add(b.Head);

  // Left Arm (+X is player's left when facing +Z)
  b.LeftShoulder.position.set(0.11, 0.13, 0); // 1.45
  b.Chest.add(b.LeftShoulder);

  b.LeftUpperArm.position.set(0.11, 0, 0); // x = +0.22, y = 1.45
  b.LeftShoulder.add(b.LeftUpperArm);

  b.LeftForeArm.position.set(0.02, -0.27, 0); // y = 1.18
  b.LeftUpperArm.add(b.LeftForeArm);

  // Right Arm (-X is player's right when facing +Z)
  b.RightShoulder.position.set(-0.11, 0.13, 0);
  b.Chest.add(b.RightShoulder);

  b.RightUpperArm.position.set(-0.11, 0, 0);
  b.RightShoulder.add(b.RightUpperArm);

  b.RightForeArm.position.set(-0.02, -0.27, 0);
  b.RightUpperArm.add(b.RightForeArm);

  // Left Leg (+X)
  b.LeftThigh.position.set(0.10, -0.02, 0); // y = 0.92
  b.Hips.add(b.LeftThigh);

  b.LeftShin.position.set(0, -0.43, 0); // y = 0.49
  b.LeftThigh.add(b.LeftShin);

  b.LeftFoot.position.set(0, -0.41, 0); // y = 0.08
  b.LeftShin.add(b.LeftFoot);

  // Right Leg (-X)
  b.RightThigh.position.set(-0.10, -0.02, 0);
  b.Hips.add(b.RightThigh);

  b.RightShin.position.set(0, -0.43, 0);
  b.RightThigh.add(b.RightShin);

  b.RightFoot.position.set(0, -0.41, 0);
  b.RightShin.add(b.RightFoot);

  b.Root.updateMatrixWorld(true);

  const boneArray = BONE_NAMES.map((name) => b[name]);
  const skeleton = new THREE.Skeleton(boneArray);
  skeleton.calculateInverses();

  return {
    rootBone: b.Root,
    bones: b,
    boneArray,
    skeleton,
  };
}
