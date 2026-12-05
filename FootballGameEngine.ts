import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BALL_RADIUS,
  GOAL_HALF_WIDTH,
  GOAL_HEIGHT,
  HALF_LENGTH,
  HALF_WIDTH,
  PENALTY_AREA_LENGTH,
  PENALTY_AREA_WIDTH,
  PENALTY_SPOT_DISTANCE,
  PLAYER_RADIUS,
} from '../stadium/PitchDimensions';
import { BallPhysics } from './BallPhysics';
import { CameraController } from './CameraController';
import { InputManager } from './InputManager';
import { PendingKickType, PlayerEntity } from './PlayerEntity';
import { buildStadium, StadiumInstance } from '../stadium/StadiumBuilder';
import { CLUBS, FORMATIONS_11, FORMATIONS_7, getClubById } from '../data/clubs';
import {
  CameraPreset,
  Club,
  DifficultyLevel,
  FormationName,
  GameSettings,
  MatchHudState,
  MatchPhase,
  StadiumWeather,
  TeamMatchStats,
  TrainingDrill,
} from '../types';
import { audioEngine } from '../audio/AudioEngine';

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function emptyStats(): TeamMatchStats {
  return {
    possessionTime: 0,
    shots: 0,
    shotsOnTarget: 0,
    passesAttempted: 0,
    passesCompleted: 0,
    tackles: 0,
    fouls: 0,
    corners: 0,
  };
}

export interface MatchConfig {
  mode: 'showcase' | 'match' | 'training';
  homeClubId: string;
  awayClubId: string;
  homeFormation: FormationName;
  awayFormation: FormationName;
  weather: StadiumWeather;
  trainingDrill?: TrainingDrill;
}

export class FootballGameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private cameraCtrl: CameraController;
  public readonly input = new InputManager();
  private isSoftwareGl: boolean;

  private stadium: StadiumInstance | null = null;
  private ball: BallPhysics | null = null;
  private players: PlayerEntity[] = [];
  private controlledPlayer: PlayerEntity | null = null;

  private settings: GameSettings;
  private config: MatchConfig;
  private homeClub: Club = CLUBS[0];
  private awayClub: Club = CLUBS[1];

  private phase: MatchPhase = 'playing';
  private phaseTimer = 0;
  private paused = false;
  private isShowcase = true;
  private isTraining = false;
  private trainingDrill: TrainingDrill = 'free_play';

  private homeScore = 0;
  private awayScore = 0;
  private half: 1 | 2 = 1;
  private matchElapsed = 0; // real seconds played in current half
  private bannerText: string | null = null;
  private bannerSubtext: string | null = null;
  private lastGoalScorer: string | null = null;
  private crowdExcitement = 0;

  private homeStats: TeamMatchStats = emptyStats();
  private awayStats: TeamMatchStats = emptyStats();

  private setPieceTeam: 'home' | 'away' = 'home';
  private setPieceSpot = new THREE.Vector3();
  private lastKickoffTeam: 'home' | 'away' = 'home';

  private frameId = 0;
  private lastTime = performance.now();
  private totalElapsed = 0;
  private hudEmitTimer = 0;
  private disposed = false;

  // Callbacks to React UI
  public onHudUpdate?: (hud: MatchHudState) => void;
  public onMatchPhaseEvent?: (event: 'intro_done' | 'half_time' | 'full_time' | 'pause_pressed') => void;

  // Reusable scratch vectors (zero GC in loop)
  private readonly tmpVec = new THREE.Vector3();
  private readonly tmpVec2 = new THREE.Vector3();

  constructor(container: HTMLElement, initialSettings: GameSettings) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, initialSettings.graphicsQuality === 'low' ? 1 : 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && initialSettings.graphicsQuality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // Studio IBL environment map
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(container.clientHeight || window.innerHeight, 1);
    this.cameraCtrl = new CameraController(aspect);
    this.cameraCtrl.setPreset(initialSettings.cameraPreset);

    this.config = {
      mode: 'showcase',
      homeClubId: CLUBS[0].id,
      awayClubId: CLUBS[1].id,
      homeFormation: '4-3-3',
      awayFormation: '4-2-3-1',
      weather: 'night_floodlights',
    };

    this.input.attach();
    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.loadScenario(this.config);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cameraCtrl.camera);
    }

    this.lastTime = performance.now();
    this.tick();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(this.container.clientHeight || window.innerHeight, 1);
    this.cameraCtrl.setAspect(w / h);
    this.renderer.setSize(w, h);
  };

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    this.cameraCtrl.setPreset(next.cameraPreset);
    audioEngine.setVolume(next.soundVolume, next.muted);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && next.graphicsQuality !== 'low';
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, next.graphicsQuality === 'low' ? 1 : 2)
    );
  }

  public setPaused(p: boolean): void {
    this.paused = p;
  }

  public cycleCamera(): CameraPreset {
    const p = this.cameraCtrl.cyclePreset();
    this.settings.cameraPreset = p;
    this.emitHud();
    return p;
  }

  public skipIntro(): void {
    if (this.phase === 'walkout') {
      this.phase = 'kickoff_ready';
      this.phaseTimer = 0.6;
      this.arrangeKickoff('home');
      this.bannerText = 'KICK OFF';
      this.bannerSubtext = `${this.homeClub.name} vs ${this.awayClub.name}`;
      audioEngine.playWhistle('short');
      this.onMatchPhaseEvent?.('intro_done');
    }
  }

  public startSecondHalf(): void {
    if (this.phase !== 'half_time') return;
    this.half = 2;
    this.matchElapsed = 0;
    this.phase = 'kickoff_ready';
    this.phaseTimer = 1.0;
    this.arrangeKickoff('away');
    this.bannerText = 'SECOND HALF';
    this.bannerSubtext = '45:00 — Kick Off';
    this.paused = false;
    audioEngine.playWhistle('short');
    this.emitHud();
  }

  public loadScenario(cfg: MatchConfig): void {
    this.config = { ...cfg };
    this.homeClub = getClubById(cfg.homeClubId);
    this.awayClub = getClubById(cfg.awayClubId);

    this.isShowcase = cfg.mode === 'showcase';
    this.isTraining = cfg.mode === 'training';
    this.trainingDrill = cfg.trainingDrill ?? 'free_play';

    this.homeScore = 0;
    this.awayScore = 0;
    this.half = 1;
    this.matchElapsed = 0;
    this.paused = false;
    this.lastGoalScorer = null;
    this.crowdExcitement = this.isShowcase ? 0.15 : 0.35;
    this.homeStats = emptyStats();
    this.awayStats = emptyStats();

    // Clear previous stadium, ball, and players
    this.players.forEach((p) => p.dispose());
    this.players = [];
    this.controlledPlayer = null;
    this.ball?.dispose();
    this.stadium?.dispose();

    this.stadium = buildStadium(
      this.scene,
      this.renderer,
      this.homeClub,
      this.awayClub,
      cfg.weather,
      this.isSoftwareGl
    );
    this.ball = new BallPhysics(this.scene);

    // Spawn squads
    if (this.isTraining) {
      this.spawnTrainingSquad();
    } else {
      this.spawnMatchSquads();
    }

    if (this.isShowcase) {
      this.phase = 'playing';
      this.bannerText = null;
      this.bannerSubtext = null;
      this.arrangeKickoff('home');
      this.ball.applyImpulse(5.5, 0.2, 4.0);
    } else if (this.isTraining) {
      this.setupTrainingDrill(this.trainingDrill);
    } else {
      // Match Intro Walkout
      this.phase = 'walkout';
      this.phaseTimer = 2.6;
      this.bannerText = 'MATCHDAY PRESENTATION';
      this.bannerSubtext = `${this.homeClub.name} vs ${this.awayClub.name}`;
      this.arrangeWalkoutLineup();
    }

    this.emitHud();
  }

  private spawnMatchSquads(): void {
    const count = this.settings.squadSize;
    const homeForm = (count === 7 ? FORMATIONS_7 : FORMATIONS_11)[this.config.homeFormation];
    const awayForm = (count === 7 ? FORMATIONS_7 : FORMATIONS_11)[this.config.awayFormation];

    // Pick away kit if primary colors are too close
    const homeColor = new THREE.Color(this.homeClub.homeKit.primary);
    const awayPrimary = new THREE.Color(this.awayClub.homeKit.primary);
    const colorDist = Math.hypot(homeColor.r - awayPrimary.r, homeColor.g - awayPrimary.g, homeColor.b - awayPrimary.b);
    const awayKit = colorDist < 0.42 ? this.awayClub.awayKit : this.awayClub.homeKit;

    for (let i = 0; i < count; i++) {
      const hMeta = this.homeClub.roster[i % this.homeClub.roster.length];
      const hp = new PlayerEntity(this.scene, 'home', hMeta, this.homeClub.homeKit, homeForm[i].position);
      hp.homeAnchor.set(
        homeForm[i].x * (HALF_WIDTH - 4),
        0,
        -HALF_LENGTH + homeForm[i].z * PITCH_SPAN_Z()
      );
      this.players.push(hp);

      const aMeta = this.awayClub.roster[i % this.awayClub.roster.length];
      const ap = new PlayerEntity(this.scene, 'away', aMeta, awayKit, awayForm[i].position);
      ap.homeAnchor.set(
        -awayForm[i].x * (HALF_WIDTH - 4),
        0,
        HALF_LENGTH - awayForm[i].z * PITCH_SPAN_Z()
      );
      this.players.push(ap);
    }

    const firstOutfield = this.players.find((p) => p.team === 'home' && !p.isGoalkeeper) ?? this.players[0];
    this.setControlledPlayer(firstOutfield);
  }

  private spawnTrainingSquad(): void {
    const homeForm = FORMATIONS_7['4-3-3'];
    // Home attackers + midfielders for practice
    for (let i = 0; i < 5; i++) {
      const idx = i === 0 ? 0 : i + 6;
      const meta = this.homeClub.roster[idx % this.homeClub.roster.length];
      const hp = new PlayerEntity(this.scene, 'home', meta, this.homeClub.homeKit, i === 0 ? 'GK' : homeForm[i].position);
      hp.homeAnchor.set(homeForm[i].x * 20, 0, i === 0 ? -HALF_LENGTH + 3 : 10 + i * 4);
      this.players.push(hp);
    }
    // Away GK + 2 defenders
    for (let i = 0; i < 3; i++) {
      const meta = this.awayClub.roster[i];
      const ap = new PlayerEntity(this.scene, 'away', meta, this.awayClub.awayKit, i === 0 ? 'GK' : 'CB');
      ap.homeAnchor.set(i === 0 ? 0 : (i === 1 ? -7 : 7), 0, i === 0 ? HALF_LENGTH - 2.2 : HALF_LENGTH - 15);
      this.players.push(ap);
    }
    const striker = this.players.find((p) => p.team === 'home' && !p.isGoalkeeper)!;
    this.setControlledPlayer(striker);
  }

  private setupTrainingDrill(drill: TrainingDrill): void {
    this.phase = 'playing';
    this.ball?.reset(0, 18);
    this.players.forEach((p) => {
      p.hasBall = false;
      p.position.copy(p.homeAnchor);
      p.velocity.set(0, 0, 0);
      p.facingAngle = p.team === 'home' ? 0 : Math.PI;
    });
    const striker = this.players.find((p) => p.team === 'home' && !p.isGoalkeeper)!;
    this.setControlledPlayer(striker);

    if (drill === 'penalties') {
      this.ball?.reset(0, HALF_LENGTH - PENALTY_SPOT_DISTANCE);
      striker.position.set(0, 0, HALF_LENGTH - PENALTY_SPOT_DISTANCE - 1.6);
      striker.facingAngle = 0;
      this.bannerText = 'PENALTY PRACTICE';
      this.bannerSubtext = 'Hold L to aim and power your shot';
    } else if (drill === 'shooting') {
      this.ball?.reset(0, HALF_LENGTH - 22);
      striker.position.set(0, 0, HALF_LENGTH - 23.5);
      this.bannerText = 'SHOOTING DRILL';
      this.bannerSubtext = 'Dribble and beat the keeper with L';
    } else if (drill === 'passing') {
      this.ball?.reset(0, 0);
      striker.position.set(0, 0, -1.5);
      this.bannerText = 'PASSING DRILL';
      this.bannerSubtext = 'J Short Pass · K Through Ball · I Lob';
    } else {
      this.ball?.reset(0, 12);
      striker.position.set(0, 0, 10.5);
      this.bannerText = 'TRAINING ARENA';
      this.bannerSubtext = 'Free Dribble · Skill Moves (E) · Shooting (L)';
    }
    this.phaseTimer = 2.5;
  }

  private arrangeWalkoutLineup(): void {
    this.ball?.reset(0, 0);
    let hi = 0;
    let ai = 0;
    for (const p of this.players) {
      p.hasBall = false;
      p.velocity.set(0, 0, 0);
      if (p.team === 'home') {
        p.position.set(-4, 0, -2 - hi * 1.4);
        p.facingAngle = Math.PI / 2;
        hi++;
      } else {
        p.position.set(-4, 0, 2 + ai * 1.4);
        p.facingAngle = Math.PI / 2;
        ai++;
      }
    }
  }

  private arrangeKickoff(kickoffTeam: 'home' | 'away'): void {
    this.lastKickoffTeam = kickoffTeam;
    this.ball?.reset(0, 0);
    if (this.ball) this.ball.kickoffGraceTimer = 0.8;

    let kickerAssigned = false;
    for (const p of this.players) {
      p.hasBall = false;
      p.pendingKick = null;
      p.slideTimer = 0;
      p.stunTimer = 0;
      p.velocity.set(0, 0, 0);

      // Clamp to own half on kickoff
      let x = p.homeAnchor.x;
      let z = p.homeAnchor.z;
      if (p.team === 'home') {
        z = Math.min(z, -2.5);
        p.facingAngle = 0;
      } else {
        z = Math.max(z, 2.5);
        p.facingAngle = Math.PI;
      }

      if (p.team === kickoffTeam && !kickerAssigned && (p.role === 'ST' || p.role === 'CAM' || p.role === 'CM')) {
        x = 0;
        z = p.team === 'home' ? -0.9 : 0.9;
        kickerAssigned = true;
        if (p.team === 'home') this.setControlledPlayer(p);
      }

      p.position.set(x, 0, z);
    }
  }

  private setControlledPlayer(p: PlayerEntity): void {
    if (this.controlledPlayer === p) return;
    if (this.controlledPlayer) this.controlledPlayer.setControlled(false);
    this.controlledPlayer = p;
    this.controlledPlayer.setControlled(true);
  }

  private switchToNearestHomePlayer(preferAhead = false): void {
    if (!this.ball) return;
    let best: PlayerEntity | null = null;
    let bestScore = Infinity;

    for (const p of this.players) {
      if (p.team !== 'home' || p.isGoalkeeper || p === this.controlledPlayer) continue;
      const d = p.position.distanceTo(this.ball.position);
      const bonus = preferAhead && p.position.z > this.ball.position.z - 2 ? -3 : 0;
      if (d + bonus < bestScore) {
        bestScore = d + bonus;
        best = p;
      }
    }
    if (best) this.setControlledPlayer(best);
  }

  private findPassTarget(
    passer: PlayerEntity,
    aimX: number,
    aimZ: number
  ): PlayerEntity | null {
    const aimLen = Math.hypot(aimX, aimZ);
    const dirX = aimLen > 0.1 ? aimX / aimLen : Math.sin(passer.facingAngle);
    const dirZ = aimLen > 0.1 ? aimZ / aimLen : Math.cos(passer.facingAngle);

    let best: PlayerEntity | null = null;
    let bestScore = -Infinity;

    for (const t of this.players) {
      if (t.team !== passer.team || t === passer) continue;
      const dx = t.position.x - passer.position.x;
      const dz = t.position.z - passer.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 2.2 || dist > 55) continue;

      const dot = (dx / dist) * dirX + (dz / dist) * dirZ;
      if (dot < 0.15) continue; // Only targets roughly in intended direction

      const distPenalty = Math.abs(dist - 16) * 0.018;
      const score = dot * 2.2 - distPenalty;
      if (score > bestScore) {
        bestScore = score;
        best = t;
      }
    }

    // Fallback: closest non-GK teammate if aiming tightly didn't match
    if (!best) {
      let minD = Infinity;
      for (const t of this.players) {
        if (t.team !== passer.team || t === passer) continue;
        const d = t.position.distanceTo(passer.position);
        if (d < minD) {
          minD = d;
          best = t;
        }
      }
    }
    return best;
  }

  private executePass(
    passer: PlayerEntity,
    kind: 'short' | 'through' | 'lob',
    aimX: number,
    aimZ: number
  ): void {
    if (!this.ball) return;
    const target = this.findPassTarget(passer, aimX, aimZ);

    let vx = 0;
    let vy = 0;
    let vz = 0;
    let anim: PendingKickType = kind === 'through' ? 'through_ball' : kind === 'lob' ? 'lob_pass' : 'short_pass';

    if (target) {
      const leadTime = kind === 'through' ? 0.85 : kind === 'lob' ? 0.95 : 0.32;
      const goalDir = passer.team === 'home' ? 1 : -1;
      const leadX = target.position.x + target.velocity.x * leadTime;
      const leadZ =
        target.position.z +
        target.velocity.z * leadTime +
        (kind === 'through' ? goalDir * 4.5 : 0);

      const dx = leadX - this.ball.position.x;
      const dz = leadZ - this.ball.position.z;
      const dist = Math.max(Math.hypot(dx, dz), 1);

      if (kind === 'lob') {
        const speed = THREE.MathUtils.clamp(dist * 0.85 + 8, 12, 24);
        vx = (dx / dist) * speed;
        vz = (dz / dist) * speed;
        vy = THREE.MathUtils.clamp(dist * 0.24 + 4.8, 5.5, 11.5);
      } else if (kind === 'through') {
        const speed = THREE.MathUtils.clamp(dist * 1.15 + 7, 13, 25);
        vx = (dx / dist) * speed;
        vz = (dz / dist) * speed;
        vy = 0.8;
      } else {
        const speed = THREE.MathUtils.clamp(dist * 1.18 + 5.5, 10, 22);
        vx = (dx / dist) * speed;
        vz = (dz / dist) * speed;
        vy = dist > 22 ? 3.2 : 0.4;
        if (dist > 22) anim = 'long_pass';
      }
      passer.facingAngle = Math.atan2(dx, dz);
    } else {
      const fx = Math.sin(passer.facingAngle);
      const fz = Math.cos(passer.facingAngle);
      const spd = kind === 'lob' ? 18 : 15;
      vx = fx * spd;
      vz = fz * spd;
      vy = kind === 'lob' ? 7.5 : 0.5;
    }

    passer.startPendingKick(
      {
        type: anim,
        timer: 0.14,
        vx,
        vy,
        vz,
        spinY: 0,
        targetTeammateId: target?.id,
      },
      anim
    );
  }

  private executeShot(
    shooter: PlayerEntity,
    power01: number,
    aimX: number,
    aimZ: number
  ): void {
    if (!this.ball) return;
    const goalZ = shooter.team === 'home' ? HALF_LENGTH : -HALF_LENGTH;
    const dxGoal = -shooter.position.x;
    const dzGoal = goalZ - shooter.position.z;
    const distToGoal = Math.hypot(dxGoal, dzGoal);

    // Directional aim bias inside goal frame
    const aimBiasX = THREE.MathUtils.clamp(aimX * 3.1, -GOAL_HALF_WIDTH + 0.55, GOAL_HALF_WIDTH - 0.55);
    const targetX = aimBiasX + (Math.random() - 0.5) * (1.2 - shooter.meta.shooting / 120);
    const dx = targetX - this.ball.position.x;
    const dz = goalZ - this.ball.position.z;
    const len = Math.max(Math.hypot(dx, dz), 0.1);

    const isAirborne = this.ball.position.y > 0.75;
    const isFinesse = Math.abs(aimX) > 0.45 && power01 < 0.75;
    const isLow = power01 < 0.42;

    const speed = THREE.MathUtils.lerp(18, 33, power01) * (0.92 + shooter.meta.shooting / 450);
    const vx = (dx / len) * speed;
    const vz = (dz / len) * speed;
    const vy = isLow
      ? 1.4 + power01 * 2.5
      : THREE.MathUtils.clamp(2.2 + power01 * 5.8 + (distToGoal > 24 ? 1.8 : 0), 2.0, 9.2);

    const spinY = isFinesse ? -Math.sign(aimX || 1) * 4.5 : 0;

    let anim: PendingKickType = 'shot_power';
    if (isAirborne) anim = this.ball.position.y > 1.35 ? 'header' : 'volley';
    else if (isFinesse) anim = 'shot_finesse';
    else if (isLow) anim = 'shot_low';

    shooter.facingAngle = Math.atan2(dx, dz);
    shooter.startPendingKick(
      {
        type: anim,
        timer: 0.15,
        vx,
        vy,
        vz,
        spinY,
      },
      anim
    );

    // Record shot statistic
    const stats = shooter.team === 'home' ? this.homeStats : this.awayStats;
    stats.shots += 1;
    if (Math.abs(targetX) < GOAL_HALF_WIDTH) {
      stats.shotsOnTarget += 1;
    }
    this.crowdExcitement = Math.min(1, this.crowdExcitement + 0.32);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);

    if (!this.paused) {
      this.totalElapsed += dt;
      this.stepSimulation(dt);
    }

    this.renderer.render(this.scene, this.cameraCtrl.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepSimulation(dt: number): void {
    this.input.update(dt);
    this.crowdExcitement = Math.max(0.08, this.crowdExcitement - dt * 0.16);
    this.stadium?.update(dt, this.totalElapsed, this.crowdExcitement);

    if (this.isShowcase) {
      this.stepShowcase(dt);
      return;
    }

    // Handle global triggers (Pause, Cycle Camera)
    const triggers = this.input.consumeTriggers();
    for (const trig of triggers) {
      if (trig === 'pause') {
        this.onMatchPhaseEvent?.('pause_pressed');
        return;
      }
      if (trig === 'cycleCamera') {
        this.cycleCamera();
      }
    }

    // Walkout presentation phase
    if (this.phase === 'walkout') {
      this.phaseTimer -= dt;
      for (const p of this.players) {
        const walking = this.phaseTimer > 0.7;
        p.updateMovement(dt, walking ? 1 : 0, 0, false, walking);
      }
      this.cameraCtrl.updateIntroOrbit(dt, 1 - Math.max(0, this.phaseTimer / 2.6));
      if (this.phaseTimer <= 0) {
        this.skipIntro();
      }
      this.emitHudPeriodic(dt);
      return;
    }

    // Goal celebration pause
    if (this.phase === 'goal_celebration') {
      this.phaseTimer -= dt;
      this.ball?.update(dt, false);
      for (const p of this.players) {
        p.updateMovement(dt, 0, 0, false, false);
      }
      if (this.ball && this.controlledPlayer) {
        this.cameraCtrl.updateGameplay(dt, this.ball.position, this.controlledPlayer.position, 1);
      }
      if (this.phaseTimer <= 0) {
        this.bannerText = null;
        this.bannerSubtext = null;
        this.phase = 'kickoff_ready';
        this.phaseTimer = 0.8;
        this.arrangeKickoff(this.lastKickoffTeam === 'home' ? 'away' : 'home');
      }
      this.emitHudPeriodic(dt);
      return;
    }

    // Kickoff / Set-piece short countdown
    if (this.phase === 'kickoff_ready') {
      this.phaseTimer -= dt;
      for (const p of this.players) p.updateMovement(dt, 0, 0, false, false);
      if (this.ball && this.controlledPlayer) {
        this.cameraCtrl.updateGameplay(dt, this.ball.position, this.controlledPlayer.position, 1);
      }
      if (this.phaseTimer <= 0) {
        this.phase = 'playing';
        this.bannerText = null;
        this.bannerSubtext = null;
        audioEngine.playWhistle('short');
      }
      this.emitHudPeriodic(dt);
      return;
    }

    if (
      this.phase === 'throw_in' ||
      this.phase === 'corner_kick' ||
      this.phase === 'goal_kick' ||
      this.phase === 'free_kick' ||
      this.phase === 'penalty_kick'
    ) {
      this.phaseTimer -= dt;
      for (const p of this.players) p.updateMovement(dt, 0, 0, false, false);
      if (this.ball && this.controlledPlayer) {
        this.cameraCtrl.updateGameplay(dt, this.ball.position, this.controlledPlayer.position, 1);
      }
      if (this.phaseTimer <= 0) {
        this.executeSetPieceResume();
      }
      this.emitHudPeriodic(dt);
      return;
    }

    if (this.phase === 'half_time' || this.phase === 'full_time') {
      for (const p of this.players) p.updateMovement(dt, 0, 0, false, false);
      return;
    }

    // Active Playing Phase
    if (!this.isTraining) {
      this.matchElapsed += dt;
      if (this.half === 1 && this.matchElapsed >= this.settings.halfLengthSeconds) {
        this.phase = 'half_time';
        this.bannerText = 'HALF TIME';
        this.bannerSubtext = `${this.homeClub.shortName} ${this.homeScore} - ${this.awayScore} ${this.awayClub.shortName}`;
        audioEngine.playWhistle('long');
        this.emitHud();
        this.onMatchPhaseEvent?.('half_time');
        return;
      }
      if (this.half === 2 && this.matchElapsed >= this.settings.halfLengthSeconds) {
        this.phase = 'full_time';
        this.bannerText = 'FULL TIME';
        this.bannerSubtext = `${this.homeClub.shortName} ${this.homeScore} - ${this.awayScore} ${this.awayClub.shortName}`;
        audioEngine.playWhistle('double');
        this.emitHud();
        this.onMatchPhaseEvent?.('full_time');
        return;
      }
    } else if (this.phaseTimer > 0) {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.bannerText = null;
        this.bannerSubtext = null;
      }
    }

    this.stepLiveGameplay(dt, triggers);
    this.emitHudPeriodic(dt);
  }

  private stepShowcase(dt: number): void {
    // AI-vs-AI warm-up in background menu
    this.stepAIOnly(dt);
    this.ball?.update(dt, false);
    if (this.ball) {
      // Keep ball inside pitch bounds in showcase
      if (Math.abs(this.ball.position.x) > HALF_WIDTH - 2 || Math.abs(this.ball.position.z) > HALF_LENGTH - 2) {
        this.ball.reset(0, 0);
        this.ball.applyImpulse((Math.random() - 0.5) * 10, 1.5, (Math.random() - 0.5) * 10);
      }
    }
    this.cameraCtrl.updateMenuShowcase(dt, this.totalElapsed);
  }

  private stepLiveGameplay(dt: number, triggers: string[]): void {
    if (!this.ball) return;

    // 1. Resolve User Input on Controlled Player
    const moveVec = this.input.getMoveVector();
    const basis = this.cameraCtrl.getCameraBasisXZ();
    const worldAimX = moveVec.x * basis.rightX + moveVec.y * basis.forwardX;
    const worldAimZ = moveVec.x * basis.rightZ + moveVec.y * basis.forwardZ;

    for (const trig of triggers) {
      if (trig === 'switchPlayer') {
        this.switchToNearestHomePlayer(true);
      } else if (this.controlledPlayer) {
        const cp = this.controlledPlayer;
        const distBall = cp.position.distanceTo(this.ball.position);
        const canKick = cp.hasBall || distBall < 1.9;

        if (trig === 'tackle') {
          if (!cp.hasBall) {
            cp.startSlideTackle(worldAimX, worldAimZ);
          }
        } else if (trig === 'skill') {
          if (cp.hasBall) {
            cp.triggerSkillMove();
            cp.velocity.x += Math.sin(cp.facingAngle) * 2.2;
            cp.velocity.z += Math.cos(cp.facingAngle) * 2.2;
          }
        } else if (trig === 'pass' && canKick && !cp.pendingKick) {
          this.executePass(cp, 'short', worldAimX, worldAimZ);
        } else if (trig === 'through' && canKick && !cp.pendingKick) {
          this.executePass(cp, 'through', worldAimX, worldAimZ);
        } else if (trig === 'lob' && canKick && !cp.pendingKick) {
          this.executePass(cp, 'lob', worldAimX, worldAimZ);
        } else if (trig === 'shootRelease' && canKick && !cp.pendingKick) {
          const power = this.input.consumeShotCharge();
          this.executeShot(cp, power, worldAimX, worldAimZ);
        }
      }
    }

    // 2. Step AI & Controlled Player Movements + Pending Kicks
    this.stepPlayersAndAI(dt, worldAimX, worldAimZ);

    // 3. Process Ball Ownership, Dribbling, Tackles & Fouls
    this.resolveBallInteractions(dt);

    // 4. Update Ball Physics & Check Out-of-Bounds / Goals
    const outEvent = this.ball.update(dt, true);
    if (outEvent) {
      this.handleBallOut(outEvent);
    }

    // 5. Update Camera
    if (this.controlledPlayer) {
      this.cameraCtrl.updateGameplay(dt, this.ball.position, this.controlledPlayer.position, 1);
    }
  }

  private stepAIOnly(dt: number): void {
    this.stepPlayersAndAI(dt, 0, 0, true);
    this.resolveBallInteractions(dt);
  }

  private stepPlayersAndAI(
    dt: number,
    userDirX: number,
    userDirZ: number,
    forceAllAI = false
  ): void {
    if (!this.ball) return;
    const diffMult = this.getDifficultyMultiplier(this.settings.difficulty);

    // Identify closest defender per team to press the ball
    const closestHome = this.findClosestChaser('home');
    const closestAway = this.findClosestChaser('away');

    for (const p of this.players) {
      // Execute pending kick when foot reaches contact frame
      if (p.pendingKick) {
        p.pendingKick.timer -= dt;
        if (p.pendingKick.timer <= 0) {
          const k = p.pendingKick;
          p.pendingKick = null;
          if (p.hasBall || p.position.distanceTo(this.ball.position) < 2.15) {
            p.hasBall = false;
            p.pickupCooldown = 0.34;
            this.ball.applyImpulse(k.vx, k.vy, k.vz, k.spinY);
            this.ball.lastTouchTeam = p.team;
            this.ball.lastTouchPlayerName = p.meta.name;

            if (k.type === 'short_pass' || k.type === 'long_pass' || k.type === 'through_ball' || k.type === 'lob_pass') {
              const st = p.team === 'home' ? this.homeStats : this.awayStats;
              st.passesAttempted += 1;
              audioEngine.playKick(0.45);
              // Auto-switch to home receiver on pass
              if (p.team === 'home' && !forceAllAI && k.targetTeammateId) {
                const receiver = this.players.find((pl) => pl.id === k.targetTeammateId);
                if (receiver && !receiver.isGoalkeeper) {
                  this.setControlledPlayer(receiver);
                }
              }
            } else {
              audioEngine.playKick(0.88);
            }
          }
        }
      }

      const isUser = !forceAllAI && p === this.controlledPlayer;
      if (isUser) {
        p.updateMovement(dt, userDirX, userDirZ, this.input.isSprinting(), true);
        continue;
      }

      // Goalkeeper AI
      if (p.isGoalkeeper) {
        this.stepGoalkeeperAI(p, dt);
        continue;
      }

      // Outfield AI
      const attackDir = p.team === 'home' ? 1 : -1;
      const isChaser = p === closestHome || p === closestAway;

      if (p.hasBall) {
        // AI Ball Carrier Decision: Shoot, Pass, or Dribble
        const oppGoalZ = attackDir * HALF_LENGTH;
        const distGoal = Math.hypot(p.position.x, oppGoalZ - p.position.z);

        // Shoot if within realistic shooting range
        if (distGoal < 23 && Math.random() < 0.065 * diffMult && !p.pendingKick) {
          this.executeShot(p, 0.55 + Math.random() * 0.35, (Math.random() - 0.5) * 1.4, attackDir);
          p.updateMovement(dt, 0, attackDir, false, true);
          continue;
        }

        // Check pressure from nearest opponent
        let minOppDist = Infinity;
        for (const opp of this.players) {
          if (opp.team === p.team) continue;
          const d = opp.position.distanceTo(p.position);
          if (d < minOppDist) minOppDist = d;
        }

        if ((minOppDist < 4.5 || Math.random() < 0.018) && !p.pendingKick) {
          this.executePass(p, Math.random() < 0.3 ? 'through' : 'short', (Math.random() - 0.5) * 0.6, attackDir);
          p.updateMovement(dt, 0, attackDir, false, true);
          continue;
        }

        // Dribble toward opponent goal & open lane
        const tx = THREE.MathUtils.clamp(p.position.x * 0.65, -16, 16);
        const tz = oppGoalZ - attackDir * 10;
        const dx = tx - p.position.x;
        const dz = tz - p.position.z;
        p.updateMovement(dt, dx, dz, minOppDist < 9, true);
      } else if (isChaser && (!this.isTraining || p.team === 'away')) {
        // Press the ball / intercept
        const dx = this.ball.position.x - p.position.x;
        const dz = this.ball.position.z - p.position.z;
        const dist = Math.hypot(dx, dz);
        const oppHasBall = this.ball.ownerId !== null && !this.ball.ownerId.startsWith(p.team);

        if (oppHasBall && dist < 2.3 && p.slideCooldown <= 0 && Math.random() < 0.025 * diffMult) {
          p.startSlideTackle(dx, dz);
        } else if (oppHasBall && dist < 1.35 && !p.anim.isPlayingOneShot()) {
          p.anim.playOneShot('standing_tackle', 1.0, 0.08);
        }

        p.updateMovement(dt, dx, dz, dist > 5.5, true);
      } else {
        // Tactical positioning shifted by ball position
        const ballShiftZ = this.ball.position.z * 0.36;
        const ballShiftX = this.ball.position.x * 0.25;
        const teamHasBall = this.ball.ownerId?.startsWith(p.team) ?? false;
        const pushForward = teamHasBall ? attackDir * 7.5 : -attackDir * 4.5;

        const targetX = THREE.MathUtils.clamp(p.homeAnchor.x + ballShiftX, -HALF_WIDTH + 3, HALF_WIDTH - 3);
        const targetZ = THREE.MathUtils.clamp(
          p.homeAnchor.z + ballShiftZ + pushForward,
          -HALF_LENGTH + 4,
          HALF_LENGTH - 4
        );

        const dx = targetX - p.position.x;
        const dz = targetZ - p.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 1.2) {
          p.updateMovement(dt, dx, dz, dist > 14, true);
        } else {
          // Face the ball while holding shape
          const bdx = this.ball.position.x - p.position.x;
          const bdz = this.ball.position.z - p.position.z;
          p.facingAngle = Math.atan2(bdx, bdz);
          p.updateMovement(dt, 0, 0, false, true);
        }
      }
    }
  }

  private stepGoalkeeperAI(gk: PlayerEntity, dt: number): void {
    if (!this.ball) return;
    const goalZ = gk.team === 'home' ? -HALF_LENGTH : HALF_LENGTH;
    const outDir = gk.team === 'home' ? 1 : -1;

    if (gk.hasBall) {
      // Keeper holds briefly then distributes to a teammate
      if (!gk.pendingKick) {
        const target = this.findPassTarget(gk, 0, outDir);
        const tx = target ? target.position.x - gk.position.x : 0;
        const tz = target ? target.position.z - gk.position.z : outDir;
        const dist = target ? target.position.distanceTo(gk.position) : 25;
        const isThrow = dist < 20;
        const len = Math.max(Math.hypot(tx, tz), 0.1);
        const spd = isThrow ? 15 : 23;
        gk.facingAngle = Math.atan2(tx, tz);
        gk.startPendingKick(
          {
            type: isThrow ? 'gk_throw' : 'gk_kick',
            timer: 0.25,
            vx: (tx / len) * spd,
            vy: isThrow ? 2.4 : 6.5,
            vz: (tz / len) * spd,
            spinY: 0,
            targetTeammateId: target?.id,
          },
          isThrow ? 'gk_throw' : 'gk_kick'
        );
      }
      gk.updateMovement(dt, 0, 0, false, true);
      return;
    }

    // Track shot trajectory for diving save!
    const distToGoalZ = Math.abs(this.ball.position.z - goalZ);
    const ballMovingTowardGoal =
      (gk.team === 'home' && this.ball.velocity.z < -7.5) ||
      (gk.team === 'away' && this.ball.velocity.z > 7.5);

    if (ballMovingTowardGoal && distToGoalZ < 17 && !gk.anim.isPlayingOneShot()) {
      const lateralOffset = this.ball.position.x - gk.position.x;
      if (Math.abs(lateralOffset) > 0.8 && Math.abs(lateralOffset) < 4.2) {
        const diveRight = lateralOffset * outDir < 0;
        gk.anim.playOneShot(diveRight ? 'gk_dive_right' : 'gk_dive_left', 1.05, 0.05);
        gk.velocity.x = Math.sign(lateralOffset) * 5.2;
      } else if (this.ball.position.y > 1.35) {
        gk.anim.playOneShot('gk_jump', 1.0, 0.05);
      }
    }

    // Default positioning along goalmouth arc
    const targetX = THREE.MathUtils.clamp(this.ball.position.x * 0.28, -GOAL_HALF_WIDTH + 0.6, GOAL_HALF_WIDTH - 0.6);
    const stepOut = THREE.MathUtils.clamp((1 - distToGoalZ / 38) * 3.8, 1.3, 4.8);
    const targetZ = goalZ + outDir * stepOut;

    const dx = targetX - gk.position.x;
    const dz = targetZ - gk.position.z;
    const d = Math.hypot(dx, dz);

    gk.facingAngle = Math.atan2(this.ball.position.x - gk.position.x, this.ball.position.z - gk.position.z);
    if (d > 0.25) {
      gk.updateMovement(dt, dx, dz, d > 2.0, true);
    } else {
      gk.updateMovement(dt, 0, 0, false, true);
    }
  }

  private findClosestChaser(team: 'home' | 'away'): PlayerEntity | null {
    if (!this.ball) return null;
    let best: PlayerEntity | null = null;
    let bestD = Infinity;
    for (const p of this.players) {
      if (p.team !== team || p.isGoalkeeper) continue;
      const d = p.position.distanceTo(this.ball.position);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  private resolveBallInteractions(dt: number): void {
    if (!this.ball) return;

    // Update possession stats
    if (this.ball.ownerId) {
      if (this.ball.ownerId.startsWith('home')) this.homeStats.possessionTime += dt;
      else this.awayStats.possessionTime += dt;
    }

    // 1. Dribbling physics for current owner
    const owner = this.players.find((p) => p.hasBall);
    if (owner) {
      const spd = Math.hypot(owner.velocity.x, owner.velocity.z);
      owner.dribbleTouchPhase += dt * (4 + spd * 1.4);
      const sway = Math.sin(owner.dribbleTouchPhase) * 0.14;
      const leadDist = 0.56 + Math.min(spd / 8.5, 1) * 0.26;
      const fx = Math.sin(owner.facingAngle);
      const fz = Math.cos(owner.facingAngle);
      const rx = Math.cos(owner.facingAngle);
      const rz = -Math.sin(owner.facingAngle);

      const targetBallX = owner.position.x + fx * leadDist + rx * sway;
      const targetBallZ = owner.position.z + fz * leadDist + rz * sway;

      // Smooth spring-follow so the ball rolls naturally ahead of the boots
      this.ball.position.x = THREE.MathUtils.lerp(this.ball.position.x, targetBallX, 1 - Math.exp(-22 * dt));
      this.ball.position.z = THREE.MathUtils.lerp(this.ball.position.z, targetBallZ, 1 - Math.exp(-22 * dt));
      this.ball.position.y = BALL_RADIUS;
      this.ball.velocity.set(owner.velocity.x, 0, owner.velocity.z);
    }

    // 2. Player-vs-Ball pickup, GK save, & Sliding Tackle interception / Foul detection
    for (const p of this.players) {
      if (p.pickupCooldown > 0 || p.stunTimer > 0) continue;

      const distXZ = Math.hypot(p.position.x - this.ball.position.x, p.position.z - this.ball.position.z);
      const reachableY = p.isGoalkeeper ? 2.45 : 1.55;

      // Sliding tackle ball interception & foul check
      if (p.slideTimer > 0.12 && !p.hasBall) {
        if (distXZ < 1.25 && this.ball.position.y < 0.9) {
          // Cleanly won the ball!
          if (owner && owner !== p) {
            owner.hasBall = false;
            owner.pickupCooldown = 0.7;
            owner.stunTimer = 0.45;
          }
          p.hasBall = true;
          p.pickupCooldown = 0.2;
          this.ball.ownerId = p.id;
          this.ball.lastTouchTeam = p.team;
          this.ball.lastTouchPlayerName = p.meta.name;
          (p.team === 'home' ? this.homeStats : this.awayStats).tackles += 1;
          audioEngine.playKick(0.4);
          if (p.team === 'home' && !this.isShowcase) this.setControlledPlayer(p);
          break;
        }

        // Check foul against opponent ball-carrier when missing the ball
        if (owner && owner.team !== p.team) {
          const oppDist = p.position.distanceTo(owner.position);
          if (oppDist < 0.92 && distXZ > 1.25) {
            this.triggerFoul(p, owner);
            return;
          }
        }
      }

      // Standard loose-ball pickup or GK save
      const captureRadius = p.isGoalkeeper ? 1.35 : 0.85;
      if (distXZ < captureRadius && this.ball.position.y < reachableY) {
        if (!owner) {
          // Was a pass completed?
          if (this.ball.lastTouchTeam === p.team) {
            (p.team === 'home' ? this.homeStats : this.awayStats).passesCompleted += 1;
          }

          if (p.isGoalkeeper && Math.hypot(this.ball.velocity.x, this.ball.velocity.z) > 10) {
            p.anim.playOneShot('gk_catch', 1.0, 0.05);
            audioEngine.playKick(0.35);
          } else if (Math.hypot(this.ball.velocity.x, this.ball.velocity.z) > 8 && !p.anim.isPlayingOneShot()) {
            p.anim.playOneShot('first_touch', 1.1, 0.06);
          }

          p.hasBall = true;
          this.ball.ownerId = p.id;
          this.ball.lastTouchTeam = p.team;
          this.ball.lastTouchPlayerName = p.meta.name;
          if (p.team === 'home' && !p.isGoalkeeper && !this.isShowcase) {
            this.setControlledPlayer(p);
          }
          break;
        } else if (owner.team !== p.team && p.slideTimer <= 0 && !p.isGoalkeeper) {
          // Standing challenge / dispossession
          const defStrength = p.meta.defending + Math.random() * 25;
          const dribStrength = owner.meta.dribbling + Math.random() * 25;
          if (defStrength > dribStrength) {
            owner.hasBall = false;
            owner.pickupCooldown = 0.6;
            p.hasBall = true;
            this.ball.ownerId = p.id;
            this.ball.lastTouchTeam = p.team;
            this.ball.lastTouchPlayerName = p.meta.name;
            (p.team === 'home' ? this.homeStats : this.awayStats).tackles += 1;
            p.anim.playOneShot('standing_tackle', 1.1, 0.06);
            audioEngine.playKick(0.35);
            if (p.team === 'home' && !this.isShowcase) this.setControlledPlayer(p);
            break;
          }
        }
      }
    }

    // 3. Soft player-player body separation
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const d = Math.hypot(dx, dz);
        const minD = PLAYER_RADIUS * 2;
        if (d < minD && d > 0.001) {
          const push = (minD - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          a.position.x -= nx * push;
          a.position.z -= nz * push;
          b.position.x += nx * push;
          b.position.z += nz * push;
        }
      }
    }
  }

  private triggerFoul(fouler: PlayerEntity, victim: PlayerEntity): void {
    if (!this.ball || this.isTraining) return;
    audioEngine.playWhistle('long');
    (fouler.team === 'home' ? this.homeStats : this.awayStats).fouls += 1;
    victim.hasBall = false;
    this.ball.ownerId = null;

    // Check if foul occurred inside fouler's penalty box
    const boxZ = fouler.team === 'home' ? -HALF_LENGTH : HALF_LENGTH;
    const inBoxZ = Math.abs(victim.position.z - boxZ) < PENALTY_AREA_LENGTH;
    const inBoxX = Math.abs(victim.position.x) < PENALTY_AREA_WIDTH / 2;

    this.setPieceTeam = victim.team;
    if (inBoxZ && inBoxX) {
      this.phase = 'penalty_kick';
      this.setPieceSpot.set(0, 0, boxZ + (fouler.team === 'home' ? PENALTY_SPOT_DISTANCE : -PENALTY_SPOT_DISTANCE));
      this.bannerText = 'PENALTY KICK!';
      this.bannerSubtext = `Foul by ${fouler.meta.name} in the box`;
    } else {
      this.phase = 'free_kick';
      this.setPieceSpot.copy(victim.position);
      this.bannerText = 'FREE KICK';
      this.bannerSubtext = `Foul committed by ${fouler.meta.name}`;
    }

    this.phaseTimer = 1.4;
    this.ball.reset(this.setPieceSpot.x, this.setPieceSpot.z);
    this.positionForSetPiece();
  }

  private handleBallOut(ev: { type: 'goal' | 'sideline' | 'endline'; scoringTeam?: 'home' | 'away'; x?: number; z?: number; end?: 'home' | 'away' }): void {
    if (!this.ball) return;

    if (ev.type === 'goal' && ev.scoringTeam) {
      if (this.isTraining) {
        this.bannerText = 'GOAL!';
        this.bannerSubtext = 'Great finish! Resetting drill...';
        audioEngine.playGoalRoar();
        this.crowdExcitement = 1.0;
        setTimeout(() => {
          if (!this.disposed && this.isTraining) this.setupTrainingDrill(this.trainingDrill);
        }, 1400);
        return;
      }

      if (ev.scoringTeam === 'home') this.homeScore += 1;
      else this.awayScore += 1;

      const scorer = this.ball.lastTouchPlayerName ?? (ev.scoringTeam === 'home' ? this.homeClub.roster[9].name : this.awayClub.roster[9].name);
      this.lastGoalScorer = scorer;
      this.crowdExcitement = 1.0;
      audioEngine.playWhistle('short');
      audioEngine.playGoalRoar();

      this.bannerText = 'GOAL!';
      this.bannerSubtext = `${scorer} · ${this.homeClub.shortName} ${this.homeScore} - ${this.awayScore} ${this.awayClub.shortName}`;
      this.phase = 'goal_celebration';
      this.phaseTimer = 2.8;

      for (const p of this.players) {
        p.hasBall = false;
        p.pendingKick = null;
        if (p.team === ev.scoringTeam) {
          p.anim.playOneShot('celebration', 1.0, 0.08);
        } else {
          p.anim.playOneShot('disappointment', 1.0, 0.08);
        }
      }
      this.emitHud();
      return;
    }

    if (this.isTraining) {
      this.setupTrainingDrill(this.trainingDrill);
      return;
    }

    audioEngine.playWhistle('short');
    const lastTeam = this.ball.lastTouchTeam ?? 'home';
    const restartTeam: 'home' | 'away' = lastTeam === 'home' ? 'away' : 'home';
    this.setPieceTeam = restartTeam;

    if (ev.type === 'sideline') {
      this.phase = 'throw_in';
      this.setPieceSpot.set(ev.x ?? HALF_WIDTH, 0, ev.z ?? 0);
      this.bannerText = 'THROW-IN';
      this.bannerSubtext = restartTeam === 'home' ? this.homeClub.name : this.awayClub.name;
    } else if (ev.type === 'endline') {
      const defendingTeam: 'home' | 'away' = ev.end === 'home' ? 'home' : 'away';
      if (lastTeam === defendingTeam) {
        // Corner kick for attacking team
        this.phase = 'corner_kick';
        this.setPieceTeam = defendingTeam === 'home' ? 'away' : 'home';
        const cornerX = (ev.x ?? 0) >= 0 ? HALF_WIDTH - 0.5 : -HALF_WIDTH + 0.5;
        const cornerZ = ev.end === 'home' ? -HALF_LENGTH + 0.5 : HALF_LENGTH - 0.5;
        this.setPieceSpot.set(cornerX, 0, cornerZ);
        (this.setPieceTeam === 'home' ? this.homeStats : this.awayStats).corners += 1;
        this.bannerText = 'CORNER KICK';
        this.bannerSubtext = this.setPieceTeam === 'home' ? this.homeClub.name : this.awayClub.name;
      } else {
        // Goal kick for defending team
        this.phase = 'goal_kick';
        this.setPieceTeam = defendingTeam;
        const gz = ev.end === 'home' ? -HALF_LENGTH + 5.5 : HALF_LENGTH - 5.5;
        this.setPieceSpot.set(0, 0, gz);
        this.bannerText = 'GOAL KICK';
        this.bannerSubtext = this.setPieceTeam === 'home' ? this.homeClub.name : this.awayClub.name;
      }
    }

    this.phaseTimer = 1.15;
    this.ball.reset(this.setPieceSpot.x, this.setPieceSpot.z);
    this.positionForSetPiece();
  }

  private positionForSetPiece(): void {
    let taker: PlayerEntity | null = null;
    let bestD = Infinity;
    for (const p of this.players) {
      p.hasBall = false;
      p.pendingKick = null;
      p.velocity.set(0, 0, 0);
      if (p.team === this.setPieceTeam && (this.phase === 'goal_kick' ? p.isGoalkeeper : !p.isGoalkeeper)) {
        const d = p.position.distanceTo(this.setPieceSpot);
        if (d < bestD) {
          bestD = d;
          taker = p;
        }
      }
    }
    if (taker) {
      const goalDir = taker.team === 'home' ? 1 : -1;
      taker.position.set(this.setPieceSpot.x, 0, this.setPieceSpot.z - goalDir * 1.1);
      taker.facingAngle = Math.atan2(-this.setPieceSpot.x, goalDir * HALF_LENGTH - this.setPieceSpot.z);
      if (taker.team === 'home' && !taker.isGoalkeeper) {
        this.setControlledPlayer(taker);
      }
    }
  }

  private executeSetPieceResume(): void {
    if (!this.ball) return;
    const goalDir = this.setPieceTeam === 'home' ? 1 : -1;
    const taker = this.players.find(
      (p) => p.team === this.setPieceTeam && p.position.distanceTo(this.setPieceSpot) < 3.5
    );

    if (this.phase === 'penalty_kick' && taker) {
      this.executeShot(taker, 0.72, (Math.random() - 0.5) * 1.1, goalDir);
    } else if (taker) {
      this.executePass(taker, this.phase === 'corner_kick' ? 'lob' : 'short', -this.setPieceSpot.x * 0.05, goalDir);
    }

    this.phase = 'playing';
    this.bannerText = null;
    this.bannerSubtext = null;
    audioEngine.playWhistle('short');
  }

  private getDifficultyMultiplier(d: DifficultyLevel): number {
    if (d === 'amateur') return 0.75;
    if (d === 'world_class') return 1.35;
    return 1.0;
  }

  private emitHudPeriodic(dt: number): void {
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private emitHud(): void {
    if (!this.onHudUpdate) return;
    const halfDur = Math.max(this.settings.halfLengthSeconds, 10);
    const halfProgress = THREE.MathUtils.clamp(this.matchElapsed / halfDur, 0, 1);
    const totalMatchMinutes = (this.half === 1 ? 0 : 45) + halfProgress * 45;
    const mins = Math.floor(totalMatchMinutes);
    const secs = Math.floor((totalMatchMinutes - mins) * 60);

    this.onHudUpdate({
      homeScore: this.homeScore,
      awayScore: this.awayScore,
      matchClockMinutes: mins,
      matchClockSeconds: secs,
      half: this.half,
      phase: this.phase,
      bannerText: this.bannerText,
      bannerSubtext: this.bannerSubtext,
      controlledPlayerName: this.controlledPlayer?.meta.name ?? 'Player',
      controlledPlayerNumber: this.controlledPlayer?.meta.number ?? 10,
      controlledStamina: this.controlledPlayer?.stamina ?? 1,
      shotPower: this.input.isChargingShot() ? this.input.getShotCharge() : 0,
      homeStats: { ...this.homeStats },
      awayStats: { ...this.awayStats },
      cameraPreset: this.cameraCtrl.preset,
      lastGoalScorer: this.lastGoalScorer,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.input.detach();
    this.players.forEach((p) => p.dispose());
    this.ball?.dispose();
    this.stadium?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

function PITCH_SPAN_Z(): number {
  return HALF_LENGTH * 2;
}
