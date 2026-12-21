import type { DifficultyTierId } from './difficulty';
import type { UpgradeBranchId } from './upgrades';
import type { StageObjectiveProgress } from './objectives';
import type { SynergyId } from './synergies';
import type { RunSummaryReport } from './analytics';

export type Lang = 'fa' | 'en';

export type GameMode = 'campaign' | 'endless';

export type GamePhase =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'STAGE_CLEAR'
  | 'CAMPAIGN_VICTORY'
  | 'GAME_OVER';

export type DefenderId =
  | 'dewbell'
  | 'thornlance'
  | 'embercup'
  | 'barkshield'
  | 'mosskeeper'
  | 'bloomweaver'
  | 'snaptrap'
  | 'voltfern'
  | 'sunspire'
  | 'willowward';

export type EnemyId =
  | 'greyling'
  | 'mirewing'
  | 'shardback'
  | 'hushcap'
  | 'rootmaw'
  | 'blightrunner'
  | 'sporehex'
  | 'shellmite'
  | 'galewisp'
  | 'sootwarden'
  | 'cinderimp'
  | 'vesperion'
  | 'pyrecolossus';

export type StageAmbientType = 'pollen' | 'mist' | 'ember' | 'lunar' | 'aqua' | 'ash';

export type AnimClip = 'idle' | 'walk' | 'attack' | 'special' | 'hit' | 'death';

export type MirewingPhase =
  | 'transit'
  | 'orbit'
  | 'return'
  | 'forced-land'
  | 'ground';

export type AchievementId =
  | 'first_clear'
  | 'perfect_sanctuary'
  | 'steam_alchemist'
  | 'boss_slayer'
  | 'anti_air_ace'
  | 'swift_tactician';

export interface ChallengeModifiers {
  swiftSwarm: boolean; // +18% enemy speed
  thickCarapace: boolean; // +20% enemy HP
  leanHarvest: boolean; // -15% starting Dewlight
}

export interface LocalizedText {
  fa: string;
  en: string;
}

export interface AchievementDef {
  id: AchievementId;
  title: LocalizedText;
  description: LocalizedText;
  icon: 'trophy' | 'heart' | 'flame' | 'skull' | 'wind' | 'zap';
}

export interface DefenderDef {
  id: DefenderId;
  name: LocalizedText;
  roleShort: LocalizedText;
  description: LocalizedText;
  cost: number;
  maxHp: number;
  cooldown: number;
  attackInterval: number;
  damage: number;
  armorPierce: number;
  splashRadius: number;
  isProducer?: boolean;
  produceInterval?: number;
  produceAmount?: number;
  isTank?: boolean;
  isSupport?: boolean;
  isControl?: boolean;
  sprite: string;
  accent: string;
  tint: string;
}

export interface EnemyDef {
  id: EnemyId;
  name: LocalizedText;
  maxHp: number;
  armor: number; // 0..0.75 damage reduction before pierce
  speed: number; // px/s on ground
  airSpeed?: number; // px/s in flight (mirewing)
  biteDamage: number;
  biteInterval: number;
  slowImmune?: boolean;
  rootImmune?: boolean;
  flyingScout?: boolean;
  disruptor?: boolean;
  reward: number;
  sprite: string;
  scale: number;
}

export interface WaveEntry {
  delay: number; // seconds after wave start
  enemyId: EnemyId;
  lane: number; // 0..4 (or -1 for auto-pick)
}

export interface StageDef {
  id: string;
  index: number;
  name: LocalizedText;
  subtitle: LocalizedText;
  background: string;
  ambientColor: string;
  ambientType: StageAmbientType;
  startingDew: number;
  prepSeconds: number;
  waves: WaveEntry[][];
  difficulty: 1 | 2 | 3 | 4 | 5;
}

export interface DefenderEntity {
  uid: number;
  id: DefenderId;
  lane: number;
  col: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  barrier: number;
  attackTimer: number;
  produceTimer: number;
  buffTimer: number; // bloomweaver buff remaining
  buffMultiplier: number; // 1.18 when buffed (never for dewbell)
  protectedByBarkshield: boolean;
  silenceTimer: number;
  hitFlash: number;
  clip: AnimClip;
  clipTime: number;
  clipDuration: number;
  spawnTime: number;
  level: number;
  branch?: UpgradeBranchId;
  totalInvested: number;
  recoil: number;
  chargeGlow: number;
  kills: number;
  damageDealt: number;
  hastedByEvent: boolean;
  willowWardTimer: number; // -18% dmg taken buff from Willowward
  lastTargetUid: number | null; // Sunspire solar focus stack
  focusStacks: number;
  trapActiveTimer: number; // Snaptrap snap cooldown visual
}

export interface EnemyEntity {
  uid: number;
  id: EnemyId;
  lane: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  armor: number;
  biteTimer: number;
  slowTimer: number;
  slowFactor: number; // 0.48 when slowed
  hitFlash: number;
  knockbackVel: number;
  clip: AnimClip;
  clipTime: number;
  clipDuration: number;
  deadTimer: number;
  stepTimer: number;
  bankAngle: number;
  prevX: number;
  prevY: number;
  spawnTime?: number;
  // Tactical AI coordination flags
  formationGuarded: boolean; // shielded behind Shardback/Sootwarden
  packBonus: boolean; // sprinting with nearby Greylings
  rootTimer: number; // immobilized by Snaptrap
  dashUsed: boolean; // Blightrunner mid-field dash
  shieldHp: number; // Sootwarden forward ash wall HP
  specialCooldown: number; // Sporehex heal / Galewisp lane-shift / Cinderimp prime
  isBoss: boolean;
  // Boss multi-phase state (Rootmaw, Vesperion, Pyrecolossus)
  bossPhase: 1 | 2 | 3;
  bossRoarTimer: number;
  bossSummonedEscorts: boolean;
  // Mirewing aerial scout state
  isFlying: boolean;
  flyPhase: MirewingPhase;
  flyHeight: number; // 0..1 visual lift
  flyTargetX: number;
  flyTargetY: number;
  flyOrbitCount: number;
  flyOrbitAngle: number;
  flyOrbitCenterX: number;
  flyOrbitCenterY: number;
  flyOrbitTimer: number;
  flyDuration: number;
  flyElapsed: number;
  flyStartX: number;
  flyStartY: number;
  // Hushcap disruptor telegraph state
  telegraphActive: boolean;
  telegraphProgress: number; // 0..1
  telegraphDuration: number;
  telegraphCooldown: number;
  telegraphTargetUid: number | null;
  forcedGroundExposureTimer?: number; // bonus exposed window after Mosskeeper grounding
}

export interface LaneRelic {
  lane: number;
  x: number;
  y: number;
  state: 'ready' | 'sweeping' | 'spent';
  speed: number;
  pulse: number;
}

export interface ProjectileEntity {
  uid: number;
  kind: 'thorn' | 'ember' | 'spore' | 'bolt' | 'solar';
  lane: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  armorPierce: number;
  splashRadius: number;
  sourceUid?: number;
  targetUid?: number;
  age: number;
  maxAge: number;
  trail: Array<{ x: number; y: number }>;
}

export interface LaneThreat {
  lane: number;
  enemyId: EnemyId;
  remaining: number;
}

export interface WaveBanner {
  title: string;
  subtitle: string;
  life: number;
  maxLife: number;
  isFinal: boolean;
}

export interface ActiveStageEvent {
  kind: 'sunbeam' | 'mist_veil' | 'volcanic_tremor' | 'lunar_veil' | 'tidal_surge' | 'phoenix_bloom';
  lane: number;
  remaining: number;
  duration: number;
}

export interface StageRecord {
  cleared: boolean;
  bestHearts: number;
  bestTime: number;
  bestEndlessWave?: number;
}

export interface DewDropEntity {
  uid: number;
  x: number;
  y: number;
  startY: number;
  targetY: number;
  value: number;
  age: number;
  maxAge: number;
  collecting: boolean;
  collectProgress: number;
  collectStartX: number;
  collectStartY: number;
}

export interface MyceliumBed {
  uid: number;
  lane: number;
  x: number;
  y: number;
  radius: number;
  remaining: number;
  maxDuration: number;
}

export interface ParticleEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'dot' | 'ring' | 'leaf' | 'spark';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

export interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  alpha: number;
}

export interface AudioSettings {
  soundEnabled: boolean;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  masterVolume: number; // 0..1
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  reducedMotion: boolean;
  screenShake: boolean;
}

export interface SaveDataV2 {
  version: 2;
  records: Record<string, StageRecord>;
  achievements: AchievementId[];
  mastery: Record<DefenderId, number>; // cumulative actions/kills
  settings: AudioSettings;
  challenges: ChallengeModifiers;
  tutorialCompleted: boolean;
  bestEndlessWave: number;
  difficulty?: DifficultyTierId;
  totalSigils?: number;
  completedObjectives?: Record<string, string[]>;
  gardenCollection?: string[];
}

export interface BossHudState {
  id: EnemyId;
  name: LocalizedText;
  hp: number;
  maxHp: number;
  phase: 1 | 2 | 3;
  phaseLabel?: LocalizedText;
  weaknessHint?: LocalizedText;
  armorPct: number;
  roaring: boolean;
}

export type TutorialStep =
  | 'plant'
  | 'dew'
  | 'upgrade'
  | 'wave_prep'
  | 'done';

export interface GameSnapshot {
  phase: GamePhase;
  mode: GameMode;
  stageIndex: number;
  stageName: LocalizedText;
  stageSubtitle: LocalizedText;
  dewlight: number;
  hearts: number;
  maxHearts: number;
  waveIndex: number; // 0-based
  totalWaves: number;
  waveProgress: number; // 0..1
  prepRemaining: number; // seconds
  inPrep: boolean;
  selectedDefender: DefenderId | null;
  shovelMode: boolean;
  cooldowns: Record<DefenderId, number>;
  speedMultiplier: 1 | 2;
  simTime: number;
  enemiesRemaining: number;
  defendersCount: number;
  enemiesDefeated: number;
  dewCollected: number;
  steamCombos: number;
  groundedScouts: number;
  interrupts: number;
  canSendWaveEarly: boolean;
  hintKey: 'open' | 'dew' | 'mirewing' | 'hushcap' | 'shovel';
  tutorialStep: TutorialStep;
  boss: BossHudState | null;
  stageEvent: ActiveStageEvent | null;
  selectedPlant: {
    uid: number;
    id: DefenderId;
    level: number;
    branch?: UpgradeBranchId;
    upgradeCost: number;
    sellValue: number;
    screenX: number;
    screenY: number;
    canUpgrade: boolean;
    kills: number;
    damageDealt: number;
  } | null;
  activeChallenges: ChallengeModifiers;
  recentAchievement: AchievementId | null;
  difficulty: DifficultyTierId;
  biomeStatus: {
    stageId: string;
    phase: 'idle' | 'warning' | 'active';
    activeLanes: number[];
    remaining: number;
  };
  objectives: StageObjectiveProgress[];
  directorTag: string;
  totalSynergies: number;
  recentSynergy: SynergyId | null;
  runSummary: RunSummaryReport | null;
  combatMoment?: {
    id: string;
    title: LocalizedText;
    detail: LocalizedText;
    color: string;
  } | null;
  livingWorld?: {
    activeCount: number;
    eagleSpawned: boolean;
    eagleClaimed: boolean;
    claimedCount: number;
    dewEarned: number;
    hoveringInteractive: boolean;
  };
}
