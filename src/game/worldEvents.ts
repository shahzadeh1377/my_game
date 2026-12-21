import type { LocalizedText, StageAmbientType } from './types';

export type WorldEventCategory = 'ambient' | 'interactive' | 'cinematic' | 'gameplay';

export type WorldEventId =
  | 'eagle_courier'
  | 'magical_butterflies'
  | 'golden_butterfly'
  | 'forest_spirit'
  | 'treasure_snail'
  | 'firefly_swarm'
  | 'bloom_burst'
  | 'save_little_sprout'
  | 'mysterious_gift'
  | 'magical_wind'
  | 'sun_mote_chorus'
  | 'cloudfin_spirit'
  | 'moss_lantern_fox'
  | 'cinder_phoenix'
  | 'mist_prism'
  | 'watcher_owl';

export type EagleFlightState = 'approaching' | 'dropping' | 'exiting';
export type CrateState =
  | 'carried'
  | 'falling'
  | 'parachute'
  | 'landed'
  | 'opening'
  | 'opened'
  | 'expired';

export type CombatMomentId =
  | 'multi_kill'
  | 'armor_shatter'
  | 'flawless_wave'
  | 'clutch_save'
  | 'synergy_streak'
  | 'swift_boss_slay';

export interface WorldEventReward {
  dewlight: number;
  collectionId?: string;
  hasteSeconds?: number;
  dropCount?: number;
}

export interface WorldEventDef {
  id: WorldEventId;
  debugId: string;
  type: WorldEventCategory;
  title: LocalizedText;
  allowedBiomes: string[]; // stage IDs or ['*']
  ambientBias?: StageAmbientType[];
  probability: number; // chance per eligible check (0..1)
  minDelay: number; // earliest simTime (seconds)
  maxDelay: number; // soft latest start hint (seconds)
  cooldown: number; // per-event cooldown after completion (seconds)
  duration: number; // typical lifetime (seconds)
  priority: 1 | 2 | 3 | 4 | 5; // 1 highest (gameplay alerts), 5 lowest (ambient)
  maxPerRun: number;
  interactive: boolean;
  requiresCalm: boolean; // postponed during boss/low-heart crisis
  reward: WorldEventReward;
  audioProfile: 'eagle' | 'chime' | 'wind' | 'owl' | 'crate' | 'phoenix' | 'none';
  perfBudget: number; // abstract particle/render cost units
  hitboxRadius: number;
}

export const WORLD_EVENT_REGISTRY: Record<WorldEventId, WorldEventDef> = {
  eagle_courier: {
    id: 'eagle_courier',
    debugId: 'EVT_EAGLE_COURIER',
    type: 'interactive',
    title: { fa: 'عقاب حامل هدیه', en: 'Eagle Courier' },
    allowedBiomes: ['courtyard', 'glasswater', 'emberroot', 'moonveil', 'sunken', 'ashen'],
    probability: 0.52,
    minDelay: 24,
    maxDelay: 120,
    cooldown: 999,
    duration: 28,
    priority: 3,
    maxPerRun: 1,
    interactive: true,
    requiresCalm: true,
    reward: { dewlight: 100, collectionId: 'eagle_emblem', dropCount: 10 },
    audioProfile: 'eagle',
    perfBudget: 6,
    hitboxRadius: 46,
  },
  magical_butterflies: {
    id: 'magical_butterflies',
    debugId: 'EVT_BUTTERFLIES',
    type: 'ambient',
    title: { fa: 'پروانه‌های جادویی', en: 'Magical Butterflies' },
    allowedBiomes: ['courtyard', 'glasswater', 'moonveil', 'sunken', 'ashen'],
    probability: 0.65,
    minDelay: 6,
    maxDelay: 180,
    cooldown: 22,
    duration: 14,
    priority: 5,
    maxPerRun: 4,
    interactive: false,
    requiresCalm: false,
    reward: { dewlight: 0 },
    audioProfile: 'none',
    perfBudget: 3,
    hitboxRadius: 0,
  },
  golden_butterfly: {
    id: 'golden_butterfly',
    debugId: 'EVT_GOLDEN_BUTTERFLY',
    type: 'interactive',
    title: { fa: 'پروانه‌ی طلایی', en: 'Golden Butterfly' },
    allowedBiomes: ['courtyard', 'glasswater', 'moonveil', 'ashen'],
    probability: 0.34,
    minDelay: 18,
    maxDelay: 150,
    cooldown: 48,
    duration: 15,
    priority: 3,
    maxPerRun: 2,
    interactive: true,
    requiresCalm: false,
    reward: { dewlight: 30, collectionId: 'gold_wing', dropCount: 5 },
    audioProfile: 'chime',
    perfBudget: 3,
    hitboxRadius: 36,
  },
  forest_spirit: {
    id: 'forest_spirit',
    debugId: 'EVT_FOREST_SPIRIT',
    type: 'interactive',
    title: { fa: 'روح جنگل', en: 'Forest Spirit' },
    allowedBiomes: ['moonveil', 'courtyard', 'sunken'],
    ambientBias: ['lunar', 'pollen'],
    probability: 0.42,
    minDelay: 16,
    maxDelay: 160,
    cooldown: 46,
    duration: 16,
    priority: 3,
    maxPerRun: 2,
    interactive: true,
    requiresCalm: true,
    reward: { dewlight: 25, collectionId: 'forest_sprite', dropCount: 4 },
    audioProfile: 'chime',
    perfBudget: 4,
    hitboxRadius: 38,
  },
  treasure_snail: {
    id: 'treasure_snail',
    debugId: 'EVT_TREASURE_SNAIL',
    type: 'interactive',
    title: { fa: 'حلزون گنجینه', en: 'Treasure Snail' },
    allowedBiomes: ['courtyard', 'sunken', 'moonveil', 'glasswater'],
    probability: 0.38,
    minDelay: 20,
    maxDelay: 170,
    cooldown: 55,
    duration: 24,
    priority: 3,
    maxPerRun: 1,
    interactive: true,
    requiresCalm: true,
    reward: { dewlight: 45, collectionId: 'snail_shell', dropCount: 6 },
    audioProfile: 'crate',
    perfBudget: 4,
    hitboxRadius: 42,
  },
  firefly_swarm: {
    id: 'firefly_swarm',
    debugId: 'EVT_FIREFLY_SWARM',
    type: 'ambient',
    title: { fa: 'کرم‌های شب‌تاب', en: 'Firefly Swarm' },
    allowedBiomes: ['moonveil', 'courtyard', 'sunken', 'ashen'],
    ambientBias: ['lunar'],
    probability: 0.72,
    minDelay: 5,
    maxDelay: 180,
    cooldown: 24,
    duration: 15,
    priority: 5,
    maxPerRun: 4,
    interactive: false,
    requiresCalm: false,
    reward: { dewlight: 0 },
    audioProfile: 'none',
    perfBudget: 3,
    hitboxRadius: 0,
  },
  bloom_burst: {
    id: 'bloom_burst',
    debugId: 'EVT_BLOOM_BURST',
    type: 'interactive',
    title: { fa: 'شکوفایی گل جادویی', en: 'Bloom Burst' },
    allowedBiomes: ['courtyard', 'glasswater', 'emberroot', 'moonveil', 'sunken', 'ashen'],
    probability: 0.44,
    minDelay: 14,
    maxDelay: 160,
    cooldown: 40,
    duration: 13,
    priority: 3,
    maxPerRun: 2,
    interactive: true,
    requiresCalm: false,
    reward: { dewlight: 35, collectionId: 'solar_petal', dropCount: 5 },
    audioProfile: 'chime',
    perfBudget: 5,
    hitboxRadius: 42,
  },
  save_little_sprout: {
    id: 'save_little_sprout',
    debugId: 'EVT_SAVE_SPROUT',
    type: 'interactive',
    title: { fa: 'نجات جوانه‌ی کوچک', en: 'Save the Little Sprout' },
    allowedBiomes: ['courtyard', 'moonveil', 'ashen', 'sunken'],
    probability: 0.45,
    minDelay: 15,
    maxDelay: 140,
    cooldown: 90,
    duration: 18,
    priority: 3,
    maxPerRun: 1,
    interactive: true,
    requiresCalm: true,
    reward: { dewlight: 30, collectionId: 'rescued_sprout', dropCount: 5 },
    audioProfile: 'chime',
    perfBudget: 4,
    hitboxRadius: 42,
  },
  mysterious_gift: {
    id: 'mysterious_gift',
    debugId: 'EVT_MYSTERIOUS_GIFT',
    type: 'interactive',
    title: { fa: 'صندوقچه‌ی مرموز', en: 'Mysterious Gift' },
    allowedBiomes: ['courtyard', 'glasswater', 'emberroot', 'moonveil', 'sunken', 'ashen'],
    probability: 0.35,
    minDelay: 22,
    maxDelay: 160,
    cooldown: 75,
    duration: 18,
    priority: 3,
    maxPerRun: 1,
    interactive: true,
    requiresCalm: true,
    reward: { dewlight: 50, collectionId: 'biome_relic', dropCount: 7 },
    audioProfile: 'crate',
    perfBudget: 4,
    hitboxRadius: 44,
  },
  magical_wind: {
    id: 'magical_wind',
    debugId: 'EVT_MAGICAL_WIND',
    type: 'ambient',
    title: { fa: 'وزش باد جادویی', en: 'Magical Wind' },
    allowedBiomes: ['courtyard', 'glasswater', 'emberroot', 'moonveil', 'sunken', 'ashen'],
    probability: 0.58,
    minDelay: 10,
    maxDelay: 180,
    cooldown: 26,
    duration: 7.5,
    priority: 5,
    maxPerRun: 4,
    interactive: false,
    requiresCalm: false,
    reward: { dewlight: 0 },
    audioProfile: 'wind',
    perfBudget: 4,
    hitboxRadius: 0,
  },
  // === 6 ORIGINAL CREATIVE EVENTS ===
  sun_mote_chorus: {
    id: 'sun_mote_chorus',
    debugId: 'EVT_ORIG_SUN_CHORUS',
    type: 'interactive',
    title: { fa: 'هم‌سرایی ذرات خورشید', en: 'Sun-Mote Chorus' },
    allowedBiomes: ['courtyard', 'ashen'],
    probability: 0.42,
    minDelay: 16,
    maxDelay: 140,
    cooldown: 50,
    duration: 12,
    priority: 3,
    maxPerRun: 1,
    interactive: true,
    requiresCalm: false,
    reward: { dewlight: 25, collectionId: 'sun_chime', dropCount: 4 },
    audioProfile: 'chime',
    perfBudget: 4,
    hitboxRadius: 38,
  },
  cloudfin_spirit: {
    id: 'cloudfin_spirit',
    debugId: 'EVT_ORIG_CLOUDFIN',
    type: 'interactive',
    title: { fa: 'روح ابرماهی', en: 'Cloudfin Spirit' },
    allowedBiomes: ['glasswater', 'sunken'],
    ambientBias: ['mist', 'aqua'],
    probability: 0.48,
    minDelay: 12,
    maxDelay: 150,
    cooldown: 42,
    duration: 14,
    priority: 3,
    maxPerRun: 2,
    interactive: true,
    requiresCalm: false,
    reward: { dewlight: 30, collectionId: 'aqua_scale', dropCount: 5 },
    audioProfile: 'chime',
    perfBudget: 4,
    hitboxRadius: 42,
  },
  moss_lantern_fox: {
    id: 'moss_lantern_fox',
    debugId: 'EVT_ORIG_LANTERN_FOX',
    type: 'interactive',
    title: { fa: 'روباه فانوس‌به', en: 'Moss-Lantern Fox' },
    allowedBiomes: ['moonveil', 'courtyard'],
    ambientBias: ['lunar', 'pollen'],
    probability: 0.4,
    minDelay: 18,
    maxDelay: 150,
    cooldown: 60,
    duration: 16,
    priority: 3,
    maxPerRun: 1,
    interactive: true,
    requiresCalm: true,
    reward: { dewlight: 35, collectionId: 'fox_lantern', dropCount: 5 },
    audioProfile: 'chime',
    perfBudget: 5,
    hitboxRadius: 40,
  },
  cinder_phoenix: {
    id: 'cinder_phoenix',
    debugId: 'EVT_ORIG_PHOENIX',
    type: 'gameplay',
    title: { fa: 'طایر خاکستر', en: 'Cinder-Phoenix' },
    allowedBiomes: ['emberroot', 'ashen'],
    ambientBias: ['ember', 'ash'],
    probability: 0.45,
    minDelay: 22,
    maxDelay: 160,
    cooldown: 65,
    duration: 9.5,
    priority: 4,
    maxPerRun: 1,
    interactive: false,
    requiresCalm: false,
    reward: { dewlight: 0, hasteSeconds: 4.5, collectionId: 'phoenix_feather' },
    audioProfile: 'phoenix',
    perfBudget: 5,
    hitboxRadius: 0,
  },
  mist_prism: {
    id: 'mist_prism',
    debugId: 'EVT_ORIG_MIST_PRISM',
    type: 'interactive',
    title: { fa: 'کمان شبنم', en: 'Mist Prism Bow' },
    allowedBiomes: ['glasswater', 'courtyard', 'sunken'],
    probability: 0.4,
    minDelay: 15,
    maxDelay: 150,
    cooldown: 55,
    duration: 13,
    priority: 3,
    maxPerRun: 1,
    interactive: true,
    requiresCalm: false,
    reward: { dewlight: 40, collectionId: 'prism_shard', dropCount: 6 },
    audioProfile: 'chime',
    perfBudget: 4,
    hitboxRadius: 42,
  },
  watcher_owl: {
    id: 'watcher_owl',
    debugId: 'EVT_ORIG_WATCHER_OWL',
    type: 'ambient',
    title: { fa: 'جغد دیده‌بان', en: 'Watcher Owl' },
    allowedBiomes: ['moonveil', 'sunken', 'courtyard'],
    ambientBias: ['lunar'],
    probability: 0.56,
    minDelay: 8,
    maxDelay: 180,
    cooldown: 36,
    duration: 16,
    priority: 5,
    maxPerRun: 2,
    interactive: false,
    requiresCalm: false,
    reward: { dewlight: 0 },
    audioProfile: 'owl',
    perfBudget: 3,
    hitboxRadius: 0,
  },
};

export const WORLD_EVENT_IDS = Object.keys(WORLD_EVENT_REGISTRY) as WorldEventId[];

export interface ButterflySeed {
  offsetX: number;
  offsetY: number;
  phase: number;
  speed: number;
  wingFreq: number;
  hue: string;
  scale: number;
  isGolden: boolean;
  restTimer: number;
  restTargetX: number;
  restTargetY: number;
}

export interface FireflySeed {
  baseX: number;
  baseY: number;
  orbitR: number;
  phase: number;
  speed: number;
  size: number;
  pulseFreq: number;
}

export interface WorldEventInstance {
  instanceId: string;
  eventId: WorldEventId;
  category: WorldEventCategory;
  priority: 1 | 2 | 3 | 4 | 5;
  age: number;
  maxAge: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  vx: number;
  vy: number;
  hovered: boolean;
  clicked: boolean;
  rewardClaimed: boolean;
  expired: boolean;
  fleeing: boolean;
  progress: number; // 0..1 normalized lifecycle
  phase: number; // general animation phase
  // Eagle Courier specific fields
  eagleState?: EagleFlightState;
  eagleWingPhase?: number;
  eagleBank?: number;
  crateState?: CrateState;
  crateX?: number;
  crateY?: number;
  crateVx?: number;
  crateVy?: number;
  crateAngle?: number;
  crateOpenAnim?: number; // 0..1
  crateLandedTimer?: number;
  crateDropX?: number;
  crateLandY?: number;
  // Wind specific fields
  windDir?: number; // +1 right, -1 left
  windStrength?: number; // 0.6..1.25
  // Interactive growth / animation
  bloomOpen?: number; // 0..1
  sproutGrowth?: number; // 0..1
  // Owl head tracking
  lookAngle?: number;
  // Sub-entities
  butterflies?: ButterflySeed[];
  fireflies?: FireflySeed[];
  seedValue: number;
}

export interface EventScheduleContext {
  biomeId: string;
  ambientType: StageAmbientType;
  simTime: number;
  waveIndex: number;
  enemyCount: number;
  hearts: number;
  maxHearts: number;
  bossActive: boolean;
  paused: boolean;
  speedMultiplier: 1 | 2;
  inPrep: boolean;
  perfThrottle: boolean; // true if particle/frame load high
  rng: () => number;
}

export interface DirectorStats {
  triggeredCount: number;
  claimedCount: number;
  dewEarned: number;
  eagleSpawned: boolean;
  eagleClaimed: boolean;
  triggeredById: Partial<Record<WorldEventId, number>>;
}

export interface CinematicArrival {
  uid: number;
  kind: 'heavy' | 'flying' | 'armored' | 'magical' | 'boss';
  enemyId: string;
  x: number;
  y: number;
  lane: number;
  age: number;
  duration: number;
  color: string;
}

export interface RewardStreamDrop {
  x: number;
  y: number;
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  targetX: number;
  targetY: number;
  progress: number;
  duration: number;
  delay: number;
  value: number;
  color: string;
  arrived: boolean;
}

export interface CombatMomentBanner {
  id: CombatMomentId;
  title: LocalizedText;
  detail: LocalizedText;
  color: string;
  life: number;
  maxLife: number;
}

const LOGICAL_W = 1280;

export class DynamicWorldEventDirector {
  public activeEvents: WorldEventInstance[] = [];
  public cinematicArrivals: CinematicArrival[] = [];
  public rewardDrops: RewardStreamDrop[] = [];
  public windForce = 0; // signed -1.25..+1.25 exposed to environment particles/sway
  public combatMoment: CombatMomentBanner | null = null;

  private runSeq = 0;
  private instanceSeq = 0;
  private checkTimer = 5.5;
  private lastEventTime = -999;
  private cooldowns = new Map<WorldEventId, number>();
  private runCounts = new Map<WorldEventId, number>();
  private claimedIds = new Set<string>();
  private recentKillTimes: number[] = [];
  private recentSynergyTimes: number[] = [];
  private bossSpawnTime = -1;
  private currentWaveLost = 0;
  private stats: DirectorStats = {
    triggeredCount: 0,
    claimedCount: 0,
    dewEarned: 0,
    eagleSpawned: false,
    eagleClaimed: false,
    triggeredById: {},
  };

  private readonly maxConcurrentAmbient = 2;
  private readonly maxConcurrentInteractive = 2;
  private readonly globalGapSeconds = 8.5;

  public reset(runSeedId?: number): void {
    this.runSeq = runSeedId ?? this.runSeq + 1;
    this.instanceSeq = 0;
    this.activeEvents = [];
    this.cinematicArrivals = [];
    this.rewardDrops = [];
    this.windForce = 0;
    this.combatMoment = null;
    this.checkTimer = 5.5;
    this.lastEventTime = -999;
    this.cooldowns.clear();
    this.runCounts.clear();
    this.claimedIds.clear();
    this.recentKillTimes = [];
    this.recentSynergyTimes = [];
    this.bossSpawnTime = -1;
    this.currentWaveLost = 0;
    this.stats = {
      triggeredCount: 0,
      claimedCount: 0,
      dewEarned: 0,
      eagleSpawned: false,
      eagleClaimed: false,
      triggeredById: {},
    };
  }

  public getStats(): DirectorStats {
    return {
      ...this.stats,
      triggeredById: { ...this.stats.triggeredById },
    };
  }

  public getClaimedIds(): string[] {
    return Array.from(this.claimedIds);
  }

  public hasEagleSpawnedThisRun(): boolean {
    return (this.runCounts.get('eagle_courier') ?? 0) >= 1;
  }

  public isEligible(def: WorldEventDef, ctx: EventScheduleContext): boolean {
    if (ctx.paused) return false;
    if (!def.allowedBiomes.includes('*') && !def.allowedBiomes.includes(ctx.biomeId)) {
      return false;
    }
    if (ctx.simTime < def.minDelay) return false;
    const count = this.runCounts.get(def.id) ?? 0;
    if (count >= def.maxPerRun) return false;
    const cdUntil = this.cooldowns.get(def.id) ?? -Infinity;
    if (ctx.simTime < cdUntil) return false;
    if (def.requiresCalm && (ctx.bossActive || ctx.hearts <= 1 || ctx.enemyCount >= 14)) {
      return false;
    }
    if (ctx.perfThrottle && def.type === 'ambient') return false;
    if (this.activeEvents.some((e) => e.eventId === def.id && !e.expired)) return false;

    const ambientCount = this.activeEvents.filter((e) => e.category === 'ambient' && !e.expired).length;
    const interactiveCount = this.activeEvents.filter((e) => e.category === 'interactive' && !e.expired).length;
    if (def.type === 'ambient' && ambientCount >= this.maxConcurrentAmbient) return false;
    if (def.type === 'interactive' && interactiveCount >= this.maxConcurrentInteractive) return false;
    return true;
  }

  public step(
    dt: number,
    ctx: EventScheduleContext,
    callbacks?: {
      onSpawn?: (evt: WorldEventInstance) => void;
      onEagleDrop?: (evt: WorldEventInstance) => void;
      onCrateLand?: (evt: WorldEventInstance) => void;
      onRewardDropArrived?: (value: number) => void;
      onExpire?: (evt: WorldEventInstance) => void;
      onHasteAll?: (seconds: number, label: LocalizedText) => void;
      cursorX?: number;
      cursorY?: number;
    }
  ): void {
    if (ctx.paused) return;

    // Update cinematic arrivals & combat moment banner
    for (let i = this.cinematicArrivals.length - 1; i >= 0; i--) {
      const a = this.cinematicArrivals[i];
      a.age += dt;
      if (a.age >= a.duration) this.cinematicArrivals.splice(i, 1);
    }
    if (this.combatMoment) {
      this.combatMoment.life += dt;
      if (this.combatMoment.life >= this.combatMoment.maxLife) {
        this.combatMoment = null;
      }
    }

    // Update flying reward stream droplets
    for (let i = this.rewardDrops.length - 1; i >= 0; i--) {
      const d = this.rewardDrops[i];
      if (d.delay > 0) {
        d.delay -= dt;
        continue;
      }
      d.progress += dt / Math.max(0.1, d.duration);
      const t = Math.min(1, d.progress);
      const ease = 1 - Math.pow(1 - t, 2.2);
      const u = 1 - ease;
      d.x = u * u * d.startX + 2 * u * ease * d.ctrlX + ease * ease * d.targetX;
      d.y = u * u * d.startY + 2 * u * ease * d.ctrlY + ease * ease * d.targetY;
      if (t >= 1) {
        d.arrived = true;
        callbacks?.onRewardDropArrived?.(d.value);
        this.rewardDrops.splice(i, 1);
      }
    }

    // Smooth wind decay unless a magical_wind event drives it
    let windTarget = 0;

    // Advance active world events
    for (let i = this.activeEvents.length - 1; i >= 0; i--) {
      const evt = this.activeEvents[i];
      evt.age += dt;
      evt.progress = Math.min(1, evt.age / Math.max(0.1, evt.maxAge));
      evt.phase += dt;

      if (evt.eventId === 'eagle_courier') {
        this.updateEagleCourier(evt, dt, ctx.bossActive, callbacks);
      } else if (evt.eventId === 'magical_wind') {
        const envelope = Math.sin(Math.min(1, evt.age / evt.maxAge) * Math.PI);
        windTarget = (evt.windDir ?? 1) * (evt.windStrength ?? 1) * envelope;
      } else if (evt.eventId === 'treasure_snail') {
        this.updateSnail(evt, dt);
      } else if (evt.eventId === 'forest_spirit') {
        this.updateForestSpirit(evt, dt);
      } else if (evt.eventId === 'moss_lantern_fox') {
        this.updateFox(evt, dt);
      } else if (evt.eventId === 'cloudfin_spirit') {
        this.updateCloudfin(evt, dt);
      } else if (evt.eventId === 'cinder_phoenix') {
        this.updatePhoenix(evt, dt);
      } else if (evt.eventId === 'watcher_owl') {
        this.updateOwl(evt, dt, ctx.bossActive, callbacks?.cursorX, callbacks?.cursorY);
      } else if (evt.eventId === 'bloom_burst') {
        const openEase = evt.age < 2.2 ? evt.age / 2.2 : evt.age > evt.maxAge - 2.2 ? (evt.maxAge - evt.age) / 2.2 : 1;
        evt.bloomOpen = Math.max(0, Math.min(1, openEase));
      } else if (evt.eventId === 'save_little_sprout') {
        if (evt.clicked) {
          evt.sproutGrowth = Math.min(1, (evt.sproutGrowth ?? 0) + dt * 1.45);
        }
      } else if (evt.eventId === 'golden_butterfly' || evt.eventId === 'magical_butterflies') {
        this.updateButterflies(evt, dt);
      } else if (evt.eventId === 'sun_mote_chorus' || evt.eventId === 'mist_prism') {
        evt.y = evt.startY + Math.sin(evt.phase * 1.8) * 10;
      }

      if (evt.clicked && evt.eventId !== 'eagle_courier' && evt.eventId !== 'save_little_sprout' && evt.age > 0.05) {
        evt.maxAge = Math.min(evt.maxAge, evt.age + 0.9);
      }
      if (evt.clicked && evt.eventId === 'save_little_sprout') {
        evt.maxAge = Math.min(evt.maxAge, evt.age + 1.8);
      }

      if (evt.age >= evt.maxAge) {
        evt.expired = true;
        if (evt.eventId === 'eagle_courier' && evt.crateState !== 'opened') {
          evt.crateState = 'expired';
        }
        callbacks?.onExpire?.(evt);
        this.activeEvents.splice(i, 1);
      }
    }

    this.windForce += (windTarget - this.windForce) * Math.min(1, dt * 3.2);

    // Intelligent scheduling check
    this.checkTimer -= dt;
    if (this.checkTimer <= 0) {
      this.checkTimer = 5.5 + ctx.rng() * 5.0; // variable natural cadence
      if (ctx.simTime - this.lastEventTime < this.globalGapSeconds) return;

      // Intentional "do nothing" chance keeps rare events genuinely special!
      const calmSkip = ctx.bossActive ? 0.62 : 0.28;
      if (ctx.rng() < calmSkip) return;

      const eligible = WORLD_EVENT_IDS.map((id) => WORLD_EVENT_REGISTRY[id]).filter((def) =>
        this.isEligible(def, ctx)
      );
      if (eligible.length === 0) return;

      // Weight eligible candidates with biome bias and priority discipline
      const weighted: Array<{ def: WorldEventDef; weight: number }> = [];
      for (const def of eligible) {
        let w = def.probability;
        if (def.ambientBias?.includes(ctx.ambientType)) w *= 1.6;
        if (def.id === 'eagle_courier' && !this.stats.eagleSpawned && ctx.simTime >= 28 && ctx.waveIndex >= 0) {
          w *= 1.35;
        }
        if (ctx.bossActive && def.type !== 'ambient') continue;
        weighted.push({ def, weight: w });
      }
      if (weighted.length === 0) return;

      // Sort priority ascending (lower number = higher priority) and sample top pool
      weighted.sort((a, b) => a.def.priority - b.def.priority || b.weight - a.weight);
      const totalW = weighted.reduce((acc, item) => acc + item.weight, 0);
      let roll = ctx.rng() * totalW;
      let picked = weighted[0].def;
      for (const item of weighted) {
        roll -= item.weight;
        if (roll <= 0) {
          picked = item.def;
          break;
        }
      }

      // Final probability gate so rare events can genuinely never spawn in a given run
      if (ctx.rng() <= picked.probability) {
        const spawned = this.spawnEvent(picked.id, ctx.simTime, ctx.rng, ctx.ambientType);
        callbacks?.onSpawn?.(spawned);
        if (picked.id === 'cinder_phoenix' && picked.reward.hasteSeconds) {
          callbacks?.onHasteAll?.(picked.reward.hasteSeconds, picked.title);
        }
      }
    }
  }

  public forceSpawnEvent(
    id: WorldEventId,
    simTime: number,
    rng: () => number,
    ambientType: StageAmbientType = 'pollen'
  ): WorldEventInstance {
    return this.spawnEvent(id, simTime, rng, ambientType);
  }

  private spawnEvent(
    id: WorldEventId,
    simTime: number,
    rng: () => number,
    ambientType: StageAmbientType
  ): WorldEventInstance {
    const def = WORLD_EVENT_REGISTRY[id];
    const instanceId = `${this.runSeq}_${++this.instanceSeq}_${id}`;
    this.runCounts.set(id, (this.runCounts.get(id) ?? 0) + 1);
    this.cooldowns.set(id, simTime + def.cooldown);
    this.lastEventTime = simTime;
    this.stats.triggeredCount += 1;
    this.stats.triggeredById[id] = (this.stats.triggeredById[id] ?? 0) + 1;

    let startX = 200 + rng() * 880;
    let startY = 175 + rng() * 360;
    let targetX = startX;
    let targetY = startY;

    const evt: WorldEventInstance = {
      instanceId,
      eventId: id,
      category: def.type,
      priority: def.priority,
      age: 0,
      maxAge: def.duration,
      x: startX,
      y: startY,
      startX,
      startY,
      targetX,
      targetY,
      vx: 0,
      vy: 0,
      hovered: false,
      clicked: false,
      rewardClaimed: false,
      expired: false,
      fleeing: false,
      progress: 0,
      phase: rng() * Math.PI * 2,
      seedValue: Math.floor(rng() * 10000),
    };

    if (id === 'eagle_courier') {
      this.stats.eagleSpawned = true;
      const fromLeft = rng() < 0.5;
      evt.startX = fromLeft ? -110 : LOGICAL_W + 110;
      evt.startY = 132 + rng() * 44;
      evt.x = evt.startX;
      evt.y = evt.startY;
      evt.targetX = fromLeft ? LOGICAL_W + 140 : -140;
      evt.targetY = 128 + rng() * 48;
      evt.vx = fromLeft ? 148 : -148;
      evt.vy = 0;
      evt.eagleState = 'approaching';
      evt.eagleWingPhase = 0;
      evt.eagleBank = 0;
      evt.crateState = 'carried';
      // Safe drop zone in lower/mid clear field well away from HUD buttons and card tray
      evt.crateDropX = 360 + rng() * 520;
      evt.crateLandY = 505 + rng() * 98;
      evt.crateX = evt.x;
      evt.crateY = evt.y + 38;
      evt.crateVx = 0;
      evt.crateVy = 0;
      evt.crateAngle = 0;
      evt.crateOpenAnim = 0;
      evt.crateLandedTimer = 0;
    } else if (id === 'magical_butterflies' || id === 'golden_butterfly') {
      const fromLeft = rng() < 0.5;
      const count = id === 'golden_butterfly' ? 1 : 3 + Math.floor(rng() * 3);
      evt.startX = fromLeft ? -40 : LOGICAL_W + 40;
      evt.startY = 230 + rng() * 240;
      evt.x = evt.startX;
      evt.y = evt.startY;
      evt.targetX = fromLeft ? LOGICAL_W + 60 : -60;
      evt.targetY = 220 + rng() * 240;
      const colors =
        ambientType === 'lunar'
          ? ['#88f2ff', '#a8b8ff', '#72ffd8']
          : ambientType === 'ember' || ambientType === 'ash'
          ? ['#ffd070', '#ff9f60', '#ffe8a0']
          : ['#ffd866', '#98f5ff', '#f7a8ff'];
      evt.butterflies = Array.from({ length: count }, (_, idx) => ({
        offsetX: (idx - count / 2) * 34 + (rng() - 0.5) * 18,
        offsetY: (rng() - 0.5) * 76,
        phase: rng() * Math.PI * 2,
        speed: 0.85 + rng() * 0.45,
        wingFreq: 8.5 + rng() * 3.5,
        hue: id === 'golden_butterfly' ? '#ffdf5e' : colors[idx % colors.length],
        scale: id === 'golden_butterfly' ? 1.4 : 0.78 + rng() * 0.45,
        isGolden: id === 'golden_butterfly',
        restTimer: 0,
        restTargetX: 340 + rng() * 620,
        restTargetY: 250 + rng() * 290,
      }));
    } else if (id === 'firefly_swarm') {
      const cx = 300 + rng() * 680;
      const cy = 220 + rng() * 270;
      evt.x = cx;
      evt.y = cy;
      evt.fireflies = Array.from({ length: 18 }, () => ({
        baseX: cx + (rng() - 0.5) * 440,
        baseY: cy + (rng() - 0.5) * 240,
        orbitR: 18 + rng() * 44,
        phase: rng() * Math.PI * 2,
        speed: 0.8 + rng() * 1.1,
        size: 2.0 + rng() * 2.8,
        pulseFreq: 1.6 + rng() * 2.4,
      }));
    } else if (id === 'treasure_snail') {
      const fromLeft = rng() < 0.5;
      evt.startX = fromLeft ? 160 : LOGICAL_W - 140;
      evt.startY = 638;
      evt.x = evt.startX;
      evt.y = evt.startY;
      evt.targetX = fromLeft ? LOGICAL_W - 180 : 190;
      evt.targetY = 638;
      evt.vx = fromLeft ? 34 : -34;
    } else if (id === 'forest_spirit') {
      evt.startX = rng() < 0.5 ? 115 : LOGICAL_W - 115;
      evt.startY = 230 + rng() * 180;
      evt.x = evt.startX;
      evt.y = evt.startY;
      evt.targetX = 410 + rng() * 460;
      evt.targetY = 250 + rng() * 210;
    } else if (id === 'bloom_burst') {
      evt.x = 320 + rng() * 640;
      evt.y = 612;
      evt.bloomOpen = 0;
    } else if (id === 'save_little_sprout') {
      evt.x = rng() < 0.5 ? 205 + rng() * 90 : 980 + rng() * 90;
      evt.y = 618;
      evt.sproutGrowth = 0;
    } else if (id === 'mysterious_gift') {
      evt.x = rng() < 0.5 ? 245 + rng() * 110 : 910 + rng() * 120;
      evt.y = 615;
      evt.crateOpenAnim = 0;
    } else if (id === 'magical_wind') {
      evt.windDir = rng() < 0.5 ? 1 : -1;
      evt.windStrength = 0.72 + rng() * 0.48;
      evt.x = LOGICAL_W / 2;
      evt.y = 360;
    } else if (id === 'sun_mote_chorus') {
      evt.startX = 420 + rng() * 440;
      evt.startY = 300 + rng() * 160;
      evt.x = evt.startX;
      evt.y = evt.startY;
    } else if (id === 'cloudfin_spirit') {
      const fromLeft = rng() < 0.5;
      evt.startX = fromLeft ? -90 : LOGICAL_W + 90;
      evt.startY = 210 + rng() * 120;
      evt.x = evt.startX;
      evt.y = evt.startY;
      evt.targetX = fromLeft ? LOGICAL_W + 100 : -100;
      evt.targetY = 225 + rng() * 120;
      evt.vx = fromLeft ? 95 : -95;
    } else if (id === 'moss_lantern_fox') {
      const fromLeft = rng() < 0.5;
      evt.startX = fromLeft ? 85 : LOGICAL_W - 85;
      evt.startY = 186;
      evt.x = evt.startX;
      evt.y = evt.startY;
      evt.targetX = fromLeft ? LOGICAL_W - 110 : 110;
      evt.targetY = 186;
      evt.vx = fromLeft ? 62 : -62;
    } else if (id === 'cinder_phoenix') {
      evt.startX = -120;
      evt.startY = 260;
      evt.x = evt.startX;
      evt.y = evt.startY;
      evt.targetX = LOGICAL_W + 150;
      evt.targetY = 140;
      evt.vx = 165;
    } else if (id === 'mist_prism') {
      evt.startX = 440 + rng() * 400;
      evt.startY = 240 + rng() * 90;
      evt.x = evt.startX;
      evt.y = evt.startY;
    } else if (id === 'watcher_owl') {
      evt.startX = -60;
      evt.startY = 120;
      evt.x = evt.startX;
      evt.y = evt.startY;
      evt.targetX = 165;
      evt.targetY = 178;
      evt.lookAngle = 0;
    }

    this.activeEvents.push(evt);
    return evt;
  }

  private updateEagleCourier(
    evt: WorldEventInstance,
    dt: number,
    bossActive: boolean,
    callbacks?: {
      onEagleDrop?: (evt: WorldEventInstance) => void;
      onCrateLand?: (evt: WorldEventInstance) => void;
    }
  ): void {
    const dir = evt.targetX > evt.startX ? 1 : -1;
    const dropX = evt.crateDropX ?? 640;
    const landY = evt.crateLandY ?? 550;

    // Eagle flight kinematics (flap + glide cadence + natural altitude wave + banking)
    const speedFactor = evt.eagleState === 'dropping' ? 0.72 : bossActive ? 1.28 : 1.0;
    evt.eagleWingPhase = (evt.eagleWingPhase ?? 0) + dt * (Math.sin(evt.age * 1.1) > 0.35 ? 2.4 : 7.8);
    if (evt.x > -220 && evt.x < LOGICAL_W + 220) {
      evt.x += evt.vx * speedFactor * dt;
      evt.y =
        evt.startY +
        Math.sin(evt.age * 1.35) * 18 +
        (evt.eagleState === 'dropping' ? 14 : 0);
      evt.eagleBank = Math.sin(evt.age * 1.35 + Math.PI / 2) * 0.14 * dir;
    }

    // Trigger drop smoothly right above target zone
    if (evt.eagleState === 'approaching' || evt.eagleState === 'dropping') {
      const distToDrop = Math.abs(evt.x - dropX);
      if (distToDrop < 85 && evt.crateState === 'carried') {
        evt.eagleState = 'dropping';
      }
      if (evt.crateState === 'carried' && ((dir === 1 && evt.x >= dropX) || (dir === -1 && evt.x <= dropX))) {
        evt.crateState = 'falling';
        evt.crateX = evt.x;
        evt.crateY = evt.y + 40;
        evt.crateVx = evt.vx * 0.32;
        evt.crateVy = 45;
        evt.eagleState = 'exiting';
        callbacks?.onEagleDrop?.(evt);
      }
    }

    // Update crate physics (sway when carried -> free fall -> parachute drift -> settle -> open/expire)
    if (evt.crateState === 'carried') {
      evt.crateX = evt.x - dir * 8 + Math.sin(evt.phase * 3.1) * 6;
      evt.crateY = evt.y + 40 + Math.cos(evt.phase * 2.2) * 2.5;
      evt.crateAngle = Math.sin(evt.phase * 3.1) * 0.16 - dir * 0.08;
    } else if (evt.crateState === 'falling') {
      evt.crateVy = (evt.crateVy ?? 0) + 340 * dt;
      evt.crateX = (evt.crateX ?? evt.x) + (evt.crateVx ?? 0) * dt;
      evt.crateY = (evt.crateY ?? evt.y) + evt.crateVy * dt;
      evt.crateAngle = (evt.crateAngle ?? 0) + dir * dt * 2.6;
      if ((evt.crateY ?? 0) >= evt.startY + 125) {
        evt.crateState = 'parachute';
        evt.crateVy = Math.min(evt.crateVy ?? 80, 90);
      }
    } else if (evt.crateState === 'parachute') {
      const sway = Math.sin(evt.phase * 2.6) * 28;
      evt.crateX = (evt.crateX ?? dropX) + ((evt.crateVx ?? 0) * 0.3 + sway) * dt;
      evt.crateVx = (evt.crateVx ?? 0) * (1 - Math.min(1, dt * 1.8));
      evt.crateVy = 68 + Math.sin(evt.phase * 3.8) * 12;
      evt.crateY = (evt.crateY ?? 300) + evt.crateVy * dt;
      evt.crateAngle = Math.sin(evt.phase * 2.6) * 0.22;
      if ((evt.crateY ?? 0) >= landY) {
        evt.crateY = landY;
        evt.crateState = 'landed';
        evt.crateAngle = 0;
        evt.crateLandedTimer = 0;
        callbacks?.onCrateLand?.(evt);
      }
    } else if (evt.crateState === 'landed') {
      evt.crateLandedTimer = (evt.crateLandedTimer ?? 0) + dt;
      evt.crateAngle = evt.hovered ? Math.sin(evt.phase * 10) * 0.06 : 0;
      if (evt.crateLandedTimer >= 16) {
        evt.crateState = 'expired';
        evt.maxAge = evt.age;
      }
    } else if (evt.crateState === 'opening') {
      evt.crateOpenAnim = Math.min(1, (evt.crateOpenAnim ?? 0) + dt * 2.2);
      if (evt.crateOpenAnim >= 1) {
        evt.crateState = 'opened';
        evt.maxAge = Math.min(evt.maxAge, evt.age + 1.6);
      }
    }
  }

  private updateSnail(evt: WorldEventInstance, dt: number): void {
    if (evt.hovered || evt.clicked) return; // gentle pause with eyestalks peeking
    const stopWave = Math.sin(evt.phase * 0.55) > -0.35 ? 1 : 0.12;
    evt.x += evt.vx * stopWave * dt;
    evt.y = evt.startY + Math.sin(evt.phase * 3.2) * 1.1;
  }

  private updateForestSpirit(evt: WorldEventInstance, dt: number): void {
    const t = Math.min(1, evt.age / Math.max(0.1, evt.maxAge));
    const lerp = 1 - Math.cos(Math.min(1, t * 2.2) * Math.PI * 0.5);
    evt.x = evt.startX + (evt.targetX - evt.startX) * Math.min(1, lerp) + Math.sin(evt.phase * 1.4) * 28;
    evt.y = evt.startY + (evt.targetY - evt.startY) * Math.min(1, lerp) + Math.cos(evt.phase * 2.3) * 18;
    if (t > 0.78) {
      evt.x += (evt.startX < LOGICAL_W / 2 ? -1 : 1) * dt * 110;
    }
  }

  private updateFox(evt: WorldEventInstance, dt: number): void {
    const pauseWindow = evt.progress > 0.34 && evt.progress < 0.54;
    if (!pauseWindow && !evt.clicked) {
      evt.x += evt.vx * dt;
    }
    evt.y = evt.startY + (pauseWindow ? 0 : Math.abs(Math.sin(evt.phase * 9)) * -4);
  }

  private updateCloudfin(evt: WorldEventInstance, dt: number): void {
    evt.x += evt.vx * dt;
    evt.y = evt.startY + Math.sin(evt.phase * 1.9) * 32;
  }

  private updatePhoenix(evt: WorldEventInstance, dt: number): void {
    evt.x += evt.vx * dt;
    evt.y = evt.startY - Math.sin(Math.min(1, evt.progress) * Math.PI) * 110 + Math.sin(evt.phase * 4) * 10;
  }

  private updateOwl(
    evt: WorldEventInstance,
    dt: number,
    bossActive: boolean,
    cursorX?: number,
    cursorY?: number
  ): void {
    if (bossActive && evt.age > 2.2 && evt.age < evt.maxAge - 1.5) {
      evt.fleeing = true;
    }
    if (evt.fleeing) {
      evt.x -= 210 * dt;
      evt.y -= 90 * dt;
      return;
    }
    if (evt.age < 2.2) {
      const k = Math.min(1, evt.age / 2.2);
      const e = 1 - Math.pow(1 - k, 2.5);
      evt.x = evt.startX + (evt.targetX - evt.startX) * e;
      evt.y = evt.startY + (evt.targetY - evt.startY) * e - Math.sin(k * Math.PI) * 32;
    } else if (evt.age > evt.maxAge - 2.4) {
      const k = (evt.age - (evt.maxAge - 2.4)) / 2.4;
      evt.x = evt.targetX + k * 240;
      evt.y = evt.targetY - k * 150;
    } else {
      evt.x = evt.targetX;
      evt.y = evt.targetY;
      if (cursorX !== undefined && cursorY !== undefined) {
        const dx = cursorX - evt.x;
        evt.lookAngle = Math.max(-0.55, Math.min(0.55, dx / 480));
      } else {
        evt.lookAngle = Math.sin(evt.phase * 1.1) * 0.42;
      }
    }
  }

  private updateButterflies(evt: WorldEventInstance, dt: number): void {
    const t = evt.progress;
    evt.x = evt.startX + (evt.targetX - evt.startX) * t;
    evt.y = evt.startY + Math.sin(evt.phase * 1.35) * 60;
    if (evt.butterflies) {
      for (const b of evt.butterflies) {
        b.phase += dt * b.speed;
      }
    }
  }

  public getHitPosition(evt: WorldEventInstance): { x: number; y: number } {
    if (evt.eventId === 'eagle_courier') {
      return { x: evt.crateX ?? evt.x, y: evt.crateY ?? evt.y };
    }
    return { x: evt.x, y: evt.y };
  }

  public canInteract(evt: WorldEventInstance): boolean {
    if (evt.expired || evt.rewardClaimed || evt.clicked) return false;
    const def = WORLD_EVENT_REGISTRY[evt.eventId];
    if (!def.interactive) return false;
    if (evt.eventId === 'eagle_courier') {
      return evt.crateState === 'landed' || evt.crateState === 'parachute';
    }
    return true;
  }

  public updateHover(x: number, y: number): boolean {
    let anyHovered = false;
    for (const evt of this.activeEvents) {
      if (!this.canInteract(evt)) {
        evt.hovered = false;
        continue;
      }
      const pos = this.getHitPosition(evt);
      const r = WORLD_EVENT_REGISTRY[evt.eventId].hitboxRadius;
      const isHit = Math.hypot(x - pos.x, y - pos.y) <= r;
      evt.hovered = isHit;
      if (isHit) anyHovered = true;
    }
    return anyHovered;
  }

  public tryInteract(
    x: number,
    y: number,
    hudTargetX = 240,
    hudTargetY = 26
  ): { event: WorldEventInstance; def: WorldEventDef; dewlight: number } | null {
    for (let i = this.activeEvents.length - 1; i >= 0; i--) {
      const evt = this.activeEvents[i];
      if (!this.canInteract(evt)) continue;
      const def = WORLD_EVENT_REGISTRY[evt.eventId];
      const pos = this.getHitPosition(evt);
      if (Math.hypot(x - pos.x, y - pos.y) <= def.hitboxRadius) {
        return this.claimEventReward(evt, hudTargetX, hudTargetY);
      }
    }
    return null;
  }

  /**
   * Strictly idempotent reward claiming keyed by unique instanceId.
   * Safe against double-click, last-frame race, pause overlap, or state manipulation.
   */
  public claimEventReward(
    evt: WorldEventInstance,
    hudTargetX = 240,
    hudTargetY = 26
  ): { event: WorldEventInstance; def: WorldEventDef; dewlight: number } | null {
    if (evt.rewardClaimed || this.claimedIds.has(evt.instanceId)) return null;
    const def = WORLD_EVENT_REGISTRY[evt.eventId];
    if (!def.interactive) return null;

    evt.clicked = true;
    evt.rewardClaimed = true;
    evt.hovered = false;
    this.claimedIds.add(evt.instanceId);

    if (evt.eventId === 'eagle_courier') {
      evt.crateState = 'opening';
      evt.crateOpenAnim = 0;
      this.stats.eagleClaimed = true;
    }

    const totalDew = def.reward.dewlight;
    const drops = Math.max(1, def.reward.dropCount ?? 4);
    const baseVal = Math.floor(totalDew / drops);
    let rem = totalDew - baseVal * drops;
    const pos = this.getHitPosition(evt);
    for (let i = 0; i < drops && this.rewardDrops.length < 48; i++) {
      const val = baseVal + (rem > 0 ? 1 : 0);
      if (rem > 0) rem -= 1;
      const spreadX = (i - (drops - 1) / 2) * 24;
      this.rewardDrops.push({
        x: pos.x,
        y: pos.y,
        startX: pos.x,
        startY: pos.y - 10,
        ctrlX: pos.x + spreadX * 2.1,
        ctrlY: Math.min(pos.y, hudTargetY) - 45 - (i % 3) * 22,
        targetX: hudTargetX,
        targetY: hudTargetY,
        progress: 0,
        duration: 0.72 + (i % 3) * 0.08,
        delay: i * 0.055,
        value: val,
        color: evt.eventId === 'eagle_courier' ? '#ffe066' : '#6ff2ff',
        arrived: false,
      });
    }

    this.stats.claimedCount += 1;
    this.stats.dewEarned += totalDew;
    return { event: evt, def, dewlight: totalDew };
  }

  public recordCinematicArrival(
    enemyId: string,
    x: number,
    y: number,
    lane: number,
    isBoss: boolean,
    isFlying: boolean,
    armor: number
  ): CinematicArrival {
    const kind: CinematicArrival['kind'] = isBoss
      ? 'boss'
      : isFlying
      ? 'flying'
      : enemyId === 'hushcap' || enemyId === 'sporehex' || enemyId === 'galewisp'
      ? 'magical'
      : enemyId === 'sootwarden' || enemyId === 'shardback' || enemyId === 'shellmite' || armor >= 0.3
      ? 'armored'
      : 'heavy';
    const color =
      enemyId === 'vesperion'
        ? '#7cf5ff'
        : enemyId === 'pyrecolossus'
        ? '#ffd066'
        : enemyId === 'rootmaw'
        ? '#ff9a44'
        : kind === 'magical'
        ? '#b48bff'
        : kind === 'armored'
        ? '#cbd7de'
        : kind === 'flying'
        ? '#8ff0ff'
        : '#d4b483';
    const arrival: CinematicArrival = {
      uid: ++this.instanceSeq,
      kind,
      enemyId,
      x,
      y,
      lane,
      age: 0,
      duration: isBoss ? 2.1 : 1.05,
      color,
    };
    if (this.cinematicArrivals.length >= 10) this.cinematicArrivals.shift();
    this.cinematicArrivals.push(arrival);

    if (isBoss) {
      this.bossSpawnTime = -1; // engine sets exact simTime via markBossSpawn
      for (const evt of this.activeEvents) {
        if (evt.eventId === 'watcher_owl' || evt.eventId === 'magical_butterflies') {
          evt.fleeing = true;
        }
      }
    }
    return arrival;
  }

  public markBossSpawn(simTime: number): void {
    this.bossSpawnTime = simTime;
  }

  public notifyDefenderLost(): void {
    this.currentWaveLost += 1;
  }

  public recordEnemyKill(simTime: number, nearBreach: boolean): CombatMomentId | null {
    this.recentKillTimes.push(simTime);
    while (this.recentKillTimes.length > 0 && simTime - this.recentKillTimes[0] > 1.25) {
      this.recentKillTimes.shift();
    }
    if (this.recentKillTimes.length >= 3) {
      this.recentKillTimes = [];
      return this.triggerMoment('multi_kill', {
        fa: 'نابودی زنجیره‌ای!',
        en: 'MULTI-KILL!',
      }, {
        fa: '۳+ دشمن در یک لحظه دفع شدند',
        en: '3+ enemies cleared in a flash',
      }, '#ffd166');
    }
    if (nearBreach) {
      return this.triggerMoment('clutch_save', {
        fa: 'نجات لحظه‌ی آخر!',
        en: 'CLUTCH SAVE!',
      }, {
        fa: 'نفوذ دشمن در آستانه‌ی قلب مهار شد',
        en: 'Threat stopped right at the Heart',
      }, '#7cf5ff');
    }
    return null;
  }

  public recordArmorShatter(): CombatMomentId | null {
    return this.triggerMoment('armor_shatter', {
      fa: 'شکستن سپر!',
      en: 'SHIELD SHATTERED!',
    }, {
      fa: 'زره دشمن سنگین درهم شکست',
      en: 'Heavy enemy barrier cracked open',
    }, '#ffab66');
  }

  public recordSynergy(simTime: number): CombatMomentId | null {
    this.recentSynergyTimes.push(simTime);
    while (this.recentSynergyTimes.length > 0 && simTime - this.recentSynergyTimes[0] > 6.5) {
      this.recentSynergyTimes.shift();
    }
    if (this.recentSynergyTimes.length >= 3) {
      this.recentSynergyTimes = [];
      return this.triggerMoment('synergy_streak', {
        fa: 'هم‌افزایی پی‌درپی!',
        en: 'SYNERGY STREAK!',
      }, {
        fa: 'ترکیب گیاهان در اوج هماهنگی است',
        en: 'Botanical combos firing in harmony',
      }, '#c792ff');
    }
    return null;
  }

  public recordWaveCleared(): CombatMomentId | null {
    const lossless = this.currentWaveLost === 0;
    this.currentWaveLost = 0;
    if (lossless) {
      return this.triggerMoment('flawless_wave', {
        fa: 'موج بی‌نقص!',
        en: 'FLAWLESS WAVE!',
      }, {
        fa: 'تمام مدافعان سلامت ماندند',
        en: 'Zero defenders lost this wave',
      }, '#83f5b0');
    }
    return null;
  }

  public recordBossKilled(simTime: number): CombatMomentId | null {
    if (this.bossSpawnTime >= 0 && simTime - this.bossSpawnTime <= 48) {
      this.bossSpawnTime = -1;
      return this.triggerMoment('swift_boss_slay', {
        fa: 'شکار سریع باس!',
        en: 'SWIFT BOSS SLAY!',
      }, {
        fa: 'باس در کم‌تر از ۴۸ ثانیه مغلوب شد',
        en: 'Boss defeated in under 48 seconds',
      }, '#ffe066');
    }
    this.bossSpawnTime = -1;
    return null;
  }

  private triggerMoment(
    id: CombatMomentId,
    title: LocalizedText,
    detail: LocalizedText,
    color: string
  ): CombatMomentId {
    this.combatMoment = { id, title, detail, color, life: 0, maxLife: 2.6 };
    return id;
  }
}
