import * as THREE from 'three';
import { AnimationName } from '../types';
import { getFootballAnimationClips } from './FootballAnimations';

const ONE_SHOT_ANIMS = new Set<AnimationName>([
  'pass_left',
  'pass_right',
  'short_pass',
  'long_pass',
  'through_ball',
  'lob_pass',
  'shot_low',
  'shot_power',
  'shot_finesse',
  'volley',
  'header',
  'first_touch',
  'ball_trap',
  'skill_stepover',
  'standing_tackle',
  'sliding_tackle',
  'interception',
  'block_shot',
  'jump',
  'land',
  'celebration',
  'disappointment',
  'gk_catch',
  'gk_dive_left',
  'gk_dive_right',
  'gk_jump',
  'gk_throw',
  'gk_kick',
]);

export class AnimationController {
  public readonly mixer: THREE.AnimationMixer;
  private actions: Map<AnimationName, THREE.AnimationAction> = new Map();
  private currentLocomotion: AnimationName = 'idle';
  private activeOneShot: AnimationName | null = null;
  private oneShotTimer = 0;
  private oneShotDuration = 0;

  constructor(root: THREE.Object3D) {
    this.mixer = new THREE.AnimationMixer(root);
    const clips = getFootballAnimationClips();

    (Object.keys(clips) as AnimationName[]).forEach((name) => {
      const action = this.mixer.clipAction(clips[name]);
      if (ONE_SHOT_ANIMS.has(name)) {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      } else {
        action.setLoop(THREE.LoopRepeat, Infinity);
      }
      this.actions.set(name, action);
    });

    const idle = this.actions.get('idle');
    if (idle) {
      idle.play();
    }
  }

  public isPlayingOneShot(): boolean {
    return this.activeOneShot !== null;
  }

  public getCurrentState(): AnimationName {
    return this.activeOneShot ?? this.currentLocomotion;
  }

  public playOneShot(name: AnimationName, timeScale = 1, fadeDuration = 0.08): void {
    const nextAction = this.actions.get(name);
    if (!nextAction) return;

    const prevName = this.activeOneShot ?? this.currentLocomotion;
    const prevAction = this.actions.get(prevName);

    nextAction.reset();
    nextAction.timeScale = timeScale;
    nextAction.setEffectiveWeight(1);
    nextAction.play();

    if (prevAction && prevAction !== nextAction) {
      prevAction.crossFadeTo(nextAction, fadeDuration, false);
    }

    this.activeOneShot = name;
    this.oneShotDuration = nextAction.getClip().duration / Math.max(timeScale, 0.1);
    this.oneShotTimer = 0;
  }

  public setLocomotion(name: AnimationName, speedRatio = 1, fadeDuration = 0.14): void {
    if (this.activeOneShot) return;

    const targetAction = this.actions.get(name);
    if (!targetAction) return;

    // Speed-sync timeScale so feet grip the grass naturally without ice-skating
    if (name === 'walk' || name === 'jog' || name === 'sprint' || name === 'dribble' || name === 'close_control' || name === 'run_backward') {
      targetAction.timeScale = THREE.MathUtils.clamp(speedRatio, 0.55, 1.45);
    } else {
      targetAction.timeScale = 1;
    }

    if (this.currentLocomotion === name) {
      if (!targetAction.isRunning()) {
        targetAction.play();
      }
      return;
    }

    const prevAction = this.actions.get(this.currentLocomotion);
    targetAction.reset();
    targetAction.setEffectiveWeight(1);
    targetAction.play();

    if (prevAction && prevAction !== targetAction) {
      prevAction.crossFadeTo(targetAction, fadeDuration, true);
    }

    this.currentLocomotion = name;
  }

  public update(dt: number): void {
    this.mixer.update(dt);

    if (this.activeOneShot) {
      this.oneShotTimer += dt;
      if (this.oneShotTimer >= this.oneShotDuration - 0.06) {
        const finishedAction = this.actions.get(this.activeOneShot);
        const idleOrLoco = this.actions.get(this.currentLocomotion) ?? this.actions.get('idle');
        this.activeOneShot = null;
        this.oneShotTimer = 0;
        if (idleOrLoco) {
          idleOrLoco.reset();
          idleOrLoco.setEffectiveWeight(1);
          idleOrLoco.play();
          if (finishedAction && finishedAction !== idleOrLoco) {
            finishedAction.crossFadeTo(idleOrLoco, 0.12, false);
          }
        }
      }
    }
  }

  public dispose(): void {
    this.mixer.stopAllAction();
  }
}
