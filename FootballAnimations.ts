import * as THREE from 'three';
import { AnimationName } from '../types';
import { BoneName } from '../rigging/HumanoidSkeleton';

type EulerPose = Partial<Record<BoneName, [number, number, number]>>;

interface KeyframePose {
  time: number;
  hipsOffset?: [number, number, number];
  bones: EulerPose;
}

const _euler = new THREE.Euler(0, 0, 0, 'XYZ');
const _quat = new THREE.Quaternion();

function buildClip(
  name: AnimationName,
  duration: number,
  frames: KeyframePose[]
): THREE.AnimationClip {
  const usedBones = new Set<BoneName>();
  for (const f of frames) {
    for (const k of Object.keys(f.bones) as BoneName[]) {
      usedBones.add(k);
    }
  }

  const times = frames.map((f) => f.time);
  const tracks: THREE.KeyframeTrack[] = [];

  // Optional Hips position track (base hips Y = 0.94)
  if (frames.some((f) => f.hipsOffset !== undefined)) {
    const posValues: number[] = [];
    for (const f of frames) {
      const off = f.hipsOffset ?? [0, 0, 0];
      posValues.push(off[0], 0.94 + off[1], off[2]);
    }
    tracks.push(new THREE.VectorKeyframeTrack('Hips.position', times, posValues));
  }

  for (const bone of usedBones) {
    const values: number[] = [];
    for (const f of frames) {
      const rot = f.bones[bone] ?? [0, 0, 0];
      _euler.set(rot[0], rot[1], rot[2], 'XYZ');
      _quat.setFromEuler(_euler);
      values.push(_quat.x, _quat.y, _quat.z, _quat.w);
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, values));
  }

  const clip = new THREE.AnimationClip(name, duration, tracks);
  clip.optimize();
  return clip;
}

/**
 * Helper to create a cyclic 4-beat or 5-beat gait clip (stride phase 0..1)
 * Remember right-hand rule (facing +Z, limbs hang -Y, torso goes +Y):
 * - Thigh/Arm X < 0 swings FORWARD; X > 0 swings BACKWARD
 * - Shin X > 0 bends knee BACKWARD
 * - ForeArm X < 0 bends elbow FORWARD
 * - Spine/Chest X > 0 leans torso FORWARD
 */
function buildLocomotionClip(
  name: AnimationName,
  duration: number,
  strideAmp: number,
  kneeAmp: number,
  armAmp: number,
  leanX: number,
  bounceY: number,
  backward = false,
  strafeSign = 0
): THREE.AnimationClip {
  const dir = backward ? -1 : 1;
  const h = duration * 0.5;
  const q = duration * 0.25;
  const q3 = duration * 0.75;

  const makeBeat = (phase: number): KeyframePose => {
    const s = Math.sin(phase * Math.PI * 2);
    const c = Math.cos(phase * Math.PI * 2);
    const leftForward = s * dir;
    const rightForward = -s * dir;

    const lThighX = -leftForward * strideAmp;
    const rThighX = -rightForward * strideAmp;
    const lShinX = Math.max(0.08, (leftForward > 0 ? 0.22 : 0.95) * kneeAmp * (0.5 + 0.5 * Math.abs(c)));
    const rShinX = Math.max(0.08, (rightForward > 0 ? 0.22 : 0.95) * kneeAmp * (0.5 + 0.5 * Math.abs(c)));

    const lFootX = leftForward > 0 ? 0.16 : -0.18 * strideAmp;
    const rFootX = rightForward > 0 ? 0.16 : -0.18 * strideAmp;

    const strafeZ = strafeSign * 0.22 * s;
    const bob = -Math.abs(c) * bounceY;

    return {
      time: phase * duration,
      hipsOffset: [0, bob, 0],
      bones: {
        Hips: [0, s * 0.08 * strideAmp, strafeSign * 0.05],
        Spine: [leanX * 0.6, -s * 0.06 * strideAmp, 0],
        Chest: [leanX * 0.4, -s * 0.1 * strideAmp, 0],
        Head: [-leanX * 0.45, 0, 0],
        LeftThigh: [lThighX, 0, strafeZ],
        LeftShin: [lShinX, 0, 0],
        LeftFoot: [lFootX, 0, 0],
        RightThigh: [rThighX, 0, -strafeZ],
        RightShin: [rShinX, 0, 0],
        RightFoot: [rFootX, 0, 0],
        LeftUpperArm: [leftForward * armAmp, 0, 0.14],
        LeftForeArm: [-0.55 - Math.max(0, -leftForward) * 0.45, 0, 0],
        RightUpperArm: [rightForward * armAmp, 0, -0.14],
        RightForeArm: [-0.55 - Math.max(0, -rightForward) * 0.45, 0, 0],
      },
    };
  };

  return buildClip(name, duration, [
    makeBeat(0),
    { ...makeBeat(0.25), time: q },
    { ...makeBeat(0.5), time: h },
    { ...makeBeat(0.75), time: q3 },
    { ...makeBeat(1), time: duration },
  ]);
}

function buildKickClip(
  name: AnimationName,
  leftFoot: boolean,
  duration: number,
  windup: number,
  followThrough: number,
  torsoLean: number,
  finesseYaw = 0
): THREE.AnimationClip {
  const kickThigh: BoneName = leftFoot ? 'LeftThigh' : 'RightThigh';
  const kickShin: BoneName = leftFoot ? 'LeftShin' : 'RightShin';
  const kickFoot: BoneName = leftFoot ? 'LeftFoot' : 'RightFoot';
  const plantThigh: BoneName = leftFoot ? 'RightThigh' : 'LeftThigh';
  const plantShin: BoneName = leftFoot ? 'RightShin' : 'LeftShin';
  const oppArm: BoneName = leftFoot ? 'RightUpperArm' : 'LeftUpperArm';
  const sameArm: BoneName = leftFoot ? 'LeftUpperArm' : 'RightUpperArm';
  const sideSign = leftFoot ? 1 : -1;

  return buildClip(name, duration, [
    {
      time: 0,
      hipsOffset: [0, -0.02, 0],
      bones: {
        Spine: [0.08, 0, 0],
        Chest: [0.06, 0, 0],
        [kickThigh]: [0, 0, 0],
        [kickShin]: [0.15, 0, 0],
        [plantThigh]: [-0.1, 0, 0],
        [plantShin]: [0.2, 0, 0],
        [oppArm]: [-0.2, 0, -sideSign * 0.2],
        [sameArm]: [0.15, 0, sideSign * 0.15],
      },
    },
    {
      time: duration * 0.28,
      hipsOffset: [0, -0.06, 0],
      bones: {
        Hips: [0, -sideSign * 0.18, sideSign * 0.08],
        Spine: [-0.08, -sideSign * 0.12, -sideSign * 0.12],
        Chest: [0.05, -sideSign * 0.15, -sideSign * 0.1],
        [kickThigh]: [windup, finesseYaw * 0.5, sideSign * 0.18],
        [kickShin]: [windup * 1.15, 0, 0],
        [kickFoot]: [0.35, 0, 0],
        [plantThigh]: [-0.24, 0, -sideSign * 0.1],
        [plantShin]: [0.42, 0, 0],
        [oppArm]: [-0.65, 0, -sideSign * 0.45],
        [sameArm]: [0.45, 0, sideSign * 0.4],
      },
    },
    {
      // Ball contact frame (~48%)
      time: duration * 0.48,
      hipsOffset: [0, -0.04, 0],
      bones: {
        Hips: [0, sideSign * 0.14, -sideSign * 0.06],
        Spine: [torsoLean, sideSign * 0.12, sideSign * 0.1],
        Chest: [torsoLean * 0.8, sideSign * 0.18, sideSign * 0.08],
        [kickThigh]: [-followThrough * 0.65, -finesseYaw, -sideSign * 0.08],
        [kickShin]: [0.12, 0, 0],
        [kickFoot]: [0.42, finesseYaw * 0.5, 0],
        [plantThigh]: [0.05, 0, -sideSign * 0.08],
        [plantShin]: [0.22, 0, 0],
        [oppArm]: [0.35, 0, -sideSign * 0.5],
        [sameArm]: [-0.55, 0, sideSign * 0.3],
      },
    },
    {
      time: duration * 0.72,
      hipsOffset: [0, -0.02, 0],
      bones: {
        Hips: [0, sideSign * 0.22, 0],
        Spine: [torsoLean * 0.6, sideSign * 0.18, sideSign * 0.06],
        Chest: [torsoLean * 0.4, sideSign * 0.15, 0],
        [kickThigh]: [-followThrough, -finesseYaw * 0.8, 0],
        [kickShin]: [0.18, 0, 0],
        [kickFoot]: [0.2, 0, 0],
        [plantThigh]: [0.18, 0, 0],
        [plantShin]: [0.15, 0, 0],
        [oppArm]: [0.55, 0, -sideSign * 0.35],
        [sameArm]: [-0.4, 0, sideSign * 0.25],
      },
    },
    {
      time: duration,
      hipsOffset: [0, 0, 0],
      bones: {
        Hips: [0, 0, 0],
        Spine: [0.06, 0, 0],
        Chest: [0.04, 0, 0],
        [kickThigh]: [0, 0, 0],
        [kickShin]: [0.1, 0, 0],
        [kickFoot]: [0, 0, 0],
        [plantThigh]: [0, 0, 0],
        [plantShin]: [0.1, 0, 0],
        [oppArm]: [0, 0, -sideSign * 0.14],
        [sameArm]: [0, 0, sideSign * 0.14],
      },
    },
  ]);
}

let cachedClips: Record<AnimationName, THREE.AnimationClip> | null = null;

export function getFootballAnimationClips(): Record<AnimationName, THREE.AnimationClip> {
  if (cachedClips) return cachedClips;

  const clips = {} as Record<AnimationName, THREE.AnimationClip>;

  // 1. Idle (subtle athletic breathing & weight shift)
  clips.idle = buildClip('idle', 2.2, [
    {
      time: 0,
      hipsOffset: [0, -0.015, 0],
      bones: {
        Spine: [0.05, 0, 0],
        Chest: [0.04, 0, 0],
        LeftThigh: [-0.04, 0, 0.04],
        LeftShin: [0.08, 0, 0],
        RightThigh: [0.03, 0, -0.04],
        RightShin: [0.08, 0, 0],
        LeftUpperArm: [-0.05, 0, 0.14],
        LeftForeArm: [-0.35, 0, 0],
        RightUpperArm: [0.05, 0, -0.14],
        RightForeArm: [-0.35, 0, 0],
      },
    },
    {
      time: 1.1,
      hipsOffset: [0, -0.005, 0],
      bones: {
        Spine: [0.02, 0.03, 0],
        Chest: [0.02, -0.03, 0],
        LeftThigh: [-0.02, 0, 0.04],
        LeftShin: [0.05, 0, 0],
        RightThigh: [0.01, 0, -0.04],
        RightShin: [0.05, 0, 0],
        LeftUpperArm: [-0.02, 0, 0.16],
        LeftForeArm: [-0.3, 0, 0],
        RightUpperArm: [0.02, 0, -0.16],
        RightForeArm: [-0.3, 0, 0],
      },
    },
    {
      time: 2.2,
      hipsOffset: [0, -0.015, 0],
      bones: {
        Spine: [0.05, 0, 0],
        Chest: [0.04, 0, 0],
        LeftThigh: [-0.04, 0, 0.04],
        LeftShin: [0.08, 0, 0],
        RightThigh: [0.03, 0, -0.04],
        RightShin: [0.08, 0, 0],
        LeftUpperArm: [-0.05, 0, 0.14],
        LeftForeArm: [-0.35, 0, 0],
        RightUpperArm: [0.05, 0, -0.14],
        RightForeArm: [-0.35, 0, 0],
      },
    },
  ]);

  // Movement clips
  clips.walk = buildLocomotionClip('walk', 1.0, 0.34, 0.45, 0.25, 0.05, 0.02);
  clips.jog = buildLocomotionClip('jog', 0.68, 0.62, 0.85, 0.55, 0.14, 0.045);
  clips.sprint = buildLocomotionClip('sprint', 0.48, 0.98, 1.28, 0.92, 0.28, 0.075);
  clips.accelerate = buildLocomotionClip('accelerate', 0.5, 0.88, 1.15, 0.82, 0.36, 0.065);
  clips.decelerate = buildLocomotionClip('decelerate', 0.58, 0.42, 0.68, 0.48, -0.06, 0.04);
  clips.run_backward = buildLocomotionClip('run_backward', 0.72, 0.52, 0.72, 0.42, -0.12, 0.035, true);
  clips.strafe_left = buildLocomotionClip('strafe_left', 0.64, 0.38, 0.62, 0.35, 0.12, 0.035, false, 1);
  clips.strafe_right = buildLocomotionClip('strafe_right', 0.64, 0.38, 0.62, 0.35, 0.12, 0.035, false, -1);

  // Turning left / right & quick cut
  const makeTurn = (name: AnimationName, dir: number) =>
    buildClip(name, 0.45, [
      {
        time: 0,
        hipsOffset: [0, -0.03, 0],
        bones: { Hips: [0, 0, 0], Spine: [0.12, 0, 0], LeftShin: [0.3, 0, 0], RightShin: [0.3, 0, 0] },
      },
      {
        time: 0.22,
        hipsOffset: [0, -0.07, 0],
        bones: {
          Hips: [0, dir * 0.25, dir * 0.16],
          Spine: [0.18, dir * 0.2, dir * 0.18],
          Chest: [0.12, dir * 0.15, dir * 0.1],
          LeftThigh: [-0.35, 0, 0.12],
          LeftShin: [0.6, 0, 0],
          RightThigh: [0.22, 0, -0.12],
          RightShin: [0.45, 0, 0],
          LeftUpperArm: [0.2, 0, 0.38],
          RightUpperArm: [-0.2, 0, -0.38],
        },
      },
      {
        time: 0.45,
        hipsOffset: [0, -0.02, 0],
        bones: { Hips: [0, 0, 0], Spine: [0.1, 0, 0], LeftShin: [0.15, 0, 0], RightShin: [0.15, 0, 0] },
      },
    ]);

  clips.turn_left = makeTurn('turn_left', 1);
  clips.turn_right = makeTurn('turn_right', -1);
  clips.quick_cut = makeTurn('quick_cut', 1);

  // Dribbling & Ball Control
  clips.dribble = buildLocomotionClip('dribble', 0.6, 0.68, 0.92, 0.62, 0.18, 0.04);
  clips.close_control = buildLocomotionClip('close_control', 0.56, 0.44, 0.78, 0.48, 0.2, 0.03);
  clips.shield_ball = buildClip('shield_ball', 0.8, [
    {
      time: 0,
      hipsOffset: [0, -0.08, 0],
      bones: {
        Hips: [0, 0.45, 0],
        Spine: [0.22, 0.15, 0],
        Chest: [0.14, 0.1, 0],
        LeftThigh: [-0.4, 0, 0.22],
        LeftShin: [0.65, 0, 0],
        RightThigh: [0.2, 0, -0.2],
        RightShin: [0.55, 0, 0],
        LeftUpperArm: [-0.3, 0, 0.85],
        LeftForeArm: [-0.85, 0, 0],
        RightUpperArm: [-0.25, 0, -0.85],
        RightForeArm: [-0.85, 0, 0],
      },
    },
    {
      time: 0.4,
      hipsOffset: [0, -0.1, 0],
      bones: {
        Hips: [0, -0.35, 0],
        Spine: [0.24, -0.12, 0],
        Chest: [0.16, -0.08, 0],
        LeftThigh: [0.18, 0, 0.22],
        LeftShin: [0.55, 0, 0],
        RightThigh: [-0.38, 0, -0.22],
        RightShin: [0.65, 0, 0],
        LeftUpperArm: [-0.35, 0, 0.92],
        LeftForeArm: [-0.9, 0, 0],
        RightUpperArm: [-0.3, 0, -0.92],
        RightForeArm: [-0.9, 0, 0],
      },
    },
    {
      time: 0.8,
      hipsOffset: [0, -0.08, 0],
      bones: {
        Hips: [0, 0.45, 0],
        Spine: [0.22, 0.15, 0],
        Chest: [0.14, 0.1, 0],
        LeftThigh: [-0.4, 0, 0.22],
        LeftShin: [0.65, 0, 0],
        RightThigh: [0.2, 0, -0.2],
        RightShin: [0.55, 0, 0],
        LeftUpperArm: [-0.3, 0, 0.85],
        LeftForeArm: [-0.85, 0, 0],
        RightUpperArm: [-0.25, 0, -0.85],
        RightForeArm: [-0.85, 0, 0],
      },
    },
  ]);

  clips.skill_stepover = buildClip('skill_stepover', 0.56, [
    {
      time: 0,
      hipsOffset: [0, -0.04, 0],
      bones: { Spine: [0.16, 0, 0], LeftShin: [0.3, 0, 0], RightShin: [0.3, 0, 0] },
    },
    {
      time: 0.15,
      hipsOffset: [0, -0.08, 0],
      bones: {
        Hips: [0, 0.28, -0.14],
        Spine: [0.24, -0.12, -0.14],
        LeftThigh: [-0.65, 0.25, 0.35],
        LeftShin: [0.75, 0, 0],
        RightThigh: [-0.15, 0, -0.12],
        RightShin: [0.45, 0, 0],
        LeftUpperArm: [0.2, 0, 0.55],
        RightUpperArm: [-0.4, 0, -0.55],
      },
    },
    {
      time: 0.34,
      hipsOffset: [0, -0.09, 0],
      bones: {
        Hips: [0, -0.28, 0.14],
        Spine: [0.24, 0.12, 0.14],
        LeftThigh: [-0.15, 0, 0.12],
        LeftShin: [0.45, 0, 0],
        RightThigh: [-0.7, -0.25, -0.35],
        RightShin: [0.75, 0, 0],
        LeftUpperArm: [-0.4, 0, 0.55],
        RightUpperArm: [0.2, 0, -0.55],
      },
    },
    {
      time: 0.56,
      hipsOffset: [0, -0.03, 0],
      bones: { Hips: [0, 0, 0], Spine: [0.14, 0, 0], LeftShin: [0.2, 0, 0], RightShin: [0.2, 0, 0] },
    },
  ]);

  // Passing & Shooting clips
  clips.pass_left = buildKickClip('pass_left', true, 0.44, 0.55, 0.65, 0.12);
  clips.pass_right = buildKickClip('pass_right', false, 0.44, 0.55, 0.65, 0.12);
  clips.short_pass = buildKickClip('short_pass', false, 0.42, 0.5, 0.6, 0.1);
  clips.long_pass = buildKickClip('long_pass', false, 0.54, 0.85, 1.02, -0.14);
  clips.through_ball = buildKickClip('through_ball', false, 0.48, 0.72, 0.88, 0.16);
  clips.lob_pass = buildKickClip('lob_pass', true, 0.52, 0.78, 0.96, -0.2);

  clips.shot_low = buildKickClip('shot_low', false, 0.5, 0.85, 0.95, 0.28);
  clips.shot_power = buildKickClip('shot_power', false, 0.58, 1.15, 1.28, 0.22);
  clips.shot_finesse = buildKickClip('shot_finesse', false, 0.54, 0.92, 1.05, 0.16, 0.42);
  clips.volley = buildClip('volley', 0.62, [
    {
      time: 0,
      hipsOffset: [0, 0.05, 0],
      bones: { Spine: [0.1, 0, 0], RightThigh: [0.3, 0, -0.2], RightShin: [0.8, 0, 0] },
    },
    {
      time: 0.26,
      hipsOffset: [0, 0.18, 0],
      bones: {
        Hips: [0, 0.35, -0.42],
        Spine: [-0.1, 0.2, -0.25],
        RightThigh: [-0.95, 0, -0.55],
        RightShin: [0.22, 0, 0],
        RightFoot: [0.45, 0, 0],
        LeftThigh: [0.25, 0, 0.18],
        LeftShin: [0.65, 0, 0],
        LeftUpperArm: [-0.35, 0, 0.75],
        RightUpperArm: [0.4, 0, -0.75],
      },
    },
    {
      time: 0.62,
      hipsOffset: [0, 0, 0],
      bones: { Hips: [0, 0, 0], Spine: [0.06, 0, 0], LeftShin: [0.15, 0, 0], RightShin: [0.15, 0, 0] },
    },
  ]);

  clips.header = buildClip('header', 0.56, [
    {
      time: 0,
      hipsOffset: [0, -0.1, 0],
      bones: { Spine: [0.22, 0, 0], LeftShin: [0.45, 0, 0], RightShin: [0.45, 0, 0] },
    },
    {
      time: 0.2,
      hipsOffset: [0, 0.38, 0],
      bones: {
        Spine: [-0.28, 0, 0],
        Chest: [-0.22, 0, 0],
        Head: [-0.25, 0, 0],
        LeftUpperArm: [-0.2, 0, 0.85],
        RightUpperArm: [-0.2, 0, -0.85],
        LeftShin: [0.25, 0, 0],
        RightShin: [0.25, 0, 0],
      },
    },
    {
      time: 0.34,
      hipsOffset: [0, 0.34, 0],
      bones: {
        Spine: [0.42, 0, 0],
        Chest: [0.28, 0, 0],
        Head: [0.35, 0, 0],
        LeftUpperArm: [0.3, 0, 0.65],
        RightUpperArm: [0.3, 0, -0.65],
      },
    },
    {
      time: 0.56,
      hipsOffset: [0, -0.04, 0],
      bones: { Spine: [0.08, 0, 0], LeftShin: [0.22, 0, 0], RightShin: [0.22, 0, 0] },
    },
  ]);

  clips.first_touch = buildClip('first_touch', 0.4, [
    { time: 0, hipsOffset: [0, -0.02, 0], bones: { RightThigh: [-0.45, 0, 0], RightShin: [0.45, 0, 0] } },
    { time: 0.2, hipsOffset: [0, -0.05, 0], bones: { RightThigh: [-0.28, 0, -0.15], RightShin: [0.55, 0, 0], RightFoot: [-0.25, 0, 0], Spine: [0.15, 0, 0] } },
    { time: 0.4, hipsOffset: [0, 0, 0], bones: { RightThigh: [0, 0, 0], RightShin: [0.1, 0, 0], Spine: [0.05, 0, 0] } },
  ]);

  clips.ball_trap = clips.first_touch.clone();
  clips.ball_trap.name = 'ball_trap';

  // Defensive animations
  clips.standing_tackle = buildClip('standing_tackle', 0.46, [
    {
      time: 0,
      hipsOffset: [0, -0.06, 0],
      bones: { Spine: [0.2, 0, 0], LeftShin: [0.4, 0, 0], RightShin: [0.4, 0, 0] },
    },
    {
      time: 0.2,
      hipsOffset: [0, -0.14, 0.08],
      bones: {
        Hips: [0, -0.35, 0],
        Spine: [0.32, 0.2, 0],
        RightThigh: [-0.92, 0, -0.1],
        RightShin: [0.18, 0, 0],
        LeftThigh: [0.32, 0, 0.14],
        LeftShin: [0.68, 0, 0],
        LeftUpperArm: [-0.35, 0, 0.65],
        RightUpperArm: [0.35, 0, -0.65],
      },
    },
    {
      time: 0.46,
      hipsOffset: [0, -0.02, 0],
      bones: { Hips: [0, 0, 0], Spine: [0.1, 0, 0], RightThigh: [0, 0, 0], LeftThigh: [0, 0, 0] },
    },
  ]);

  // Sliding tackle (full ground lunge + slide + recovery!)
  clips.sliding_tackle = buildClip('sliding_tackle', 0.92, [
    {
      time: 0,
      hipsOffset: [0, -0.08, 0],
      bones: {
        Spine: [0.25, 0, 0],
        LeftThigh: [-0.4, 0, 0],
        LeftShin: [0.7, 0, 0],
        RightThigh: [0.2, 0, 0],
        RightShin: [0.6, 0, 0],
      },
    },
    {
      time: 0.18,
      hipsOffset: [0, -0.62, 0],
      bones: {
        Hips: [-1.08, -0.25, 0.22],
        Spine: [0.38, 0, 0],
        Chest: [0.22, 0, 0],
        Head: [0.3, 0, 0],
        RightThigh: [-0.52, 0, -0.1],
        RightShin: [0.08, 0, 0],
        LeftThigh: [-0.15, 0, 0.38],
        LeftShin: [1.35, 0, 0],
        LeftUpperArm: [0.35, 0, 0.72],
        RightUpperArm: [-0.4, 0, -0.78],
      },
    },
    {
      time: 0.56,
      hipsOffset: [0, -0.64, 0],
      bones: {
        Hips: [-1.14, -0.28, 0.22],
        Spine: [0.4, 0, 0],
        Chest: [0.24, 0, 0],
        Head: [0.32, 0, 0],
        RightThigh: [-0.5, 0, -0.1],
        RightShin: [0.08, 0, 0],
        LeftThigh: [-0.12, 0, 0.4],
        LeftShin: [1.4, 0, 0],
        LeftUpperArm: [0.4, 0, 0.78],
        RightUpperArm: [-0.35, 0, -0.78],
      },
    },
    {
      time: 0.78,
      hipsOffset: [0, -0.24, 0],
      bones: {
        Hips: [-0.25, 0, 0],
        Spine: [0.35, 0, 0],
        RightThigh: [-0.65, 0, 0],
        RightShin: [0.95, 0, 0],
        LeftThigh: [0.1, 0, 0],
        LeftShin: [0.65, 0, 0],
      },
    },
    {
      time: 0.92,
      hipsOffset: [0, 0, 0],
      bones: {
        Hips: [0, 0, 0],
        Spine: [0.1, 0, 0],
        RightThigh: [0, 0, 0],
        RightShin: [0.1, 0, 0],
        LeftThigh: [0, 0, 0],
        LeftShin: [0.1, 0, 0],
      },
    },
  ]);

  clips.interception = clips.standing_tackle.clone();
  clips.interception.name = 'interception';

  clips.block_shot = buildClip('block_shot', 0.55, [
    {
      time: 0,
      hipsOffset: [0, -0.08, 0],
      bones: {
        Hips: [0, 0.4, 0],
        Spine: [0.15, 0, 0],
        LeftUpperArm: [0.3, 0, 0.1],
        LeftForeArm: [-1.1, 0, 0],
        RightUpperArm: [0.3, 0, -0.1],
        RightForeArm: [-1.1, 0, 0],
        RightThigh: [-0.45, 0, -0.25],
        RightShin: [0.35, 0, 0],
      },
    },
    {
      time: 0.55,
      hipsOffset: [0, 0, 0],
      bones: { Hips: [0, 0, 0], Spine: [0.05, 0, 0] },
    },
  ]);

  clips.jump = buildClip('jump', 0.55, [
    { time: 0, hipsOffset: [0, -0.12, 0], bones: { Spine: [0.22, 0, 0], LeftShin: [0.55, 0, 0], RightShin: [0.55, 0, 0] } },
    { time: 0.28, hipsOffset: [0, 0.42, 0], bones: { Spine: [-0.08, 0, 0], LeftThigh: [-0.35, 0, 0], LeftShin: [0.5, 0, 0], RightThigh: [-0.25, 0, 0], RightShin: [0.45, 0, 0], LeftUpperArm: [-0.6, 0, 0.7], RightUpperArm: [-0.6, 0, -0.7] } },
    { time: 0.55, hipsOffset: [0, -0.08, 0], bones: { Spine: [0.15, 0, 0], LeftShin: [0.35, 0, 0], RightShin: [0.35, 0, 0] } },
  ]);

  clips.land = buildClip('land', 0.3, [
    { time: 0, hipsOffset: [0, -0.14, 0], bones: { Spine: [0.24, 0, 0], LeftThigh: [-0.45, 0, 0], LeftShin: [0.75, 0, 0], RightThigh: [-0.45, 0, 0], RightShin: [0.75, 0, 0] } },
    { time: 0.3, hipsOffset: [0, 0, 0], bones: { Spine: [0.06, 0, 0], LeftThigh: [0, 0, 0], LeftShin: [0.1, 0, 0], RightThigh: [0, 0, 0], RightShin: [0.1, 0, 0] } },
  ]);

  // Celebration & Disappointment
  clips.celebration = buildClip('celebration', 1.4, [
    {
      time: 0,
      hipsOffset: [0, 0, 0],
      bones: { LeftUpperArm: [-0.6, 0, 1.3], RightUpperArm: [-0.6, 0, -1.3], Spine: [-0.1, 0, 0] },
    },
    {
      time: 0.35,
      hipsOffset: [0, 0.32, 0],
      bones: {
        LeftUpperArm: [-2.4, 0, 0.7],
        RightUpperArm: [-2.4, 0, -0.7],
        Spine: [-0.18, 0, 0],
        Head: [-0.25, 0, 0],
        LeftShin: [0.7, 0, 0],
        RightShin: [0.7, 0, 0],
      },
    },
    {
      time: 0.7,
      hipsOffset: [0, -0.05, 0],
      bones: {
        LeftUpperArm: [-1.8, 0, 1.1],
        RightUpperArm: [-1.8, 0, -1.1],
        Spine: [0.08, 0, 0],
        LeftShin: [0.2, 0, 0],
        RightShin: [0.2, 0, 0],
      },
    },
    {
      time: 1.05,
      hipsOffset: [0, 0.25, 0],
      bones: {
        LeftUpperArm: [-2.5, 0, 0.5],
        RightUpperArm: [-2.5, 0, -0.5],
        Spine: [-0.14, 0, 0],
        LeftShin: [0.55, 0, 0],
        RightShin: [0.55, 0, 0],
      },
    },
    {
      time: 1.4,
      hipsOffset: [0, 0, 0],
      bones: { LeftUpperArm: [-0.6, 0, 1.3], RightUpperArm: [-0.6, 0, -1.3], Spine: [-0.1, 0, 0] },
    },
  ]);

  clips.disappointment = buildClip('disappointment', 1.2, [
    {
      time: 0,
      hipsOffset: [0, -0.04, 0],
      bones: { Spine: [0.2, 0, 0], Head: [0.35, 0, 0], LeftUpperArm: [-1.6, 0, 0.35], LeftForeArm: [-1.4, 0, 0], RightUpperArm: [-1.6, 0, -0.35], RightForeArm: [-1.4, 0, 0] },
    },
    {
      time: 0.6,
      hipsOffset: [0, -0.08, 0],
      bones: { Spine: [0.34, 0, 0], Head: [0.45, 0, 0], LeftUpperArm: [-0.6, 0, 0.2], LeftForeArm: [-0.4, 0, 0], RightUpperArm: [-0.6, 0, -0.2], RightForeArm: [-0.4, 0, 0] },
    },
    {
      time: 1.2,
      hipsOffset: [0, 0, 0],
      bones: { Spine: [0.06, 0, 0], Head: [0, 0, 0] },
    },
  ]);

  // Goalkeeper Animations
  clips.gk_catch = buildClip('gk_catch', 0.65, [
    {
      time: 0,
      hipsOffset: [0, -0.1, 0],
      bones: {
        Spine: [0.24, 0, 0],
        LeftThigh: [-0.35, 0, 0.14],
        LeftShin: [0.65, 0, 0],
        RightThigh: [-0.35, 0, -0.14],
        RightShin: [0.65, 0, 0],
        LeftUpperArm: [-1.25, 0, 0.25],
        LeftForeArm: [-0.65, 0, 0],
        RightUpperArm: [-1.25, 0, -0.25],
        RightForeArm: [-0.65, 0, 0],
      },
    },
    {
      time: 0.3,
      hipsOffset: [0, -0.04, 0],
      bones: {
        Spine: [0.18, 0, 0],
        LeftUpperArm: [-0.85, 0, 0.12],
        LeftForeArm: [-1.2, 0, 0],
        RightUpperArm: [-0.85, 0, -0.12],
        RightForeArm: [-1.2, 0, 0],
      },
    },
    {
      time: 0.65,
      hipsOffset: [0, 0, 0],
      bones: { Spine: [0.06, 0, 0] },
    },
  ]);

  const makeGkDive = (name: AnimationName, dir: number) =>
    buildClip(name, 0.95, [
      {
        time: 0,
        hipsOffset: [0, -0.12, 0],
        bones: { Spine: [0.2, 0, 0], LeftShin: [0.55, 0, 0], RightShin: [0.55, 0, 0] },
      },
      {
        time: 0.28,
        hipsOffset: [dir * 0.25, -0.25, 0],
        bones: {
          Hips: [0, 0, -dir * 1.25],
          Spine: [0.08, 0, -dir * 0.18],
          Chest: [0.05, 0, -dir * 0.1],
          LeftUpperArm: [-2.6, 0, 0.22],
          RightUpperArm: [-2.6, 0, -0.22],
          LeftForeArm: [-0.15, 0, 0],
          RightForeArm: [-0.15, 0, 0],
          LeftThigh: [-0.15, 0, 0.12],
          RightThigh: [-0.15, 0, -0.12],
          LeftShin: [0.22, 0, 0],
          RightShin: [0.22, 0, 0],
        },
      },
      {
        time: 0.62,
        hipsOffset: [dir * 0.35, -0.62, 0],
        bones: {
          Hips: [0, 0, -dir * 1.45],
          Spine: [0.1, 0, 0],
          LeftUpperArm: [-2.4, 0, 0.2],
          RightUpperArm: [-2.4, 0, -0.2],
          LeftShin: [0.35, 0, 0],
          RightShin: [0.35, 0, 0],
        },
      },
      {
        time: 0.95,
        hipsOffset: [0, 0, 0],
        bones: { Hips: [0, 0, 0], Spine: [0.06, 0, 0] },
      },
    ]);

  clips.gk_dive_left = makeGkDive('gk_dive_left', 1);
  clips.gk_dive_right = makeGkDive('gk_dive_right', -1);

  clips.gk_jump = buildClip('gk_jump', 0.68, [
    { time: 0, hipsOffset: [0, -0.12, 0], bones: { LeftShin: [0.55, 0, 0], RightShin: [0.55, 0, 0] } },
    {
      time: 0.3,
      hipsOffset: [0, 0.55, 0],
      bones: {
        LeftUpperArm: [-2.7, 0, 0.2],
        RightUpperArm: [-2.7, 0, -0.2],
        LeftShin: [0.35, 0, 0],
        RightShin: [0.35, 0, 0],
      },
    },
    { time: 0.68, hipsOffset: [0, 0, 0], bones: { Spine: [0.06, 0, 0] } },
  ]);

  clips.gk_throw = buildClip('gk_throw', 0.62, [
    {
      time: 0,
      hipsOffset: [0, -0.04, 0],
      bones: { Hips: [0, -0.45, 0], RightUpperArm: [0.6, 0, -1.6], RightForeArm: [-0.5, 0, 0] },
    },
    {
      time: 0.28,
      hipsOffset: [0, -0.02, 0],
      bones: {
        Hips: [0, 0.35, 0],
        Spine: [0.22, 0.2, 0],
        RightUpperArm: [-2.5, 0, -0.35],
        RightForeArm: [-0.2, 0, 0],
        LeftUpperArm: [0.35, 0, 0.45],
      },
    },
    {
      time: 0.62,
      hipsOffset: [0, 0, 0],
      bones: { Hips: [0, 0, 0], Spine: [0.06, 0, 0] },
    },
  ]);

  clips.gk_kick = buildKickClip('gk_kick', false, 0.58, 1.05, 1.25, -0.15);

  cachedClips = clips;
  return clips;
}
