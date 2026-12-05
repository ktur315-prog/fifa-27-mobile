export type GameScreen =
  | 'main_menu'
  | 'match_setup'
  | 'team_selection'
  | 'career'
  | 'tournament'
  | 'training'
  | 'settings'
  | 'loading'
  | 'match_intro'
  | 'gameplay'
  | 'pause'
  | 'half_time'
  | 'full_time';

export type GameMode = 'kickoff' | 'career' | 'tournament' | 'training';

export type TrainingDrill = 'free_play' | 'shooting' | 'passing' | 'penalties';

export type FormationName = '4-3-3' | '4-4-2' | '4-2-3-1' | '3-5-2';

export type StadiumWeather = 'night_floodlights' | 'golden_sunset' | 'daylight' | 'overcast';

export type DifficultyLevel = 'amateur' | 'professional' | 'world_class';

export type CameraPreset = 'broadcast' | 'dynamic' | 'close';

export type GraphicsQuality = 'auto' | 'high' | 'medium' | 'low';

export type AnimationName =
  | 'idle'
  | 'walk'
  | 'jog'
  | 'sprint'
  | 'accelerate'
  | 'decelerate'
  | 'turn_left'
  | 'turn_right'
  | 'run_backward'
  | 'strafe_left'
  | 'strafe_right'
  | 'quick_cut'
  | 'pass_left'
  | 'pass_right'
  | 'short_pass'
  | 'long_pass'
  | 'through_ball'
  | 'lob_pass'
  | 'shot_low'
  | 'shot_power'
  | 'shot_finesse'
  | 'volley'
  | 'header'
  | 'first_touch'
  | 'ball_trap'
  | 'dribble'
  | 'close_control'
  | 'shield_ball'
  | 'skill_stepover'
  | 'standing_tackle'
  | 'sliding_tackle'
  | 'interception'
  | 'block_shot'
  | 'jump'
  | 'land'
  | 'celebration'
  | 'disappointment'
  | 'gk_catch'
  | 'gk_dive_left'
  | 'gk_dive_right'
  | 'gk_jump'
  | 'gk_throw'
  | 'gk_kick';

export type PlayerPosition = 'GK' | 'LB' | 'CB' | 'RB' | 'CDM' | 'CM' | 'CAM' | 'LW' | 'RW' | 'ST';

export interface PlayerMeta {
  id: string;
  name: string;
  number: number;
  position: PlayerPosition;
  rating: number;
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  skinTone: string;
  hairColor: string;
}

export interface KitColors {
  primary: string;
  secondary: string;
  shorts: string;
  socks: string;
  gkPrimary: string;
  gkSecondary: string;
}

export interface Club {
  id: string;
  name: string;
  shortName: string;
  city: string;
  league: string;
  attack: number;
  midfield: number;
  defense: number;
  overall: number;
  defaultFormation: FormationName;
  homeKit: KitColors;
  awayKit: KitColors;
  roster: PlayerMeta[];
}

export interface GameSettings {
  difficulty: DifficultyLevel;
  halfLengthSeconds: number;
  cameraPreset: CameraPreset;
  graphicsQuality: GraphicsQuality;
  soundVolume: number;
  muted: boolean;
  showMobileControls: 'auto' | 'always' | 'off';
  squadSize: 11 | 7;
}

export type MatchPhase =
  | 'walkout'
  | 'kickoff_ready'
  | 'playing'
  | 'goal_celebration'
  | 'throw_in'
  | 'corner_kick'
  | 'goal_kick'
  | 'free_kick'
  | 'penalty_kick'
  | 'half_time'
  | 'full_time';

export interface TeamMatchStats {
  possessionTime: number;
  shots: number;
  shotsOnTarget: number;
  passesAttempted: number;
  passesCompleted: number;
  tackles: number;
  fouls: number;
  corners: number;
}

export interface MatchHudState {
  homeScore: number;
  awayScore: number;
  matchClockMinutes: number;
  matchClockSeconds: number;
  half: 1 | 2;
  phase: MatchPhase;
  bannerText: string | null;
  bannerSubtext: string | null;
  controlledPlayerName: string;
  controlledPlayerNumber: number;
  controlledStamina: number;
  shotPower: number;
  homeStats: TeamMatchStats;
  awayStats: TeamMatchStats;
  cameraPreset: CameraPreset;
  lastGoalScorer: string | null;
}

export interface CareerStanding {
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

export interface CareerState {
  clubId: string;
  matchday: number;
  standings: CareerStanding[];
  trainingBoost: number;
}

export interface TournamentMatch {
  id: string;
  round: 'QF' | 'SF' | 'FINAL';
  homeClubId: string | null;
  awayClubId: string | null;
  homeScore: number | null;
  awayScore: number | null;
  winnerId: string | null;
}

export interface TournamentState {
  userClubId: string;
  currentRound: 'QF' | 'SF' | 'FINAL' | 'CHAMPION' | 'ELIMINATED';
  matches: TournamentMatch[];
}

export interface CustomAssetStatus {
  playerModelName: string | null;
  playerVertexCount: number;
  playerMeshCount: number;
  playerBoneCount: number;
  stadiumModelName: string | null;
  stadiumMeshCount: number;
  stadiumMaterialCount: number;
  isRiggedPlayerActive: boolean;
  isCustomStadiumActive: boolean;
}
