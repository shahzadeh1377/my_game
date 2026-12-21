import { SoundEngine } from './audio';
import {
  COLS,
  DEFENDER_ORDER,
  DEFENDERS,
  ENEMIES,
  ENEMY_BREACH_X,
  ENEMY_ENTRY_X,
  ENEMY_SPAWN_X,
  HEART_X,
  LANES,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  STAGES,
  getCellPos,
  getLaneScale,
  getLaneY,
} from './data';
import { drawArticulatedDefender, drawArticulatedEnemy } from './rig';
import {
  renderAmbientMotes as renderEnvAmbientMotes,
  renderAtmosphereOverlay as renderEnvAtmosphereOverlay,
  renderEnvironmentLife as renderEnvLife,
  renderForegroundDepthLayer as renderEnvForegroundDepth,
  type EnvRenderContext,
} from './environment';
import {
  renderAfterImages as renderVfxAfterImages,
  renderChainArcs as renderVfxChainArcs,
  renderFloatingTexts as renderVfxFloatingTexts,
  renderGroundCracks as renderVfxGroundCracks,
  renderParticles as renderVfxParticles,
  renderProjectiles as renderVfxProjectiles,
  renderSupportBeams as renderVfxSupportBeams,
  type AfterImageVfx,
  type ChainArcVfx,
  type GroundCrackVfx,
  type SupportBeamVfx,
} from './combatVfx';
import {
  DIFFICULTY_TIERS,
  createSeededRng,
  hashRunSeed,
  type DifficultyTierId,
} from './difficulty';
import {
  DynamicWorldEventDirector,
  type WorldEventId,
} from './worldEvents';
import { renderWorldEventsLayer } from './worldEventRenderer';
import {
  createInitialBiomeState,
  isLaneInBiomeEffect,
  isNearAshenRootNode,
  renderBiomeOverlay,
  stepBiomeMechanics,
  type BiomeState,
} from './biomeMechanics';
import { buildAdaptiveWaveAdditions } from './enemyDirector';
import {
  selectGalewispAvoidanceLane,
  selectHushcapPriorityTarget,
  selectSporehexHealTarget,
  shouldBlightrunnerDash,
} from './tacticalAi';
import {
  SYNERGIES,
  resolveDefensiveDamageMultiplier,
  resolveProjectileSynergy,
  type SynergyId,
} from './synergies';
import { getBranchModifiers, type UpgradeBranchId } from './upgrades';
import { BOSS_ENCOUNTERS } from './bossFramework';
import {
  createStageObjectives,
  evaluateStageObjectives,
  type StageObjectiveProgress,
} from './objectives';
import { buildRunDiagnostics, type RunSummaryReport } from './analytics';
import type {
  AchievementId,
  ActiveStageEvent,
  AmbientMote,
  AudioSettings,
  BossHudState,
  ChallengeModifiers,
  DefenderEntity,
  DefenderId,
  DewDropEntity,
  EnemyEntity,
  EnemyId,
  FloatingText,
  GameMode,
  GamePhase,
  GameSnapshot,
  LaneRelic,
  LaneThreat,
  MyceliumBed,
  ParticleEntity,
  ProjectileEntity,
  StageDef,
  TutorialStep,
  WaveBanner,
  WaveEntry,
} from './types';

interface ScheduledSpawn {
  time: number;
  entry: WaveEntry;
  spawned: boolean;
}

type SupportBeam = SupportBeamVfx;
type AfterImage = AfterImageVfx;
type GroundCrack = GroundCrackVfx;
type ChainArc = ChainArcVfx;

function resolveAsset(path: string): string {
  if (typeof window !== 'undefined') {
    const map = (window as unknown as { __GREEN_DEFENSE_ASSETS__?: Record<string, string> })
      .__GREEN_DEFENSE_ASSETS__;
    if (map && map[path]) {
      return map[path];
    }
  }
  return path;
}

export class GreenDefenseEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sound = new SoundEngine();
  private onSnapshot: (snap: GameSnapshot) => void;
  private onStageClear?: (stageId: string, hearts: number, simTime: number) => void;

  private stageImages: Record<string, HTMLImageElement> = {};
  private spriteImages: Record<string, HTMLImageElement> = {};

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private snapshotTimer = 0;
  private uidCounter = 1;

  private viewScale = 1;
  private viewOffsetX = 0;
  private viewOffsetY = 0;

  private phase: GamePhase = 'TITLE_MENU';
  private mode: GameMode = 'campaign';
  private stageIndex = 0;
  private dewlight = 350;
  private hearts = 3;
  private readonly maxHearts = 3;
  private waveIndex = 0;
  private waveTime = 0;
  private prepRemaining = 12;
  private inPrep = true;
  private speedMultiplier: 1 | 2 = 1;
  private simTime = 0;
  private enemiesDefeated = 0;
  private dewCollected = 0;
  private steamCombos = 0;
  private groundedScouts = 0;
  private interrupts = 0;
  private tutorialStep: TutorialStep = 'plant';
  private tutorialCompleted = false;
  private hasEverUpgraded = false;
  private recentAchievement: AchievementId | null = null;
  private achievementToastTimer = 0;

  private challenges: ChallengeModifiers = {
    swiftSwarm: false,
    thickCarapace: false,
    leanHarvest: false,
  };
  private reducedMotion = false;
  private screenShakeEnabled = true;

  private stageEvent: ActiveStageEvent | null = null;
  private stageEventCooldown = 24;
  private onAchievement?: (id: AchievementId) => void;
  private onMastery?: (id: DefenderId, delta: number) => void;
  private onEndlessWave?: (wave: number) => void;
  private onTutorialComplete?: () => void;

  // Modular AAA gameplay systems state
  private difficulty: DifficultyTierId = 'warden';
  private runCounter = 1;
  private rng: () => number = createSeededRng(1337);
  private biome: BiomeState = createInitialBiomeState('courtyard', 'pollen');
  private objectives: StageObjectiveProgress[] = createStageObjectives('courtyard');
  private synergyCounts: Partial<Record<SynergyId, number>> = {};
  private totalSynergies = 0;
  private recentSynergy: SynergyId | null = null;
  private synergyToastTimer = 0;
  private defendersLost = 0;
  private enemiesLeaked = 0;
  private directorTag = 'balanced';
  private runSummary: RunSummaryReport | null = null;
  private historicalPlantStats = new Map<DefenderId, { count: number; kills: number; damage: number }>();
  private blurredBgCanvas: HTMLCanvasElement | null = null;
  private blurredBgKey = '';
  private onObjectivesClear?: (stageId: string, completedIds: string[], sigils: number) => void;
  private onGardenDiscover?: (collectionId: string) => void;
  private worldDirector = new DynamicWorldEventDirector();
  private cursorLogicalX = 640;
  private cursorLogicalY = 360;
  private hoveringInteractive = false;
  private combatMomentsCount = 0;
  private phoenixHasteTimer = 0;

  private selectedDefender: DefenderId | null = 'dewbell';
  private selectedPlantUid: number | null = null;
  private shovelMode = false;
  private cooldowns: Record<DefenderId, number> = {
    dewbell: 0,
    thornlance: 0,
    embercup: 0,
    barkshield: 0,
    mosskeeper: 0,
    bloomweaver: 0,
    snaptrap: 0,
    voltfern: 0,
    sunspire: 0,
    willowward: 0,
  };

  private defenders: DefenderEntity[] = [];
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private dewDrops: DewDropEntity[] = [];
  private myceliumBeds: MyceliumBed[] = [];
  private particles: ParticleEntity[] = [];
  private floatingTexts: FloatingText[] = [];
  private scheduledSpawns: ScheduledSpawn[] = [];
  private ambientMotes: AmbientMote[] = [];
  private supportBeams: SupportBeam[] = [];
  private afterImages: AfterImage[] = [];
  private groundCracks: GroundCrack[] = [];
  private chainArcs: ChainArc[] = [];
  private relics: LaneRelic[] = [];
  private waveBanner: WaveBanner | null = null;
  private laneThreats: LaneThreat[] = [];

  private hoverCell: { lane: number; col: number } | null = null;
  private targetParallaxX = 0;
  private targetParallaxY = 0;
  private parallaxX = 0;
  private parallaxY = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private demoTime = 0;
  private hitstopTimer = 0;

  constructor(
    canvas: HTMLCanvasElement,
    onSnapshot: (snap: GameSnapshot) => void,
    callbacks?: {
      onStageClear?: (stageId: string, hearts: number, simTime: number) => void;
      onAchievement?: (id: AchievementId) => void;
      onMastery?: (id: DefenderId, delta: number) => void;
      onEndlessWave?: (wave: number) => void;
      onTutorialComplete?: () => void;
    }
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D canvas context');
    this.ctx = ctx;
    this.onSnapshot = onSnapshot;
    this.onStageClear = callbacks?.onStageClear;
    this.onAchievement = callbacks?.onAchievement;
    this.onMastery = callbacks?.onMastery;
    this.onEndlessWave = callbacks?.onEndlessWave;
    this.onTutorialComplete = callbacks?.onTutorialComplete;

    this.preloadAssets();
    this.initAmbientMotes();
    this.initRelics();
    this.resize();
    this.emitSnapshot();
  }

  private get stage(): StageDef {
    return STAGES[this.stageIndex] ?? STAGES[0];
  }

  private preloadAssets(): void {
    for (const s of STAGES) {
      const img = new Image();
      img.src = resolveAsset(s.background);
      this.stageImages[s.id] = img;
    }
    for (const id of DEFENDER_ORDER) {
      const img = new Image();
      img.src = resolveAsset(DEFENDERS[id].sprite);
      this.spriteImages[id] = img;
    }
    for (const key of Object.keys(ENEMIES) as EnemyId[]) {
      const img = new Image();
      img.src = resolveAsset(ENEMIES[key].sprite);
      this.spriteImages[key] = img;
    }
  }

  private initAmbientMotes(): void {
    this.ambientMotes = [];
    for (let i = 0; i < 36; i++) {
      this.ambientMotes.push({
        x: Math.random() * LOGICAL_WIDTH,
        y: Math.random() * LOGICAL_HEIGHT,
        vx: (Math.random() - 0.5) * 18,
        vy:
          this.stage.ambientType === 'ember' || this.stage.ambientType === 'ash'
            ? -26 - Math.random() * 22
            : this.stage.ambientType === 'lunar'
            ? -6 + Math.random() * 10
            : this.stage.ambientType === 'aqua'
            ? 8 + Math.random() * 12
            : -8 + Math.random() * 14,
        size: 1.5 + Math.random() * 3.6,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.28 + Math.random() * 0.45,
      });
    }
  }

  private initRelics(): void {
    this.relics = Array.from({ length: LANES }, (_, lane) => ({
      lane,
      x: 214,
      y: getLaneY(lane),
      state: 'ready',
      speed: 560,
      pulse: lane * 0.9,
    }));
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;

      this.update(rawDt);
      this.render();

      this.snapshotTimer += rawDt;
      if (this.snapshotTimer >= 0.06) {
        this.snapshotTimer = 0;
        this.emitSnapshot();
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.blurredBgCanvas = null;
    this.blurredBgKey = '';
    this.sound.dispose();
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    const width = parent ? parent.clientWidth : window.innerWidth;
    const height = parent ? parent.clientHeight : window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    this.canvas.width = Math.max(1, Math.floor(width * dpr));
    this.canvas.height = Math.max(1, Math.floor(height * dpr));
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;

    const scaleX = width / LOGICAL_WIDTH;
    const scaleY = height / LOGICAL_HEIGHT;
    this.viewScale = Math.min(scaleX, scaleY);
    this.viewOffsetX = (width - LOGICAL_WIDTH * this.viewScale) / 2;
    this.viewOffsetY = (height - LOGICAL_HEIGHT * this.viewScale) / 2;
  }

  private clientToLogical(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - this.viewOffsetX) / this.viewScale,
      y: (clientY - rect.top - this.viewOffsetY) / this.viewScale,
    };
  }

  private logicalToClient(x: number, y: number): { x: number; y: number } {
    return {
      x: this.viewOffsetX + x * this.viewScale,
      y: this.viewOffsetY + y * this.viewScale,
    };
  }

  public setAudioSettings(settings: AudioSettings): void {
    this.reducedMotion = settings.reducedMotion;
    this.screenShakeEnabled = settings.screenShake;
    this.sound.setSettings(settings);
  }

  public setChallenges(next: ChallengeModifiers): void {
    this.challenges = { ...next };
    this.emitSnapshot();
  }

  public setTutorialCompleted(done: boolean): void {
    this.tutorialCompleted = done;
    this.tutorialStep = done ? 'done' : 'plant';
    this.emitSnapshot();
  }

  public setDifficulty(tier: DifficultyTierId): void {
    this.difficulty = tier;
    this.emitSnapshot();
  }

  public setObjectivesCallback(
    cb: (stageId: string, completedIds: string[], sigils: number) => void
  ): void {
    this.onObjectivesClear = cb;
  }

  public selectStage(index: number): void {
    this.sound.unlock();
    this.sound.playSelect();
    this.stageIndex = Math.max(0, Math.min(STAGES.length - 1, index));
    this.biome = createInitialBiomeState(this.stage.id, this.stage.ambientType);
    this.sound.setMusicTheme(this.stage.ambientType, false);
    this.sound.setMusicState('calm');
    this.initAmbientMotes();
    this.initRelics();
    this.emitSnapshot();
  }

  public startStage(index = this.stageIndex, mode: GameMode = 'campaign'): void {
    this.sound.unlock();
    this.sound.playSelect();
    this.stageIndex = Math.max(0, Math.min(STAGES.length - 1, index));
    this.mode = mode;
    const st = this.stage;
    const diff = DIFFICULTY_TIERS[this.difficulty];
    this.runCounter += 1;
    this.rng = createSeededRng(hashRunSeed(st.id, this.difficulty, this.runCounter));
    this.biome = createInitialBiomeState(st.id, st.ambientType);
    this.objectives = createStageObjectives(st.id);
    this.synergyCounts = {};
    this.totalSynergies = 0;
    this.recentSynergy = null;
    this.synergyToastTimer = 0;
    this.defendersLost = 0;
    this.enemiesLeaked = 0;
    this.directorTag = 'balanced';
    this.runSummary = null;
    this.historicalPlantStats.clear();
    this.objectives = createStageObjectives(st.id, this.maxHearts);
    this.worldDirector.reset(hashRunSeed(st.id, this.difficulty, this.runCounter));
    this.combatMomentsCount = 0;
    this.phoenixHasteTimer = 0;
    this.hoveringInteractive = false;

    this.sound.setMusicTheme(st.ambientType, false);
    this.sound.setMusicState('calm');

    this.phase = 'PLAYING';
    const dewMult = (this.challenges.leanHarvest ? 0.85 : 1) * diff.startingDewMult;
    this.dewlight = Math.round(st.startingDew * dewMult);
    this.hearts = this.maxHearts;
    this.waveIndex = 0;
    this.waveTime = 0;
    this.prepRemaining = st.prepSeconds;
    this.inPrep = true;
    this.speedMultiplier = 1;
    this.simTime = 0;
    this.enemiesDefeated = 0;
    this.dewCollected = 0;
    this.steamCombos = 0;
    this.groundedScouts = 0;
    this.interrupts = 0;
    this.hasEverUpgraded = false;
    this.tutorialStep = this.tutorialCompleted ? 'done' : 'plant';
    this.stageEvent = null;
    this.stageEventCooldown = 22;

    this.selectedDefender = 'dewbell';
    this.selectedPlantUid = null;
    this.shovelMode = false;
    for (const id of DEFENDER_ORDER) this.cooldowns[id] = 0;

    this.defenders = [];
    this.enemies = [];
    this.projectiles = [];
    this.dewDrops = [];
    this.myceliumBeds = [];
    this.particles = [];
    this.floatingTexts = [];
    this.scheduledSpawns = [];
    this.supportBeams = [];
    this.afterImages = [];
    this.groundCracks = [];
    this.chainArcs = [];
    this.laneThreats = [];
    this.waveBanner = null;
    this.shakeTimer = 0;
    this.hitstopTimer = 0;
    this.initAmbientMotes();
    this.initRelics();
    this.emitSnapshot();
  }

  public sendWaveEarly(): void {
    if (this.phase !== 'PLAYING' || !this.inPrep) return;
    this.sound.unlock();
    this.inPrep = false;
    this.prepRemaining = 0;
    this.dewlight += 25;
    this.dewCollected += 25;
    this.sound.playDewCollect();
    this.addFloatingText(LOGICAL_WIDTH / 2, 185, '+25 DEWLIGHT', '#72f0ff', 22);
    this.scheduleWave(this.waveIndex);
    this.emitSnapshot();
  }

  public upgradeSelectedPlant(branch?: UpgradeBranchId, expectedLevel?: number): void {
    if (this.phase !== 'PLAYING' || this.selectedPlantUid === null) return;
    const def = this.defenders.find((d) => d.uid === this.selectedPlantUid);
    if (!def || def.level >= 3) return;
    if (expectedLevel !== undefined && def.level !== expectedLevel) return;
    const cost = this.getUpgradeCost(def);
    if (this.dewlight < cost) return;

    this.dewlight -= cost;
    def.totalInvested += cost;
    def.level += 1;
    if (def.level === 2) {
      def.branch = branch ?? 'a';
    }
    const hpRate =
      def.id === 'barkshield' && def.branch === 'a'
        ? 0.45
        : def.id === 'barkshield' && def.branch === 'b'
        ? 0.25
        : 0.3;
    const hpBoost = Math.round(DEFENDERS[def.id].maxHp * hpRate);
    def.maxHp += hpBoost;
    def.hp = Math.min(def.maxHp, def.hp + hpBoost + 25);
    def.barrier = Math.min(80, def.barrier + (def.id === 'barkshield' && def.branch === 'b' ? 36 : 20));
    def.clip = 'special';
    def.clipTime = 0;
    def.clipDuration = 0.55;

    this.sound.playUpgrade();
    this.hasEverUpgraded = true;
    if (this.tutorialStep === 'upgrade') {
      this.tutorialStep = 'done';
      this.tutorialCompleted = true;
      this.onTutorialComplete?.();
    }
    this.spawnRing(def.x, def.y, '#ffd866', 64);
    this.spawnBurst(def.x, def.y - 24, '#ffe58f', 18);
    const branchLabel = def.branch ? ` [${def.branch.toUpperCase()}]` : '';
    this.addFloatingText(def.x, def.y - 68, `Lv.${def.level}${branchLabel}!`, '#ffe47a', 20);
    this.recomputeBarkshieldAuras();
    this.emitSnapshot();
  }

  public sellSelectedPlant(): void {
    if (this.phase !== 'PLAYING' || this.selectedPlantUid === null) return;
    const idx = this.defenders.findIndex((d) => d.uid === this.selectedPlantUid);
    if (idx === -1) return;
    const def = this.defenders[idx];
    const refund = Math.floor(def.totalInvested * 0.6);
    this.dewlight += refund;
    this.defenders.splice(idx, 1);
    this.selectedPlantUid = null;
    this.sound.playRemove();
    this.spawnBurst(def.x, def.y - 24, '#b8e89e', 14);
    this.addFloatingText(def.x, def.y - 46, `+${refund}`, '#7be5f5', 19);
    this.recomputeBarkshieldAuras();
    this.emitSnapshot();
  }

  public dismissPlantSelection(): void {
    this.selectedPlantUid = null;
    this.emitSnapshot();
  }

  private getUpgradeCost(def: DefenderEntity): number {
    return Math.round(DEFENDERS[def.id].cost * (def.level === 1 ? 0.85 : 1.25));
  }

  public nextStage(): void {
    if (this.stageIndex + 1 < STAGES.length) {
      this.startStage(this.stageIndex + 1);
    } else {
      this.goToTitle();
    }
  }

  public goToTitle(): void {
    this.sound.playSelect();
    this.sound.setMusicTheme(this.stage.ambientType, false);
    this.phase = 'TITLE_MENU';
    this.selectedDefender = null;
    this.selectedPlantUid = null;
    this.shovelMode = false;
    this.emitSnapshot();
  }

  public togglePause(): void {
    this.sound.playSelect();
    if (this.phase === 'PLAYING') this.phase = 'PAUSED';
    else if (this.phase === 'PAUSED') this.phase = 'PLAYING';
    this.emitSnapshot();
  }

  public toggleSpeed(): void {
    this.sound.playSelect();
    this.speedMultiplier = this.speedMultiplier === 1 ? 2 : 1;
    this.emitSnapshot();
  }

  public selectDefender(id: DefenderId | null): void {
    this.sound.unlock();
    if (id !== null) this.sound.playSelect();
    this.shovelMode = false;
    this.selectedPlantUid = null;
    this.selectedDefender = this.selectedDefender === id ? null : id;
    this.emitSnapshot();
  }

  public toggleShovel(): void {
    this.sound.unlock();
    this.sound.playSelect();
    this.shovelMode = !this.shovelMode;
    this.selectedPlantUid = null;
    if (this.shovelMode) this.selectedDefender = null;
    this.emitSnapshot();
  }

  public setGardenDiscoverCallback(cb: (collectionId: string) => void): void {
    this.onGardenDiscover = cb;
  }

  public getWorldEventDirector(): DynamicWorldEventDirector {
    return this.worldDirector;
  }

  public triggerWorldEvent(id: WorldEventId): boolean {
    if (this.phase !== 'PLAYING') return false;
    this.worldDirector.forceSpawnEvent(id, this.simTime, this.rng, this.stage.ambientType);
    if (id === 'eagle_courier') this.sound.playEagleCall();
    else if (id === 'watcher_owl') this.sound.playOwlHoot();
    else if (id === 'magical_wind') this.sound.playWindGust();
    this.emitSnapshot();
    return true;
  }

  public handlePointerMove(clientX: number, clientY: number): void {
    const pt = this.clientToLogical(clientX, clientY);
    this.cursorLogicalX = pt.x;
    this.cursorLogicalY = pt.y;
    const prevHover = this.hoveringInteractive;
    this.hoveringInteractive =
      this.phase === 'PLAYING' ? this.worldDirector.updateHover(pt.x, pt.y) : false;
    if (this.hoveringInteractive && !prevHover) {
      this.sound.playSelect();
    }
    this.canvas.style.cursor = this.hoveringInteractive ? 'pointer' : '';
    this.hoverCell = this.hoveringInteractive ? null : this.findNearestCell(pt.x, pt.y);
    // Smooth 3D parallax target normalized -1..+1
    this.targetParallaxX = Math.max(-1, Math.min(1, (pt.x / LOGICAL_WIDTH) * 2 - 1));
    this.targetParallaxY = Math.max(-1, Math.min(1, (pt.y / LOGICAL_HEIGHT) * 2 - 1));
  }

  public handlePointerLeave(): void {
    this.hoverCell = null;
    this.hoveringInteractive = false;
    this.canvas.style.cursor = '';
    this.targetParallaxX = 0;
    this.targetParallaxY = 0;
  }

  public handlePointerDown(clientX: number, clientY: number): void {
    this.sound.unlock();
    if (this.phase !== 'PLAYING') return;
    const pt = this.clientToLogical(clientX, clientY);

    // 1. Generous Dewlight manual harvest
    for (let i = this.dewDrops.length - 1; i >= 0; i--) {
      const d = this.dewDrops[i];
      if (d.collecting) continue;
      if (Math.hypot(pt.x - d.x, pt.y - d.y) <= 46) {
        this.collectDewDrop(d);
        return;
      }
    }

    // 1.5. Living World Interactive Events (Eagle crate, Snail chest, Sprout, Bloom, Fox, Spirit, Prism, etc.)
    const claimed = this.worldDirector.tryInteract(pt.x, pt.y, 236, 26);
    if (claimed) {
      const pos = this.worldDirector.getHitPosition(claimed.event);
      if (claimed.def.audioProfile === 'crate' || claimed.event.eventId === 'eagle_courier') {
        this.sound.playCrateOpen();
      } else {
        this.sound.playMagicChime();
      }
      this.spawnBurst(
        pos.x,
        pos.y - 10,
        claimed.event.eventId === 'eagle_courier' ? '#ffe066' : '#7df5d4',
        claimed.event.eventId === 'eagle_courier' ? 20 : 12
      );
      this.spawnRing(
        pos.x,
        pos.y - 6,
        claimed.event.eventId === 'eagle_courier' ? '#ffe066' : '#94ffd9',
        claimed.event.eventId === 'eagle_courier' ? 68 : 42
      );
      if (claimed.dewlight > 0) {
        this.addFloatingText(
          pos.x,
          pos.y - 46,
          `+${claimed.dewlight} DEWLIGHT`,
          '#ffe470',
          claimed.event.eventId === 'eagle_courier' ? 20 : 15
        );
      }
      if (claimed.def.reward.collectionId) {
        this.onGardenDiscover?.(claimed.def.reward.collectionId);
      }
      this.emitSnapshot();
      return;
    }

    // 2. Check oval planting grid
    const cell = this.findNearestCell(pt.x, pt.y);
    if (!cell) {
      this.selectedPlantUid = null;
      this.emitSnapshot();
      return;
    }

    const existing = this.defenders.find(
      (def) => def.lane === cell.lane && def.col === cell.col
    );

    if (this.shovelMode) {
      if (existing) {
        this.selectedPlantUid = existing.uid;
        this.sellSelectedPlant();
        this.shovelMode = false;
      }
      return;
    }

    // Clicking an already-planted guardian selects it for Upgrade / Sell!
    if (existing) {
      this.sound.playSelect();
      this.selectedPlantUid = this.selectedPlantUid === existing.uid ? null : existing.uid;
      this.emitSnapshot();
      return;
    }

    this.selectedPlantUid = null;
    if (!this.selectedDefender) {
      this.emitSnapshot();
      return;
    }
    const defSpec = DEFENDERS[this.selectedDefender];
    if (this.dewlight < defSpec.cost || this.cooldowns[defSpec.id] > 0) return;

    this.plantDefender(defSpec.id, cell.lane, cell.col);
  }

  private findNearestCell(x: number, y: number): { lane: number; col: number } | null {
    let best: { lane: number; col: number } | null = null;
    let bestDist = Infinity;
    for (let lane = 0; lane < LANES; lane++) {
      for (let col = 0; col < COLS; col++) {
        const pos = getCellPos(lane, col);
        const d = Math.hypot((x - pos.x) / 48, (y - pos.y) / 34);
        if (d <= 1.0 && d < bestDist) {
          bestDist = d;
          best = { lane, col };
        }
      }
    }
    return best;
  }

  private plantDefender(id: DefenderId, lane: number, col: number): void {
    const spec = DEFENDERS[id];
    const pos = getCellPos(lane, col);
    this.dewlight -= spec.cost;
    this.cooldowns[id] = spec.cooldown;

    const entity: DefenderEntity = {
      uid: this.uidCounter++,
      id,
      lane,
      col,
      x: pos.x,
      y: pos.y,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      barrier: 0,
      attackTimer: id === 'bloomweaver' ? 2.0 : spec.attackInterval * 0.4,
      produceTimer: spec.produceInterval ?? 20,
      buffTimer: 0,
      buffMultiplier: 1,
      protectedByBarkshield: false,
      silenceTimer: 0,
      hitFlash: 0,
      clip: 'special',
      clipTime: 0,
      clipDuration: 0.35,
      spawnTime: this.simTime,
      level: 1,
      totalInvested: spec.cost,
      recoil: 0,
      chargeGlow: 0,
      kills: 0,
      damageDealt: 0,
      hastedByEvent: false,
      willowWardTimer: 0,
      lastTargetUid: null,
      focusStacks: 0,
      trapActiveTimer: 0,
    };

    this.defenders.push(entity);
    const curHist = this.historicalPlantStats.get(id) ?? { count: 0, kills: 0, damage: 0 };
    curHist.count += 1;
    this.historicalPlantStats.set(id, curHist);
    if (this.tutorialStep === 'plant') this.tutorialStep = 'dew';
    this.sound.playPlant();
    this.recomputeBarkshieldAuras();
    this.spawnRing(pos.x, pos.y, spec.accent, 52);
    this.spawnBurst(pos.x, pos.y - 12, spec.accent, 16);
    this.addFloatingText(pos.x, pos.y - 48, `-${spec.cost}`, '#f9e79f', 15);
    this.emitSnapshot();
  }

  private collectDewDrop(d: DewDropEntity): void {
    d.collecting = true;
    d.collectProgress = 0;
    d.collectStartX = d.x;
    d.collectStartY = d.y;
    this.dewlight += d.value;
    this.dewCollected += d.value;
    if (this.tutorialStep === 'dew') this.tutorialStep = this.hasEverUpgraded ? 'done' : 'upgrade';
    this.sound.playDewCollect();
    this.spawnRing(d.x, d.y, '#70f3ff', 44);
    this.spawnBurst(d.x, d.y, '#7cf4ff', 16);
    this.addFloatingText(d.x, d.y - 22, `+${d.value}`, '#70f5ff', 22);
    this.emitSnapshot();
  }

  private recomputeBarkshieldAuras(): void {
    for (const def of this.defenders) {
      def.protectedByBarkshield = false;
    }
    const tanks = this.defenders.filter((d) => d.id === 'barkshield');
    for (const tank of tanks) {
      for (const ally of this.defenders) {
        if (ally.uid === tank.uid) continue;
        if (Math.abs(ally.lane - tank.lane) + Math.abs(ally.col - tank.col) <= 1) {
          ally.protectedByBarkshield = true;
        }
      }
    }
  }

  private generateEndlessWave(waveNum: number): WaveEntry[] {
    const entries: WaveEntry[] = [];
    const count = 4 + Math.min(20, waveNum * 2);
    for (let i = 0; i < count; i++) {
      const r = this.rng();
      let enemyId: EnemyId = 'greyling';
      if (waveNum >= 6 && r > 0.88) enemyId = 'sootwarden';
      else if (waveNum >= 5 && r > 0.78) enemyId = 'cinderimp';
      else if (waveNum >= 4 && r > 0.68) enemyId = 'shellmite';
      else if (waveNum >= 4 && r > 0.56) enemyId = 'sporehex';
      else if (waveNum >= 3 && r > 0.45) enemyId = 'galewisp';
      else if (waveNum >= 2 && r > 0.34) enemyId = 'blightrunner';
      else if (waveNum >= 3 && r > 0.24) enemyId = 'shardback';
      else if (waveNum >= 2 && r > 0.14) enemyId = 'mirewing';
      else if (waveNum >= 4 && r > 0.06) enemyId = 'hushcap';
      entries.push({
        delay: 2 + i * Math.max(1.6, 4.3 - waveNum * 0.15),
        enemyId,
        lane: (i * 2 + waveNum) % LANES,
      });
    }
    if (waveNum % 3 === 0) {
      const bossList: EnemyId[] = ['rootmaw', 'vesperion', 'pyrecolossus'];
      const bossId = bossList[Math.floor((waveNum / 3 - 1) % bossList.length)];
      entries.push({ delay: 6, enemyId: bossId, lane: Math.floor(LANES / 2) });
    }
    return entries;
  }

  private recordSynergy(id: SynergyId, x: number, y: number): void {
    this.synergyCounts[id] = (this.synergyCounts[id] ?? 0) + 1;
    this.totalSynergies += 1;
    this.recentSynergy = id;
    this.synergyToastTimer = 3.2;
    this.sound.playSynergy();
    const meta = SYNERGIES[id];
    this.addFloatingText(x, y - 82, meta.name.en.toUpperCase(), meta.color, 13);
    if (this.worldDirector.recordSynergy(this.simTime)) {
      this.combatMomentsCount += 1;
      this.sound.playCombatMoment();
    }
  }

  private finalizeRunSummary(won: boolean): RunSummaryReport {
    this.objectives = evaluateStageObjectives(this.objectives, {
      hearts: this.hearts,
      maxHearts: this.maxHearts,
      lostDefenders: this.defendersLost,
      totalSynergies: this.totalSynergies,
      dewlight: this.dewlight,
      biomeActivations: this.biome.activations,
      elapsedSimTime: this.simTime,
    });
    const plantStats: Array<{ id: DefenderId; count: number; kills: number; damage: number }> = [];
    let totalDamage = 0;
    for (const [id, st] of this.historicalPlantStats.entries()) {
      const dmg = Math.round(st.damage);
      totalDamage += dmg;
      plantStats.push({ id, count: st.count, kills: st.kills, damage: dmg });
    }
    plantStats.sort((a, b) => b.damage - a.damage);
    const base = {
      won,
      stageId: this.stage.id,
      difficulty: this.difficulty,
      elapsedSeconds: Math.round(this.simTime),
      enemiesDefeated: this.enemiesDefeated,
      enemiesLeaked: this.enemiesLeaked,
      defendersLost: this.defendersLost,
      dewCollected: this.dewCollected,
      totalDamageDealt: Math.round(totalDamage),
      totalSynergies: this.totalSynergies,
      synergyBreakdown: { ...this.synergyCounts },
      plantStats,
      topPlantId: plantStats[0]?.id ?? null,
      biomeActivations: this.biome.activations,
      objectives: this.objectives.map((o) => ({ ...o })),
      worldEventsTriggered: this.worldDirector.getStats().triggeredCount,
      worldEventsClaimed: this.worldDirector.getStats().claimedCount,
      livingWorldDewBonus: this.worldDirector.getStats().dewEarned,
      combatMomentsCount: this.combatMomentsCount,
    };
    const diag = buildRunDiagnostics(base);
    const summary: RunSummaryReport = { ...base, ...diag };
    this.runSummary = summary;
    if (won) {
      const doneIds = this.objectives.filter((o) => o.completed).map((o) => o.id);
      const sigils = doneIds.length + DIFFICULTY_TIERS[this.difficulty].rewardSigilBonus;
      this.onObjectivesClear?.(this.stage.id, doneIds, sigils);
    }
    return summary;
  }

  private scheduleWave(waveIdx: number): void {
    const baseWave =
      this.mode === 'endless'
        ? waveIdx < this.stage.waves.length
          ? this.stage.waves[waveIdx]
          : this.generateEndlessWave(waveIdx + 1)
        : (this.stage.waves[waveIdx] ?? []);
    const diff = DIFFICULTY_TIERS[this.difficulty];
    const adapted = buildAdaptiveWaveAdditions(
      this.stageIndex,
      waveIdx,
      baseWave,
      this.defenders,
      diff.threatBudgetMult,
      this.rng
    );
    this.directorTag = adapted.strategyTag;
    const wave = [...baseWave, ...adapted.adaptedEntries].sort((a, b) => a.delay - b.delay);
    const isFinal = this.mode === 'campaign' && waveIdx === this.stage.waves.length - 1;
    this.waveTime = 0;
    this.scheduledSpawns = wave.map((entry) => ({
      time: entry.delay,
      entry,
      spawned: false,
    }));
    this.sound.playWaveStart(isFinal);
    this.sound.setMusicState(isFinal ? 'boss_approach' : waveIdx >= 2 ? 'intense' : 'wave');
    this.waveBanner = {
      title:
        this.mode === 'endless'
          ? `Endless Wave ${waveIdx + 1}`
          : `Wave ${waveIdx + 1} / ${this.stage.waves.length}`,
      subtitle: isFinal
        ? 'FINAL ASSAULT'
        : adapted.adaptedEntries.length > 0
        ? `${this.stage.name.en.toUpperCase()} · +${adapted.adaptedEntries.length} ADAPTIVE`
        : this.stage.name.en.toUpperCase(),
      life: 0,
      maxLife: 2.8,
      isFinal,
    };
  }

  private triggerAchievement(id: AchievementId): void {
    this.recentAchievement = id;
    this.achievementToastTimer = 3.8;
    this.sound.playAchievement();
    this.onAchievement?.(id);
  }

  private spawnEnemy(entry: WaveEntry, overrideX?: number): EnemyEntity {
    const spec = ENEMIES[entry.enemyId];
    const lane =
      entry.lane >= 0 && entry.lane < LANES ? entry.lane : Math.floor(this.rng() * LANES);
    const y = getLaneY(lane);
    const startX = overrideX ?? (spec.flyingScout ? ENEMY_SPAWN_X : ENEMY_ENTRY_X + 38);
    const endlessMult =
      this.mode === 'endless' && this.waveIndex >= this.stage.waves.length
        ? 1 + (this.waveIndex - this.stage.waves.length + 1) * 0.14
        : 1;
    const diff = DIFFICULTY_TIERS[this.difficulty];
    const hpMult = (this.challenges.thickCarapace ? 1.2 : 1) * endlessMult * diff.enemyHpMult;

    const enemy: EnemyEntity = {
      uid: this.uidCounter++,
      id: entry.enemyId,
      lane,
      x: startX,
      y,
      hp: Math.round(spec.maxHp * hpMult),
      maxHp: Math.round(spec.maxHp * hpMult),
      armor: spec.armor,
      biteTimer: 0.4,
      slowTimer: 0,
      slowFactor: 1,
      hitFlash: 0,
      knockbackVel: 0,
      clip: 'walk',
      clipTime: 0,
      clipDuration: 0.5,
      deadTimer: 0,
      stepTimer: Math.random() * 0.4,
      bankAngle: 0,
      prevX: startX,
      prevY: y,
      spawnTime: this.simTime,
      formationGuarded: false,
      packBonus: false,
      rootTimer: 0,
      dashUsed: false,
      shieldHp: entry.enemyId === 'sootwarden' ? 100 : 0,
      specialCooldown:
        entry.enemyId === 'sporehex' ? 4.5 : entry.enemyId === 'galewisp' ? 4.2 : 0,
      isBoss:
        entry.enemyId === 'rootmaw' ||
        entry.enemyId === 'vesperion' ||
        entry.enemyId === 'pyrecolossus',
      bossPhase: 1,
      bossRoarTimer: 0,
      bossSummonedEscorts: false,
      isFlying: Boolean(spec.flyingScout),
      flyPhase: 'transit',
      flyHeight: spec.flyingScout ? 1 : 0,
      flyTargetX: 0,
      flyTargetY: 0,
      flyOrbitCount: 0,
      flyOrbitAngle: 0,
      flyOrbitCenterX: 700,
      flyOrbitCenterY: 360,
      flyOrbitTimer: 0,
      flyDuration: 1,
      flyElapsed: 0,
      flyStartX: startX,
      flyStartY: y,
      telegraphActive: false,
      telegraphProgress: 0,
      telegraphDuration: 2.35,
      telegraphCooldown: 3.5,
      telegraphTargetUid: null,
    };

    if (enemy.isFlying) {
      const next = this.pickMirewingWaypoint(0);
      this.startMirewingTransit(enemy, next.x, next.y, 'transit');
    }

    if (enemy.isBoss) {
      const encounter = BOSS_ENCOUNTERS[entry.enemyId];
      this.sound.playBossRoar();
      this.sound.setMusicState('boss_p1');
      if (encounter) {
        this.waveBanner = {
          title: encounter.title.en,
          subtitle: encounter.introBanner.en,
          life: 0,
          maxLife: 3.4,
          isFinal: true,
        };
      }
      if (this.screenShakeEnabled) {
        this.shakeTimer = 0.45;
        this.shakeIntensity = entry.enemyId === 'pyrecolossus' ? 8.0 : 6.5;
      }
      const bColor =
        entry.enemyId === 'vesperion'
          ? '#82f5ff'
          : entry.enemyId === 'pyrecolossus'
          ? '#ffd566'
          : '#ffaa55';
      this.addFloatingText(startX - 125, y - 96, `${spec.name.en.toUpperCase()} ARRIVES!`, bColor, 22);
    }

    this.enemies.push(enemy);
    const arrival = this.worldDirector.recordCinematicArrival(
      entry.enemyId,
      startX - 20,
      y,
      lane,
      enemy.isBoss,
      enemy.isFlying,
      enemy.armor
    );
    if (enemy.isBoss) {
      this.worldDirector.markBossSpawn(this.simTime);
    } else if (arrival.kind === 'heavy' || arrival.kind === 'armored') {
      this.sound.playHeavyFootstep();
      if (this.screenShakeEnabled && enemy.maxHp >= 200) {
        this.shakeTimer = Math.max(this.shakeTimer, 0.16);
        this.shakeIntensity = Math.max(this.shakeIntensity, 2.8);
      }
      this.spawnLeaves(startX - 24, y - 10, '#8ca66e', 4);
    } else if (arrival.kind === 'flying') {
      this.sound.playWingFlap();
    }
    const ringCol =
      entry.enemyId === 'vesperion'
        ? '#7cf5ff'
        : entry.enemyId === 'pyrecolossus'
        ? '#ffd066'
        : entry.enemyId === 'rootmaw'
        ? '#ff9640'
        : '#a46ce0';
    this.spawnRing(startX - 20, y, ringCol, enemy.isBoss ? 54 : 38);
    this.spawnBurst(startX - 20, y - 16, ringCol, enemy.isBoss ? 14 : 8);
    return enemy;
  }

  private pickMirewingWaypoint(orbitIdx: number): { x: number; y: number } {
    const spots = [
      { x: 920, y: 235 },
      { x: 640, y: 388 },
      { x: 830, y: 505 },
    ];
    return spots[orbitIdx % spots.length];
  }

  private startMirewingTransit(
    enemy: EnemyEntity,
    tx: number,
    ty: number,
    phase: 'transit' | 'return' | 'forced-land'
  ): void {
    const airSpeed = ENEMIES.mirewing.airSpeed ?? 225;
    const dist = Math.hypot(tx - enemy.x, ty - enemy.y);
    enemy.flyPhase = phase;
    enemy.flyStartX = enemy.x;
    enemy.flyStartY = enemy.y;
    enemy.flyTargetX = tx;
    enemy.flyTargetY = ty;
    enemy.flyDuration = Math.max(0.25, dist / airSpeed);
    enemy.flyElapsed = 0;
  }

  private update(rawDt: number): void {
    this.demoTime += rawDt;
    // Smoothly damp 3D camera parallax (disabled cleanly under reducedMotion)
    const targetPx = this.reducedMotion ? 0 : this.targetParallaxX;
    const targetPy = this.reducedMotion ? 0 : this.targetParallaxY;
    this.parallaxX += (targetPx - this.parallaxX) * Math.min(1, rawDt * 4.5);
    this.parallaxY += (targetPy - this.parallaxY) * Math.min(1, rawDt * 4.5);
    if (!this.reducedMotion) this.updateAmbientMotes(rawDt);

    if (this.achievementToastTimer > 0) {
      this.achievementToastTimer -= rawDt;
      if (this.achievementToastTimer <= 0) this.recentAchievement = null;
    }

    if (this.phase !== 'PLAYING') return;

    if (this.hitstopTimer > 0 && !this.reducedMotion) {
      this.hitstopTimer -= rawDt;
      return;
    }

    const dt = rawDt * this.speedMultiplier;
    this.simTime += dt;

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    if (this.waveBanner) {
      this.waveBanner.life += rawDt;
      if (this.waveBanner.life >= this.waveBanner.maxLife) this.waveBanner = null;
    }

    if (this.synergyToastTimer > 0) {
      this.synergyToastTimer -= rawDt;
      if (this.synergyToastTimer <= 0) this.recentSynergy = null;
    }

    // Persistent 6-World Biome Mechanics (with telegraphed warnings & real tactical interactions)
    if (!this.inPrep) {
      const prevPhase = this.biome.phase;
      const biomeOut = stepBiomeMechanics(this.biome, dt, this.rng, this.simTime);
      if (prevPhase !== 'warning' && this.biome.phase === 'warning') {
        this.sound.playBiomeWarning();
      }
      if (biomeOut.solarShifted) {
        this.sound.playStageEvent();
      }
      if (biomeOut.floodStarted) {
        this.sound.playStageEvent();
        this.addFloatingText(LOGICAL_WIDTH / 2, 165, 'FLOOD TIDE!', '#6ff6e2', 20);
      }
      if (biomeOut.eruptedLanes.length > 0) {
        const hazardMult = DIFFICULTY_TIERS[this.difficulty].biomeHazardMult;
        for (const lane of biomeOut.eruptedLanes) {
          const ly = getLaneY(lane);
          this.sound.playHit(true, false);
          this.spawnRing(LOGICAL_WIDTH * 0.54, ly, '#ff7d30', 110);
          if (this.screenShakeEnabled) {
            this.shakeTimer = 0.3;
            this.shakeIntensity = 6;
          }
          for (const e of this.enemies) {
            if (e.hp > 0 && !e.isFlying && e.lane === lane) {
              this.applyEnemyHit(e, 52 * hazardMult, 0.5, true, false, false);
            }
          }
          // Fair risk/reward: warded plants stay completely safe from thermal bursts!
          for (const d of this.defenders) {
            if (d.hp > 0 && d.lane === lane && !d.protectedByBarkshield && d.willowWardTimer <= 0) {
              this.damageDefender(d, Math.round(16 * hazardMult), d.x, ly);
            }
          }
        }
      }
      // Update Ashen Bloomlands root node control ownership
      if (this.biome.stageId === 'ashen') {
        for (const node of this.biome.rootNodes) {
          const allyNear = this.defenders.some(
            (d) => d.hp > 0 && Math.abs(d.lane - node.lane) <= 1 && Math.abs(d.col - node.col) <= 1
          );
          node.owner = allyNear ? 'player' : 'neutral';
        }
      }
      // Periodically evaluate optional stage objectives live
      this.objectives = evaluateStageObjectives(this.objectives, {
        hearts: this.hearts,
        maxHearts: this.maxHearts,
        lostDefenders: this.defendersLost,
        totalSynergies: this.totalSynergies,
        dewlight: this.dewlight,
        biomeActivations: this.biome.activations,
        elapsedSimTime: this.simTime,
      });
    }

    // Legacy subtle accent event kept in sync for atmosphere particle tints
    if (!this.inPrep) {
      if (this.stageEvent) {
        this.stageEvent.remaining -= dt;
        if (this.stageEvent.remaining <= 0) this.stageEvent = null;
      } else {
        this.stageEventCooldown -= dt;
        if (this.stageEventCooldown <= 0) {
          this.stageEventCooldown = 28;
          const activeLanes = Array.from(new Set(this.defenders.map((d) => d.lane)));
          const lane =
            activeLanes.length > 0
              ? activeLanes[Math.floor(this.rng() * activeLanes.length)]
              : Math.floor(this.rng() * LANES);
          const kind =
            this.stage.ambientType === 'pollen'
              ? 'sunbeam'
              : this.stage.ambientType === 'mist'
              ? 'mist_veil'
              : this.stage.ambientType === 'lunar'
              ? 'lunar_veil'
              : this.stage.ambientType === 'aqua'
              ? 'tidal_surge'
              : this.stage.ambientType === 'ash'
              ? 'phoenix_bloom'
              : 'volcanic_tremor';
          this.stageEvent = { kind, lane, remaining: 6.5, duration: 6.5 };
          this.sound.playStageEvent();
        }
      }
    }

    // Living World Event Director (Eagle Courier, Wildlife, Botanical & Original Creative Events)
    if (this.phoenixHasteTimer > 0) {
      this.phoenixHasteTimer = Math.max(0, this.phoenixHasteTimer - dt);
    }
    this.worldDirector.step(
      dt,
      {
        biomeId: this.stage.id,
        ambientType: this.stage.ambientType,
        simTime: this.simTime,
        waveIndex: this.waveIndex,
        enemyCount: this.enemies.filter((e) => e.hp > 0).length,
        hearts: this.hearts,
        maxHearts: this.maxHearts,
        bossActive: this.enemies.some((e) => e.hp > 0 && e.isBoss),
        paused: false,
        speedMultiplier: this.speedMultiplier,
        inPrep: this.inPrep,
        perfThrottle: this.reducedMotion || this.particles.length > 165,
        rng: this.rng,
      },
      {
        cursorX: this.cursorLogicalX,
        cursorY: this.cursorLogicalY,
        onSpawn: (evt) => {
          if (evt.eventId === 'eagle_courier') {
            this.sound.playWingFlap();
            this.sound.playEagleCall();
          } else if (evt.eventId === 'watcher_owl') {
            this.sound.playOwlHoot();
          } else if (evt.eventId === 'magical_wind') {
            this.sound.playWindGust();
          } else if (evt.eventId === 'cinder_phoenix') {
            this.sound.playEagleCall();
          }
        },
        onEagleDrop: (evt) => {
          this.sound.playWingFlap();
          this.spawnLeaves(evt.x, evt.y + 32, '#f2d98c', 5);
        },
        onCrateLand: (evt) => {
          this.sound.playHeavyFootstep();
          const cx = evt.crateX ?? evt.x;
          const cy = evt.crateY ?? 550;
          this.spawnLeaves(cx, cy + 8, '#85b865', 6);
          this.spawnBurst(cx, cy + 10, '#e8cfa0', 8);
          this.spawnRing(cx, cy + 12, '#ffe066', 44);
        },
        onRewardDropArrived: (val) => {
          this.dewlight += val;
          this.dewCollected += val;
          this.sound.playDewCollect();
        },
        onHasteAll: (secs, label) => {
          this.phoenixHasteTimer = secs;
          this.addFloatingText(LOGICAL_WIDTH / 2, 165, `${label.en.toUpperCase()} +HASTE!`, '#ffd166', 18);
        },
      }
    );

    for (let i = this.supportBeams.length - 1; i >= 0; i--) {
      this.supportBeams[i].life += dt;
      if (this.supportBeams[i].life >= this.supportBeams[i].maxLife) this.supportBeams.splice(i, 1);
    }

    for (let i = this.afterImages.length - 1; i >= 0; i--) {
      this.afterImages[i].life += dt;
      if (this.afterImages[i].life >= this.afterImages[i].maxLife) this.afterImages.splice(i, 1);
    }

    for (let i = this.groundCracks.length - 1; i >= 0; i--) {
      this.groundCracks[i].life += dt;
      if (this.groundCracks[i].life >= this.groundCracks[i].maxLife) this.groundCracks.splice(i, 1);
    }

    for (let i = this.chainArcs.length - 1; i >= 0; i--) {
      this.chainArcs[i].life += dt;
      if (this.chainArcs[i].life >= this.chainArcs[i].maxLife) this.chainArcs.splice(i, 1);
    }

    for (const id of DEFENDER_ORDER) {
      if (this.cooldowns[id] > 0) this.cooldowns[id] = Math.max(0, this.cooldowns[id] - dt);
    }

    if (this.inPrep) {
      this.prepRemaining -= dt;
      if (this.prepRemaining <= 0) {
        this.inPrep = false;
        this.prepRemaining = 0;
        this.scheduleWave(this.waveIndex);
        this.emitSnapshot();
      }
    } else {
      this.waveTime += dt;
      this.laneThreats = [];
      for (const sp of this.scheduledSpawns) {
        if (!sp.spawned) {
          const remaining = sp.time - this.waveTime;
          if (remaining <= 0) {
            sp.spawned = true;
            this.spawnEnemy(sp.entry);
          } else if (remaining <= 3.8) {
            this.laneThreats.push({
              lane: sp.entry.lane,
              enemyId: sp.entry.enemyId,
              remaining,
            });
          }
        }
      }

      const allSpawned = this.scheduledSpawns.every((sp) => sp.spawned);
      const aliveEnemies = this.enemies.filter((e) => e.hp > 0).length;
      if (allSpawned && aliveEnemies === 0) {
        if (this.mode === 'endless' || this.waveIndex + 1 < this.stage.waves.length) {
          if (this.worldDirector.recordWaveCleared()) {
            this.combatMomentsCount += 1;
            this.sound.playCombatMoment();
          }
          if (this.mode === 'endless') {
            this.onEndlessWave?.(this.waveIndex + 1);
          }
          this.waveIndex += 1;
          this.scheduleWave(this.waveIndex);
          this.emitSnapshot();
        } else {
          this.sound.setMusicTheme(this.stage.ambientType, false);
          this.sound.setMusicState('calm');
          this.sound.playVictory();
          this.finalizeRunSummary(true);
          this.onStageClear?.(this.stage.id, this.hearts, this.simTime);
          this.triggerAchievement('first_clear');
          if (this.hearts >= this.maxHearts) this.triggerAchievement('perfect_sanctuary');
          this.phase =
            this.stageIndex + 1 >= STAGES.length ? 'CAMPAIGN_VICTORY' : 'STAGE_CLEAR';
          this.emitSnapshot();
          return;
        }
      }
    }

    // Dynamic Multi-State Music intensity synced smoothly with boss phase, pressure & low hearts
    const activeBoss = this.enemies.find((e) => e.hp > 0 && e.isBoss);
    if (activeBoss) {
      this.sound.setMusicState(
        activeBoss.bossPhase === 3
          ? 'boss_p3'
          : activeBoss.bossPhase === 2
          ? 'boss_p2'
          : 'boss_p1'
      );
    } else if (this.hearts === 1 && !this.inPrep) {
      this.sound.setMusicState('critical');
    } else if (this.inPrep) {
      this.sound.setMusicState('calm');
    } else if (this.enemies.filter((e) => e.hp > 0).length >= 7) {
      this.sound.setMusicState('intense');
    } else {
      this.sound.setMusicState('wave');
    }

    this.updateRelics(dt);
    this.updateMyceliumBeds(dt);
    this.updateDefenders(dt);
    this.updateEnemies(dt);
    if (this.phase !== 'PLAYING') return;
    this.updateProjectiles(dt);
    this.updateDewDrops(dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
  }

  private updateRelics(dt: number): void {
    for (const r of this.relics) {
      r.pulse += dt * 2.6;
      if (r.state === 'sweeping') {
        r.x += r.speed * dt;
        // Trail of emerald leaf energy
        if (Math.random() < 0.85) {
          this.particles.push({
            x: r.x - 10,
            y: r.y - 12 + (Math.random() - 0.5) * 32,
            vx: -80 - Math.random() * 60,
            vy: -40 + Math.random() * 80,
            size: 4 + Math.random() * 5,
            color: Math.random() < 0.5 ? '#5ef5a8' : '#d8ff9a',
            alpha: 0.9,
            life: 0,
            maxLife: 0.42,
            kind: 'dot',
          });
        }
        // Sweep regular enemies instantly; deal fair heavy boss damage + knockback to bosses
        for (const e of this.enemies) {
          if (e.hp > 0 && e.lane === r.lane && Math.abs(e.x - r.x) < 52) {
            if (e.isBoss && e.hp > 380) {
              e.hp -= 380;
              e.hitFlash = 1;
              e.knockbackVel = 180;
              this.spawnRing(e.x, e.y - 24, '#ffd966', 64);
              this.addFloatingText(e.x, e.y - 72, '-380!', '#ffe875', 20);
            } else {
              e.hp = 0;
              e.clip = 'death';
              e.clipTime = 0;
              e.clipDuration = 0.45;
              this.enemiesDefeated += 1;
              const spec = ENEMIES[e.id];
              this.dewlight += spec.reward;
              this.dewCollected += spec.reward;
              this.sound.playEnemyDeath();
              if (e.isBoss) this.triggerAchievement('boss_slayer');
              this.spawnDeathExplosion(e);
              this.addFloatingText(e.x, e.y - 54, `SWEPT! +${spec.reward}`, '#7bffbe', 16);
            }
          }
        }
        if (r.x > LOGICAL_WIDTH + 60) {
          r.state = 'spent';
        }
      }
    }
  }

  private updateAmbientMotes(dt: number): void {
    const wind = this.worldDirector.windForce;
    for (const m of this.ambientMotes) {
      m.x += (m.vx + wind * 82) * dt + Math.sin(this.demoTime * 1.4 + m.phase) * 9 * dt;
      m.y += m.vy * dt + Math.abs(wind) * Math.sin(this.demoTime * 3 + m.phase) * 14 * dt;
      if (m.y < -12) {
        m.y = LOGICAL_HEIGHT + 12;
        m.x = Math.random() * LOGICAL_WIDTH;
      } else if (m.y > LOGICAL_HEIGHT + 12) {
        m.y = -12;
        m.x = Math.random() * LOGICAL_WIDTH;
      }
      if (m.x < -12) m.x = LOGICAL_WIDTH + 12;
      if (m.x > LOGICAL_WIDTH + 12) m.x = -12;
    }
  }

  private updateMyceliumBeds(dt: number): void {
    for (let i = this.myceliumBeds.length - 1; i >= 0; i--) {
      this.myceliumBeds[i].remaining -= dt;
      if (this.myceliumBeds[i].remaining <= 0) this.myceliumBeds.splice(i, 1);
    }
  }

  private updateDefenders(dt: number): void {
    for (const def of this.defenders) {
      const spec = DEFENDERS[def.id];
      const levelScale = 1 + (def.level - 1) * 0.35;
      def.clipTime += dt;
      def.recoil = Math.max(0, def.recoil - dt * 4.5);
      if (def.hitFlash > 0) def.hitFlash = Math.max(0, def.hitFlash - dt * 4);
      if (def.buffTimer > 0) {
        def.buffTimer -= dt;
        if (def.buffTimer <= 0) def.buffMultiplier = 1;
      }
      if (def.silenceTimer > 0) {
        def.silenceTimer = Math.max(0, def.silenceTimer - dt);
        continue;
      }

      if (def.clip !== 'idle' && def.clipTime >= def.clipDuration) {
        def.clip = 'idle';
        def.clipTime = 0;
      }

      const branchMod = getBranchModifiers(def.id, def.branch, def.level);
      const inBiomeLane = isLaneInBiomeEffect(this.biome, def.lane);
      const ashenNode = isNearAshenRootNode(this.biome, def.lane, def.col);
      if (ashenNode && ashenNode.owner === 'player' && def.hp < def.maxHp) {
        def.hp = Math.min(def.maxHp, def.hp + dt * 2.2);
      }

      if (spec.isProducer) {
        const solarRate = this.biome.stageId === 'courtyard' && inBiomeLane ? 1.12 : 1;
        const interval = (spec.produceInterval ?? 20) * branchMod.intervalMult;
        def.produceTimer -= dt * solarRate;
        def.chargeGlow = 1 - Math.max(0, def.produceTimer) / interval;
        if (def.produceTimer <= 0) {
          def.produceTimer = interval;
          def.clip = 'special';
          def.clipTime = 0;
          def.clipDuration = 0.55;
          const solarBonus = this.biome.stageId === 'courtyard' && inBiomeLane ? 1.25 : 1;
          const amount = Math.round(
            ((spec.produceAmount ?? 25) + (def.level - 1) * 10 + branchMod.produceBonus) * solarBonus
          );
          this.onMastery?.('dewbell', 1);
          this.spawnDewDrop(def.x + (Math.random() - 0.5) * 20, def.y - 38, amount);
        }
        continue;
      }

      if (def.willowWardTimer > 0) def.willowWardTimer = Math.max(0, def.willowWardTimer - dt);
      if (def.trapActiveTimer > 0) def.trapActiveTimer = Math.max(0, def.trapActiveTimer - dt);

      if (spec.isSupport) {
        def.attackTimer -= dt;
        if (def.attackTimer <= 0) {
          def.attackTimer = spec.attackInterval * branchMod.intervalMult;
          const allies = this.defenders.filter(
            (ally) =>
              ally.uid !== def.uid &&
              Math.abs(ally.lane - def.lane) <= 1 &&
              Math.abs(ally.col - def.col) <= 1
          );
          if (allies.length > 0) {
            def.clip = 'special';
            def.clipTime = 0;
            def.clipDuration = 0.65;
            if (def.id === 'willowward') {
              this.sound.playCleanse();
              this.spawnRing(def.x, def.y - 14, '#4de0b2', 138);
              const healAmt = Math.round(28 * levelScale * (def.branch === 'a' ? branchMod.dmgMult : 1));
              const barAmt = Math.round(32 * levelScale + (def.branch === 'b' ? 14 : 0));
              const wardDur = 6.0 + (def.branch === 'b' ? branchMod.slowBonus : 0);
              let cleansedAny = false;
              for (const ally of allies) {
                if (this.supportBeams.length >= 32) this.supportBeams.shift();
                this.supportBeams.push({
                  x1: def.x,
                  y1: def.y - 34,
                  x2: ally.x,
                  y2: ally.y - 26,
                  life: 0,
                  maxLife: 0.72,
                  color: '#66f5cc',
                });
                if (ally.silenceTimer > 0) {
                  ally.silenceTimer = 0;
                  cleansedAny = true;
                  this.addFloatingText(ally.x, ally.y - 72, 'CLEANSED!', '#7bffde', 12);
                }
                ally.willowWardTimer = Math.max(ally.willowWardTimer, wardDur);
                if (ally.hp < ally.maxHp) {
                  ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
                  this.addFloatingText(ally.x, ally.y - 54, `+${healAmt}`, '#7cf2a7', 13);
                }
                ally.barrier = Math.min(95, ally.barrier + barAmt);
                this.spawnBurst(ally.x, ally.y - 24, '#7af5cf', 8);
              }
              if (cleansedAny) this.onMastery?.('willowward', 1);
            } else {
              this.sound.playSupport();
              this.spawnRing(def.x, def.y - 14, '#f591c4', 128);
              const healAmt = Math.round(18 * levelScale);
              const barAmt = Math.round(26 * levelScale + (def.branch === 'b' ? 18 : 0));
              for (const ally of allies) {
                if (this.supportBeams.length >= 32) this.supportBeams.shift();
                this.supportBeams.push({
                  x1: def.x,
                  y1: def.y - 34,
                  x2: ally.x,
                  y2: ally.y - 26,
                  life: 0,
                  maxLife: 0.65,
                  color: '#f8a5cf',
                });
                if (ally.hp < ally.maxHp) {
                  ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
                  this.addFloatingText(ally.x, ally.y - 56, `+${healAmt}`, '#7cf2a7', 13);
                }
                ally.barrier = Math.min(95, ally.barrier + barAmt);
                if (ally.id !== 'dewbell') {
                  ally.buffMultiplier = 1.18 + (def.level - 1) * 0.06;
                  ally.buffTimer = 5.4;
                }
                this.spawnBurst(ally.x, ally.y - 24, '#f9b3d6', 8);
              }
            }
          }
        }
        continue;
      }

      if (spec.isTank || spec.attackInterval <= 0) {
        if (def.id === 'barkshield' && def.branch === 'b' && def.level >= 2) {
          def.attackTimer -= dt / Math.max(0.68, branchMod.intervalMult);
          if (def.attackTimer <= 0) {
            def.attackTimer = 5.5;
            for (const ally of this.defenders) {
              if (ally.uid === def.uid) continue;
              if (Math.abs(ally.lane - def.lane) + Math.abs(ally.col - def.col) <= 1) {
                ally.barrier = Math.min(85, ally.barrier + 12);
              }
            }
          }
        }
        continue;
      }

      const solarBiomeHaste =
        this.biome.stageId === 'courtyard' && inBiomeLane
          ? 1.2
          : this.biome.stageId === 'moonveil' && inBiomeLane
          ? def.id === 'voltfern' || def.id === 'sunspire'
            ? 1.2
            : 0.94
          : this.biome.stageId === 'ashen' && ashenNode
          ? 1.15
          : 1;
      const eventHaste =
        this.stageEvent?.lane === def.lane
          ? this.stageEvent.kind === 'sunbeam'
            ? 1.12
            : this.stageEvent.kind === 'lunar_veil'
            ? 1.14
            : 1
          : 1;
      const phoenixHaste = this.phoenixHasteTimer > 0 ? 1.12 : 1;
      def.hastedByEvent = solarBiomeHaste > 1 || eventHaste > 1 || phoenixHaste > 1;
      const rate =
        (def.buffMultiplier * solarBiomeHaste * eventHaste * phoenixHaste) /
        Math.max(0.68, branchMod.intervalMult);
      def.attackTimer -= dt * rate;

      // Snaptrap close-range snare trap
      if (def.id === 'snaptrap') {
        if (def.attackTimer <= 0) {
          const prey = this.enemies.find(
            (e) =>
              e.hp > 0 &&
              !e.isFlying &&
              e.lane === def.lane &&
              e.x > def.x - 24 &&
              e.x < def.x + 104
          );
          if (prey) {
            def.attackTimer = spec.attackInterval;
            def.trapActiveTimer = 0.65;
            def.clip = 'attack';
            def.clipTime = 0;
            def.clipDuration = 0.42;
            this.sound.playSnap();
            this.spawnRing(prey.x, prey.y, '#9be846', 48);
            this.spawnBurst(prey.x, prey.y - 20, '#bef768', 12);
            this.applyEnemyHit(
              prey,
              spec.damage * levelScale * branchMod.dmgMult,
              Math.min(0.95, spec.armorPierce + branchMod.pierceBonus),
              false,
              false,
              false,
              def.uid
            );
            const preySpec = ENEMIES[prey.id];
            if (preySpec.rootImmune) {
              prey.slowTimer = Math.max(prey.slowTimer, 3.0 + branchMod.slowBonus);
              prey.slowFactor = Math.min(prey.slowFactor, 0.55);
              this.addFloatingText(prey.x, prey.y - 68, 'SNARED!', '#b9f568', 14);
            } else {
              prey.rootTimer = Math.max(prey.rootTimer, 2.4 + (def.level - 1) * 0.45 + branchMod.slowBonus);
              this.addFloatingText(prey.x, prey.y - 68, 'ROOTED!', '#c5ff6e', 15);
            }
          } else {
            def.attackTimer = 0.12;
          }
        }
        continue;
      }

      if (def.attackTimer <= 0) {
        const target = this.findDefenderTarget(def);
        if (target) {
          def.attackTimer = spec.attackInterval;
          def.clip = 'attack';
          def.clipTime = 0;
          def.clipDuration = 0.36;
          def.recoil = 0.85;
          this.fireProjectile(def, spec, target, levelScale * branchMod.dmgMult);
        } else {
          def.attackTimer = 0.14;
        }
      }
    }
  }

  private findDefenderTarget(def: DefenderEntity): EnemyEntity | null {
    const inMoonveilMist =
      this.biome.stageId === 'moonveil' &&
      isLaneInBiomeEffect(this.biome, def.lane) &&
      def.id !== 'voltfern' &&
      def.id !== 'sunspire';
    const maxRange = inMoonveilMist ? 780 : 1200;

    if (def.id === 'mosskeeper') {
      const flying = this.enemies.find(
        (e) =>
          e.hp > 0 &&
          e.isFlying &&
          e.flyPhase !== 'forced-land' &&
          e.x > def.x - 140 &&
          Math.abs(e.x - def.x) <= maxRange
      );
      if (flying) return flying;
    }

    let nearest: EnemyEntity | null = null;
    for (const e of this.enemies) {
      if (e.hp <= 0 || e.lane !== def.lane || e.isFlying) continue;
      if (e.x < def.x - 18 || e.x - def.x > maxRange) continue;
      if (!nearest || e.x < nearest.x) nearest = e;
    }
    return nearest;
  }

  private fireProjectile(
    def: DefenderEntity,
    spec: typeof DEFENDERS[DefenderId],
    target: EnemyEntity,
    levelScale: number
  ): void {
    const ds = getLaneScale(def.lane);
    const kind: ProjectileEntity['kind'] =
      def.id === 'embercup'
        ? 'ember'
        : def.id === 'mosskeeper'
        ? 'spore'
        : def.id === 'voltfern'
        ? 'bolt'
        : def.id === 'sunspire'
        ? 'solar'
        : 'thorn';

    // True painted weapon muzzle coordinates scaled by perspective depth
    const muzzleOffsets: Record<ProjectileEntity['kind'], { dx: number; dy: number }> = {
      thorn: { dx: 36, dy: -34 },
      ember: { dx: 22, dy: -46 },
      spore: { dx: 24, dy: -40 },
      bolt: { dx: 28, dy: -44 },
      solar: { dx: 26, dy: -54 },
    };
    const m = muzzleOffsets[kind];
    const startX = def.x + m.dx * ds;
    const startY = def.y + m.dy * ds;

    const speed =
      kind === 'solar'
        ? 680
        : kind === 'bolt'
        ? 590
        : kind === 'thorn'
        ? 520
        : kind === 'ember'
        ? 365
        : 360;

    let vx = speed;
    let vy = 0;
    if (kind === 'spore' && target.isFlying) {
      const dx = target.x - startX;
      const dy = target.y - 45 * target.flyHeight - startY;
      const dist = Math.max(1, Math.hypot(dx, dy));
      vx = (dx / dist) * 490;
      vy = (dy / dist) * 490;
    } else if (kind === 'ember') {
      // Parabolic lob aimed smoothly to impact right at target's center height
      const targetY = target.y - 24 * getLaneScale(target.lane);
      const flightT = Math.max(0.28, Math.min(1.6, (target.x - startX) / speed));
      const gravity = 320;
      vy = (targetY - startY - 0.5 * gravity * flightT * flightT) / flightT;
      vy = Math.max(-240, Math.min(-45, vy));
    } else if (kind === 'spore') {
      // Gentle lob arc onto ground enemies for mycelium bed splash
      const flightT = Math.max(0.3, Math.min(1.5, (target.x - startX) / speed));
      const gravity = 190;
      vy = (target.y - 22 - startY - 0.5 * gravity * flightT * flightT) / flightT;
      vy = Math.max(-135, Math.min(20, vy));
    }

    // Muzzle flash sparks matched to weapon archetype
    this.spawnSparks(startX, startY, kind === 'solar' ? '#fff4b0' : kind === 'bolt' ? '#ffe866' : spec.accent, kind === 'solar' ? 6 : 4);
    this.sound.playShoot(kind);
    if (this.projectiles.length >= 240) this.projectiles.shift();
    this.projectiles.push({
      uid: this.uidCounter++,
      kind,
      lane: def.lane,
      x: startX,
      y: startY,
      vx,
      vy,
      damage: spec.damage * levelScale,
      armorPierce: spec.armorPierce,
      splashRadius: spec.splashRadius,
      sourceUid: def.uid,
      targetUid: kind === 'spore' && target.isFlying ? target.uid : undefined,
      age: 0,
      maxAge: 3.5,
      trail: [{ x: startX, y: startY }],
    });
  }

  private spawnDewDrop(x: number, y: number, value: number): void {
    this.sound.playDewSpawn();
    if (this.dewDrops.length >= 28) this.dewDrops.shift();
    this.dewDrops.push({
      uid: this.uidCounter++,
      x,
      y,
      startY: y,
      targetY: y + 40,
      value,
      age: 0,
      maxAge: 18,
      collecting: false,
      collectProgress: 0,
      collectStartX: x,
      collectStartY: y,
    });
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.clipTime += dt;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 4.5);

      if (e.hp <= 0) {
        e.deadTimer += dt;
        if (e.deadTimer >= 0.45) this.enemies.splice(i, 1);
        continue;
      }

      if (e.clip !== 'walk' && e.clip !== 'idle' && e.clipTime >= e.clipDuration) {
        e.clip = 'walk';
        e.clipTime = 0;
      }

      // Compute velocity banking for smooth dynamic motion
      const vx = (e.x - e.prevX) / Math.max(0.008, dt);
      const vy = (e.y - e.prevY) / Math.max(0.008, dt);
      e.prevX = e.x;
      e.prevY = e.y;
      if (e.isFlying) {
        const targetBank = Math.max(-0.28, Math.min(0.28, vy * 0.0012 + vx * 0.0005));
        e.bankAngle += (targetBank - e.bankAngle) * Math.min(1, dt * 8);
        // Translucent wing afterimages
        if (Math.random() < 0.42 && !this.reducedMotion) {
          if (this.afterImages.length >= 24) this.afterImages.shift();
          this.afterImages.push({
            id: e.id,
            x: e.x,
            y: e.y - 48 * e.flyHeight,
            scale: ENEMIES[e.id].scale * 0.88,
            rot: e.bankAngle,
            life: 0,
            maxLife: 0.16,
          });
        }
      } else {
        e.bankAngle *= 0.85;
      }

      // Ambient magma sparks leaking from Rootmaw chest fissures
      if (e.id === 'rootmaw' && Math.random() < dt * 7) {
        this.particles.push({
          x: e.x + (Math.random() - 0.5) * 44,
          y: e.y - 35 - Math.random() * 35,
          vx: (Math.random() - 0.5) * 28,
          vy: -55 - Math.random() * 45,
          size: 2.5 + Math.random() * 2.5,
          color: Math.random() < 0.5 ? '#ff9436' : '#ffe07a',
          alpha: 0.9,
          life: 0,
          maxLife: 0.55,
          kind: 'dot',
        });
      }

      // Mycelium beds slow
      let inBed = false;
      for (const bed of this.myceliumBeds) {
        if (bed.lane === e.lane && Math.abs(e.x - bed.x) <= bed.radius) {
          inBed = true;
          break;
        }
      }
      if (inBed) {
        e.slowTimer = Math.max(e.slowTimer, 0.45);
        e.slowFactor = 0.48;
      } else if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        if (e.slowTimer <= 0) e.slowFactor = 1;
      }

      if (Math.abs(e.knockbackVel) > 1) {
        e.x = Math.min(ENEMY_SPAWN_X, e.x + e.knockbackVel * dt);
        e.knockbackVel *= Math.pow(0.08, dt);
      }

      if (e.rootTimer > 0) e.rootTimer = Math.max(0, e.rootTimer - dt);

      if (e.forcedGroundExposureTimer && e.forcedGroundExposureTimer > 0) {
        e.forcedGroundExposureTimer = Math.max(0, e.forcedGroundExposureTimer - dt);
      }

      if (e.isFlying) {
        // Tactical Galewisp evasion: shifts toward lanes with lighter anti-air pressure
        if (e.id === 'galewisp') {
          e.specialCooldown -= dt;
          if (e.specialCooldown <= 0 && e.flyPhase === 'orbit') {
            e.specialCooldown = 4.6;
            const smartLane = selectGalewispAvoidanceLane(e, this.defenders);
            if (smartLane !== null && smartLane !== e.lane) {
              this.spawnRing(e.x, e.y - 36, '#84f6ff', 34);
              e.lane = smartLane;
              e.flyOrbitCenterY = getLaneY(smartLane) - 18;
            }
          }
        }
        this.updateMirewingFlight(e, dt);
        continue;
      }

      const spec = ENEMIES[e.id];
      const groundY = getLaneY(e.lane);
      e.y = groundY;

      if (spec.disruptor) this.updateHushcapTelegraph(e, dt);

      // Tactical Sporehex healer: prioritizes injured bosses and armored tanks
      if (e.id === 'sporehex') {
        e.specialCooldown -= dt;
        if (e.specialCooldown <= 0) {
          const priorityTarget = selectSporehexHealTarget(e, this.enemies);
          const wounded = priorityTarget
            ? [priorityTarget]
            : this.enemies
                .filter(
                  (a) =>
                    a.hp > 0 &&
                    a.uid !== e.uid &&
                    a.hp < a.maxHp * 0.98 &&
                    Math.hypot(a.x - e.x, a.y - e.y) <= 185
                )
                .slice(0, 2);
          if (wounded.length > 0) {
            e.specialCooldown = 5.5;
            e.clip = 'special';
            e.clipTime = 0;
            e.clipDuration = 0.6;
            this.sound.playEnemyHeal();
            for (const ally of wounded) {
              const healAmt = ally.isBoss ? 48 : 32;
              ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
              if (this.chainArcs.length < 24) {
                this.chainArcs.push({
                  x1: e.x - 16,
                  y1: e.y - 52,
                  x2: ally.x,
                  y2: ally.y - 28,
                  color: '#d98aff',
                  life: 0,
                  maxLife: 0.55,
                  jagged: false,
                });
              }
              this.addFloatingText(ally.x, ally.y - 58, `+${healAmt}`, '#df9cff', 13);
              this.spawnBurst(ally.x, ally.y - 24, '#c77bff', 6);
            }
          } else {
            e.specialCooldown = 1.2;
          }
        }
      }

      // Tactical Blightrunner opportunistic mid-field dash
      if (
        e.id === 'blightrunner' &&
        shouldBlightrunnerDash(
          e,
          this.defenders.filter((d) => d.lane === e.lane && d.hp > 0)
        )
      ) {
        e.dashUsed = true;
        e.knockbackVel = -240;
        this.spawnRing(e.x, groundY - 12, '#b97aff', 34);
        this.spawnDust(e.x + 12, groundY + 4, 6);
        this.addFloatingText(e.x, groundY - 56, 'DASH!', '#e0b3ff', 13);
      }

      // Tactical AI: Shardback / Sootwarden Formation Guard & Greyling Pack Sprint
      e.formationGuarded =
        !e.isFlying &&
        e.id !== 'shardback' &&
        e.id !== 'sootwarden' &&
        this.enemies.some(
          (ally) =>
            ally.hp > 0 &&
            (ally.id === 'shardback' || (ally.id === 'sootwarden' && ally.shieldHp > 0)) &&
            ally.lane === e.lane &&
            ally.x < e.x &&
            e.x - ally.x < 102
        );
      e.packBonus =
        e.id === 'greyling' &&
        this.enemies.some(
          (ally) =>
            ally.uid !== e.uid &&
            ally.hp > 0 &&
            ally.id === 'greyling' &&
            ally.lane === e.lane &&
            Math.abs(ally.x - e.x) < 120
        );

      // 3-phase Boss Transitions (sequential so massive bursts NEVER skip P2 escorts/armor!)
      if (e.isBoss) {
        if (e.bossRoarTimer > 0) e.bossRoarTimer = Math.max(0, e.bossRoarTimer - dt);
        const enc = BOSS_ENCOUNTERS[e.id];
        const hpRatio = e.hp / e.maxHp;
        if (e.bossPhase === 1 && hpRatio <= 0.66) {
          e.bossPhase = 2;
          e.bossRoarTimer = 1.6;
          if (enc) e.armor = enc.phases[1].armorValue;
          this.sound.playBossRoar();
          if (this.screenShakeEnabled) {
            this.shakeTimer = 0.45;
            this.shakeIntensity = 7.5;
          }
          const pCol = e.id === 'vesperion' ? '#7cf5ff' : e.id === 'pyrecolossus' ? '#ffd566' : '#ff9842';
          this.spawnRing(e.x, e.y - 24, pCol, 92);
          this.addFloatingText(e.x, e.y - 98, 'PHASE 2: ENRAGE!', pCol, 20);
          if (enc?.phases[1].biomeHazardLaneShift && this.biome.phase === 'idle') {
            this.biome.cycleTimer = Math.min(this.biome.cycleTimer, 0.8);
          }
          if (!e.bossSummonedEscorts) {
            e.bossSummonedEscorts = true;
            const l1 = Math.max(0, e.lane - 1);
            const l2 = Math.min(LANES - 1, e.lane + 1);
            const escortA: EnemyId =
              enc?.phases[1].escortIds[0] ?? 'greyling';
            const escortB: EnemyId =
              enc?.phases[1].escortIds[1] ?? escortA;
            this.spawnEnemy({ delay: 0, enemyId: escortA, lane: l1 }, Math.min(ENEMY_ENTRY_X + 20, e.x + 80));
            if (l2 !== l1) {
              this.spawnEnemy({ delay: 0, enemyId: escortB, lane: l2 }, Math.min(ENEMY_ENTRY_X + 20, e.x + 96));
            }
          }
        }
        if (e.bossPhase === 2 && hpRatio <= 0.33) {
          e.bossPhase = 3;
          e.bossRoarTimer = 1.4;
          e.armor =
            enc?.phases[2].armorValue ??
            (e.id === 'vesperion' ? 0.1 : e.id === 'pyrecolossus' ? 0.14 : 0.12);
          this.sound.playBossRoar();
          if (this.screenShakeEnabled) {
            this.shakeTimer = 0.5;
            this.shakeIntensity = 8.8;
          }
          if (enc?.phases[2].biomeHazardLaneShift && this.biome.phase === 'idle') {
            this.biome.cycleTimer = Math.min(this.biome.cycleTimer, 0.6);
          }
          this.spawnRing(e.x, e.y - 24, '#fff099', 112);
          this.addFloatingText(e.x, e.y - 98, 'PHASE 3: ARMOR CRACKED!', '#fff199', 20);
        }
      }

      const blocker = this.defenders.find(
        (d) => d.hp > 0 && d.lane === e.lane && e.x - d.x > -18 && e.x - d.x < 46
      );
      if (blocker) {
        if (e.bossRoarTimer > 0) continue;
        // Cinderimp volatile kamikaze detonation on first contact!
        if (e.id === 'cinderimp') {
          this.damageDefender(blocker, spec.biteDamage, e.x, e.y, e);
          this.sound.playHit(true, false);
          this.sound.playEnemyDeath();
          this.spawnRing(e.x, e.y - 16, '#ff8e36', 68);
          this.spawnBurst(e.x, e.y - 20, '#ffd466', 24);
          this.addFloatingText(e.x, e.y - 60, `BOOM! +${spec.reward}`, '#ffb347', 18);
          if (this.screenShakeEnabled) {
            this.shakeTimer = Math.max(this.shakeTimer, 0.2);
            this.shakeIntensity = Math.max(this.shakeIntensity, 5.2);
          }
          e.hp = 0;
          e.clip = 'death';
          e.clipTime = 0;
          e.clipDuration = 0.35;
          this.enemiesDefeated += 1;
          this.dewlight += spec.reward;
          this.dewCollected += spec.reward;
          continue;
        }
        e.biteTimer -= dt * e.slowFactor;
        if (e.biteTimer <= 0) {
          const bossEnc = e.isBoss ? BOSS_ENCOUNTERS[e.id] : undefined;
          const intervalMult = bossEnc ? bossEnc.phases[e.bossPhase - 1].attackIntervalMult : 1;
          e.biteTimer = spec.biteInterval * intervalMult;
          e.clip = 'attack';
          e.clipTime = 0;
          e.clipDuration = 0.42;
          if (e.id === 'rootmaw' || e.id === 'pyrecolossus') {
            if (this.screenShakeEnabled) {
              this.shakeTimer = 0.22;
              this.shakeIntensity = e.bossPhase === 3 ? 7.5 : 5.6;
            }
            this.sound.playStomp();
            this.groundCracks.push({
              x: blocker.x + 12,
              y: blocker.y + 6,
              radius: e.bossPhase === 3 ? 54 : 44,
              life: 0,
              maxLife: 1.8,
            });
            if (this.groundCracks.length > 16) this.groundCracks.shift();
            this.spawnRing(blocker.x, blocker.y + 4, e.id === 'pyrecolossus' ? '#ffd066' : '#ff9842', 52);
          }
          this.damageDefender(blocker, spec.biteDamage, e.x, e.y, e);
        }
      } else {
        if (e.bossRoarTimer > 0 || e.rootTimer > 0) continue;
        const biomeSlow =
          this.biome.stageId === 'glasswater' && isLaneInBiomeEffect(this.biome, e.lane)
            ? 0.82
            : this.biome.stageId === 'sunken' && this.biome.phase === 'active'
            ? e.armor >= 0.25
              ? 0.72
              : 0.84
            : 1;
        const speedMult =
          DIFFICULTY_TIERS[this.difficulty].enemySpeedMult *
          biomeSlow *
          (this.challenges.swiftSwarm ? 1.18 : 1) *
          (e.packBonus ? 1.18 : 1) *
          (e.isBoss && e.bossPhase >= 2 ? 1.2 * DIFFICULTY_TIERS[this.difficulty].bossTempoMult : 1) *
          (this.stageEvent?.lane === e.lane
            ? this.stageEvent.kind === 'mist_veil'
              ? 0.88
              : this.stageEvent.kind === 'tidal_surge'
              ? 0.82
              : 1
            : 1);
        const speed = spec.speed * e.slowFactor * speedMult;
        e.x -= speed * dt;

        // Footstep dust puffs & boss earth-shaking stomps
        e.stepTimer -= dt * e.slowFactor;
        if (e.stepTimer <= 0) {
          if (e.id === 'rootmaw' || e.id === 'pyrecolossus') {
            e.stepTimer = 0.78;
            if (this.screenShakeEnabled) {
              this.shakeTimer = Math.max(this.shakeTimer, 0.08);
              this.shakeIntensity = Math.max(this.shakeIntensity, 2.4);
            }
            this.sound.playStomp();
            this.groundCracks.push({
              x: e.x,
              y: groundY + 4,
              radius: e.bossPhase === 3 ? 36 : 26,
              life: 0,
              maxLife: 1.3,
            });
            if (this.groundCracks.length > 16) this.groundCracks.shift();
            this.spawnBurst(e.x, groundY + 4, e.id === 'pyrecolossus' ? '#ffd066' : '#ff9c42', 5);
          } else if (e.id === 'shardback' || e.id === 'shellmite' || e.id === 'sootwarden') {
            e.stepTimer = 0.52;
            this.spawnDust(e.x + 10, groundY + 5, 3);
          } else if (e.id === 'greyling' || e.id === 'blightrunner') {
            e.stepTimer = e.id === 'blightrunner' ? 0.3 : 0.46;
            this.spawnDust(e.x + 6, groundY + 5, 2);
          } else if (e.id === 'cinderimp') {
            e.stepTimer = 0.28;
            this.spawnBurst(e.x + 4, groundY - 8, '#ff9836', 2);
          } else if (e.id === 'hushcap' || e.id === 'sporehex') {
            e.stepTimer = 0.6;
            this.spawnRing(e.x, groundY + 4, 'rgba(195,120,255,0.65)', 22);
          } else {
            e.stepTimer = 0.5;
          }
        }

        // Check Lane Relic Last-Stand Sweeper first!
        const relic = this.relics[e.lane];
        if (relic && relic.state === 'ready' && e.x <= relic.x + 28) {
          relic.state = 'sweeping';
          this.sound.playRelicSweep();
          if (this.screenShakeEnabled) {
            this.shakeTimer = 0.38;
            this.shakeIntensity = 7;
          }
          if (!this.reducedMotion) this.hitstopTimer = 0.04;
          this.spawnRing(relic.x, relic.y - 12, '#62f7a8', 78);
          this.addFloatingText(relic.x + 40, relic.y - 52, 'GUARDIAN SWEEP!', '#84ffc0', 18);
          continue;
        }

        // Breach sanctuary -> lose 1 Heart Seed
        if (e.x <= ENEMY_BREACH_X) {
          this.hearts = Math.max(0, this.hearts - 1);
          this.enemiesLeaked += 1;
          this.enemies.splice(i, 1);
          this.sound.playHeartLost();
          if (this.screenShakeEnabled) {
            this.shakeTimer = 0.45;
            this.shakeIntensity = 10;
          }
          this.spawnBurst(HEART_X, groundY - 24, '#ff7a6b', 28);
          if (this.hearts <= 0) {
            this.phase = 'GAME_OVER';
            this.sound.setMusicState('calm');
            this.finalizeRunSummary(false);
            this.sound.playDefeat();
            this.emitSnapshot();
            break;
          }
          this.emitSnapshot();
        }
      }
    }
  }

  private spawnDust(x: number, y: number, count: number): void {
    const cap = this.reducedMotion ? 90 : 220;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= cap) this.particles.shift();
      this.particles.push({
        x: x + (Math.random() - 0.5) * 16,
        y,
        vx: 14 + Math.random() * 24,
        vy: -14 - Math.random() * 18,
        size: 3 + Math.random() * 3.5,
        color: '#dfd8be',
        alpha: 0.42,
        life: 0,
        maxLife: 0.4,
        kind: 'dot',
      });
    }
  }

  private updateMirewingFlight(e: EnemyEntity, dt: number): void {
    e.flyElapsed += dt;
    if (e.flyPhase === 'transit' || e.flyPhase === 'return' || e.flyPhase === 'forced-land') {
      const t = Math.min(1, e.flyElapsed / Math.max(0.01, e.flyDuration));
      e.x = e.flyStartX + (e.flyTargetX - e.flyStartX) * t;
      e.y = e.flyStartY + (e.flyTargetY - e.flyStartY) * t;
      if (e.flyPhase === 'forced-land') {
        e.flyHeight = Math.max(0, 1 - t);
        if (Math.random() < 0.7) {
          this.particles.push({
            x: e.x + (Math.random() - 0.5) * 18,
            y: e.y - 45 * e.flyHeight,
            vx: (Math.random() - 0.5) * 30,
            vy: 30,
            size: 3.5,
            color: '#4cf0b4',
            alpha: 0.8,
            life: 0,
            maxLife: 0.35,
            kind: 'dot',
          });
        }
      } else {
        e.flyHeight = e.flyPhase === 'return' ? Math.max(0, 1 - t * 0.9) : 1;
      }

      if (t >= 1) {
        if (e.flyPhase === 'transit') {
          e.flyPhase = 'orbit';
          e.flyOrbitCenterX = e.x;
          e.flyOrbitCenterY = e.y;
          e.flyOrbitAngle = 0;
          e.flyOrbitTimer = 0;
        } else {
          e.isFlying = false;
          e.flyPhase = 'ground';
          e.flyHeight = 0;
          e.x = ENEMY_ENTRY_X;
          e.y = getLaneY(e.lane);
          this.spawnRing(e.x, e.y, '#64d9a2', 46);
          this.spawnDust(e.x, e.y + 4, 7);
        }
      }
    } else if (e.flyPhase === 'orbit') {
      e.flyOrbitTimer += dt;
      e.flyOrbitAngle += dt * 3.6;
      e.x = e.flyOrbitCenterX + Math.cos(e.flyOrbitAngle) * 46;
      e.y = e.flyOrbitCenterY + Math.sin(e.flyOrbitAngle) * 26;
      if (e.flyOrbitTimer >= 1.55) {
        e.flyOrbitCount += 1;
        if (e.flyOrbitCount < 3) {
          const next = this.pickMirewingWaypoint(e.flyOrbitCount);
          this.startMirewingTransit(e, next.x, next.y, 'transit');
        } else {
          this.startMirewingTransit(e, ENEMY_ENTRY_X, getLaneY(e.lane), 'return');
        }
      }
    }
  }

  private updateHushcapTelegraph(e: EnemyEntity, dt: number): void {
    if (e.telegraphCooldown > 0) {
      e.telegraphCooldown -= dt;
      return;
    }
    if (!e.telegraphActive) {
      // Tactical Hushcap priority targeting (prefers carries/supports & higher-level targets)
      const target = selectHushcapPriorityTarget(e, this.defenders);
      if (target) {
        e.telegraphActive = true;
        e.telegraphProgress = 0;
        e.telegraphTargetUid = target.uid;
        e.clip = 'special';
        e.clipTime = 0;
        e.clipDuration = e.telegraphDuration;
      }
    } else {
      e.telegraphProgress += dt / e.telegraphDuration;
      if (e.telegraphProgress >= 1) {
        const target = this.defenders.find((d) => d.uid === e.telegraphTargetUid);
        if (target) {
          const duration = target.protectedByBarkshield ? 2.6 : 4.0;
          target.silenceTimer = Math.max(target.silenceTimer, duration);
          this.spawnRing(target.x, target.y - 24, '#b674f5', 60);
          this.spawnBurst(target.x, target.y - 28, '#d49eff', 12);
          this.addFloatingText(
            target.x,
            target.y - 56,
            `Silence ${duration.toFixed(1)}s`,
            '#d9a6ff',
            14
          );
        }
        e.telegraphActive = false;
        e.telegraphProgress = 0;
        e.telegraphCooldown = 6.2;
        e.telegraphTargetUid = null;
      }
    }
  }

  private damageDefender(
    def: DefenderEntity,
    rawDamage: number,
    attackerX: number,
    attackerY: number,
    attacker?: EnemyEntity
  ): void {
    const defRes = resolveDefensiveDamageMultiplier(
      def.protectedByBarkshield,
      def.willowWardTimer > 0
    );
    let dmg = rawDamage * defRes.mult;
    if (defRes.triggeredAegis && attacker) {
      this.recordSynergy('aegis_sanctuary', def.x, def.y);
    }
    if (def.protectedByBarkshield) {
      const tank = this.defenders.find(
        (d) =>
          d.id === 'barkshield' &&
          Math.abs(d.lane - def.lane) + Math.abs(d.col - def.col) <= 1
      );
      if (tank) {
        if (this.supportBeams.length >= 32) this.supportBeams.shift();
        this.supportBeams.push({
          x1: tank.x,
          y1: tank.y - 24,
          x2: def.x,
          y2: def.y - 24,
          life: 0,
          maxLife: 0.36,
          color: '#ffd666',
        });
      }
      const pctCut = Math.round((1 - defRes.mult) * 100);
      this.addFloatingText(def.x, def.y - 60, `-${pctCut}%`, '#ffd866', 11);
    }

    // Barkshield Thorn Retaliation: reflects melee damage scaled by level & Branch A!
    if (def.id === 'barkshield' && attacker && attacker.hp > 0) {
      const bm = getBranchModifiers(def.id, def.branch, def.level);
      const reflect = Math.round((10 + (def.level - 1) * 5) * bm.dmgMult);
      attacker.hp -= reflect;
      attacker.hitFlash = Math.max(attacker.hitFlash, 0.55);
      def.damageDealt += reflect;
      const hist = this.historicalPlantStats.get(def.id) ?? { count: 1, kills: 0, damage: 0 };
      hist.damage += reflect;
      this.historicalPlantStats.set(def.id, hist);
      this.onMastery?.('barkshield', 1);
      this.sound.playBarkReflect();
      this.spawnBurst(attacker.x - 10, attacker.y - 28, '#f0be59', 5);
      this.addFloatingText(attacker.x, attacker.y - 52, `${reflect}`, '#ffd478', 12);
      if (attacker.hp <= 0) {
        attacker.clip = 'death';
        attacker.clipTime = 0;
        attacker.clipDuration = 0.45;
        this.enemiesDefeated += 1;
        def.kills += 1;
        hist.kills += 1;
        this.historicalPlantStats.set(def.id, hist);
        if (attacker.isBoss) this.triggerAchievement('boss_slayer');
        this.spawnDeathExplosion(attacker);
      }
    }

    if (def.barrier > 0) {
      const absorbed = Math.min(def.barrier, dmg);
      def.barrier -= absorbed;
      dmg -= absorbed;
      this.spawnBurst(def.x + 8, def.y - 24, '#f8a8d2', 5);
    }
    def.hp -= dmg;
    def.hitFlash = 1;
    def.clip = 'hit';
    def.clipTime = 0;
    def.clipDuration = 0.25;
    this.spawnBurst((def.x + attackerX) / 2, (def.y + attackerY) / 2 - 22, '#e6d39c', 5);

    if (def.hp <= 0) {
      const idx = this.defenders.indexOf(def);
      if (idx !== -1) this.defenders.splice(idx, 1);
      this.defendersLost += 1;
      this.worldDirector.notifyDefenderLost();
      if (this.selectedPlantUid === def.uid) this.selectedPlantUid = null;
      this.spawnBurst(def.x, def.y - 18, DEFENDERS[def.id].accent, 18);
      this.recomputeBarkshieldAuras();
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      if (p.age > p.maxAge || p.x > LOGICAL_WIDTH + 80 || p.x < -60) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.kind === 'spore' && p.targetUid !== undefined) {
        const target = this.enemies.find((e) => e.uid === p.targetUid && e.hp > 0);
        if (target && target.isFlying) {
          const tx = target.x;
          const ty = target.y - 45 * target.flyHeight;
          const dx = tx - p.x;
          const dy = ty - p.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          const desiredVx = (dx / dist) * 500;
          const desiredVy = (dy / dist) * 500;
          // Smooth steering turn blend instead of instant direction snap
          const blend = Math.min(1, dt * 11);
          p.vx += (desiredVx - p.vx) * blend;
          p.vy += (desiredVy - p.vy) * blend;
          const spd = Math.max(1, Math.hypot(p.vx, p.vy));
          p.vx = (p.vx / spd) * 500;
          p.vy = (p.vy / spd) * 500;
        }
      } else if (p.kind === 'ember') {
        p.vy += 320 * dt;
      } else if (p.kind === 'spore' && p.targetUid === undefined) {
        p.vy += 190 * dt;
      }

      const prevX = p.x;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      // Keep ground-arcing orbs above the lane floor
      const laneFloorY = getLaneY(p.lane) - 8;
      if ((p.kind === 'ember' || (p.kind === 'spore' && p.targetUid === undefined)) && p.y > laneFloorY) {
        p.y = laneFloorY;
        p.vy *= -0.15;
      }
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > (p.kind === 'thorn' ? 8 : 10)) p.trail.shift();

      let hit = false;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;

        if (p.kind === 'spore' && p.targetUid === e.uid && e.isFlying) {
          const ey = e.y - 45 * e.flyHeight;
          if (Math.hypot(p.x - e.x, p.y - ey) < 42) {
            this.applyEnemyHit(e, p.damage, p.armorPierce, false, false, false, p.sourceUid);
            this.startMirewingTransit(e, ENEMY_ENTRY_X, getLaneY(e.lane), 'forced-land');
            e.forcedGroundExposureTimer = 3.2;
            this.groundedScouts += 1;
            if (this.groundedScouts >= 3) this.triggerAchievement('anti_air_ace');
            this.sound.playForceLand();
            this.spawnRing(e.x, ey, '#42f2aa', 56);
            this.spawnBurst(e.x, ey, '#7bffca', 14);
            this.addFloatingText(e.x, ey - 32, 'GROUNDED!', '#6ef7c5', 15);
            hit = true;
            break;
          }
        }

        // Swept X interval collision prevents fast lances tunneling through sprinters at 2x speed
        const hitX =
          Math.abs(p.x - e.x) < 34 ||
          (p.vx >= 0 && prevX <= e.x + 34 && p.x >= e.x - 34);
        if (!e.isFlying && e.lane === p.lane && hitX) {
          const srcDef =
            p.sourceUid !== undefined ? this.defenders.find((d) => d.uid === p.sourceUid) : undefined;
          const branchMod = srcDef
            ? getBranchModifiers(srcDef.id, srcDef.branch, srcDef.level)
            : getBranchModifiers('thornlance', undefined, 1);
          const inFlood = this.biome.stageId === 'sunken' && this.biome.phase === 'active';
          const syn = resolveProjectileSynergy(
            p.kind,
            e.slowTimer > 0,
            e.rootTimer > 0,
            (e.forcedGroundExposureTimer ?? 0) > 0,
            inFlood
          );
          for (const sid of syn.triggered) {
            if (sid !== 'steam_burst') {
              this.recordSynergy(sid, e.x, e.y);
            }
          }
          const effPierce = Math.min(0.95, p.armorPierce + branchMod.pierceBonus + syn.pierceBonus);
          const effSplash = Math.max(24, p.splashRadius + branchMod.splashBonus);

          if (p.kind === 'ember') {
            // Elemental Synergy Combo: Embercup + Slowed (Mosskeeper) = STEAM BURST (+35%)!
            const steamTrigger = syn.triggered.includes('steam_burst');
            const tremorBonus =
              this.stageEvent?.kind === 'volcanic_tremor'
                ? 1.1
                : this.stageEvent?.kind === 'phoenix_bloom'
                ? 1.15
                : 1;
            if (steamTrigger) {
              this.steamCombos += 1;
              this.synergyCounts.steam_burst = (this.synergyCounts.steam_burst ?? 0) + 1;
              this.totalSynergies += 1;
              this.recentSynergy = 'steam_burst';
              this.synergyToastTimer = 3.2;
              if (this.steamCombos >= 5) this.triggerAchievement('steam_alchemist');
              this.sound.playSteamBurst();
              this.spawnRing(p.x, getLaneY(p.lane) - 18, '#c6f8ff', effSplash * 0.96);
              this.spawnBurst(p.x, getLaneY(p.lane) - 26, '#e6fcff', 18);
              this.spawnSparks(p.x, getLaneY(p.lane) - 24, '#b8faff', 10);
              this.addFloatingText(p.x, getLaneY(p.lane) - 72, 'STEAM +35%!', '#a8f6ff', 17);
            } else {
              this.sound.playHit(true, false);
              this.spawnRing(p.x, getLaneY(p.lane) - 18, '#ff7d30', effSplash * 0.8);
              this.spawnBurst(p.x, getLaneY(p.lane) - 22, '#ffad42', 14);
              this.spawnSparks(p.x, getLaneY(p.lane) - 22, '#ffe08a', 8);
            }
            if (this.screenShakeEnabled) {
              this.shakeTimer = Math.max(this.shakeTimer, steamTrigger ? 0.16 : 0.1);
              this.shakeIntensity = Math.max(this.shakeIntensity, steamTrigger ? 4.2 : 2.8);
            }

            for (const target of this.enemies) {
              if (
                target.hp > 0 &&
                !target.isFlying &&
                target.lane === p.lane &&
                Math.abs(target.x - p.x) <= effSplash
              ) {
                const factor =
                  (target.uid === e.uid ? 1 : 0.68) * syn.dmgMult * tremorBonus;
                this.applyEnemyHit(
                  target,
                  p.damage * factor,
                  effPierce,
                  true,
                  false,
                  steamTrigger,
                  p.sourceUid
                );
              }
            }
          } else if (p.kind === 'bolt') {
            // Voltfern chain lightning (+ extra bounce from Conductive Storm synergy or Branch A!)
            const floodBonus = inFlood ? 1.25 : 1;
            this.sound.playChainBolt();
            this.applyEnemyHit(
              e,
              p.damage * syn.dmgMult * floodBonus,
              effPierce,
              false,
              false,
              false,
              p.sourceUid
            );
            this.spawnSparks(e.x, e.y - 26, '#fff299', 10);
            const hitSet = new Set<number>([e.uid]);
            let prevArcX = e.x;
            let prevArcY = e.y - 34;
            let hopDmg = p.damage * syn.dmgMult * floodBonus;
            const totalHops = 2 + syn.extraBounces + branchMod.extraChains;
            for (let hop = 0; hop < totalHops; hop++) {
              hopDmg *= 0.72;
              let best: EnemyEntity | null = null;
              let bestDist = 175;
              for (const cand of this.enemies) {
                if (cand.hp <= 0 || hitSet.has(cand.uid)) continue;
                const d = Math.hypot(cand.x - prevArcX, cand.y - 30 - prevArcY);
                if (d < bestDist) {
                  bestDist = d;
                  best = cand;
                }
              }
              if (!best) break;
              hitSet.add(best.uid);
              if (this.chainArcs.length < 24) {
                this.chainArcs.push({
                  x1: prevArcX,
                  y1: prevArcY,
                  x2: best.x,
                  y2: best.y - 34,
                  color: inFlood ? '#6bf8ff' : '#ffe45e',
                  life: 0,
                  maxLife: 0.28,
                  jagged: true,
                });
              }
              this.applyEnemyHit(best, hopDmg, effPierce, false, false, false, p.sourceUid);
              this.spawnSparks(best.x, best.y - 26, '#fff29c', 6);
              prevArcX = best.x;
              prevArcY = best.y - 34;
            }
          } else if (p.kind === 'solar') {
            // Sunspire ramping solar beam (+ Prism Canopy faster ramp if Bloomweaver is adjacent!)
            let rampMult = 1;
            if (srcDef) {
              const hasPrism = this.defenders.some(
                (ally) =>
                  ally.id === 'bloomweaver' &&
                  Math.abs(ally.lane - srcDef.lane) <= 1 &&
                  Math.abs(ally.col - srcDef.col) <= 1
              );
              const gain = hasPrism ? 2 : 1;
              if (srcDef.lastTargetUid === e.uid) {
                srcDef.focusStacks = Math.min(5, srcDef.focusStacks + gain);
                if (hasPrism && srcDef.focusStacks === 5) {
                  this.recordSynergy('prism_canopy', srcDef.x, srcDef.y);
                }
              } else {
                srcDef.lastTargetUid = e.uid;
                srcDef.focusStacks = 1;
              }
              rampMult = 1 + (srcDef.focusStacks - 1) * 0.15;
            }
            const bloomBonus = this.stageEvent?.kind === 'phoenix_bloom' ? 1.15 : 1;
            const lunarBonus =
              this.biome.stageId === 'moonveil' && isLaneInBiomeEffect(this.biome, p.lane)
                ? 1.2
                : 1;
            this.sound.playHit(false, true);
            this.applyEnemyHit(
              e,
              p.damage * rampMult * bloomBonus * lunarBonus * syn.dmgMult,
              effPierce,
              false,
              true,
              false,
              p.sourceUid
            );
            this.spawnRing(p.x, p.y, '#ffe478', 36 + (srcDef ? (srcDef.focusStacks - 1) * 5 : 0));
            this.spawnSparks(p.x, p.y, '#fff5b8', 10);
          } else if (p.kind === 'spore') {
            this.sound.playHit(false, false);
            this.applyEnemyHit(e, p.damage, effPierce, false, false, false, p.sourceUid);
            const flowBonus =
              this.biome.stageId === 'glasswater' || this.biome.stageId === 'sunken' ? 1.4 : 0;
            this.myceliumBeds.push({
              uid: this.uidCounter++,
              lane: p.lane,
              x: e.x,
              y: getLaneY(p.lane),
              radius: 78,
              remaining: 4.8 + branchMod.slowBonus + flowBonus,
              maxDuration: 4.8 + branchMod.slowBonus + flowBonus,
            });
            if (this.myceliumBeds.length > 14) this.myceliumBeds.shift();
            this.spawnBurst(e.x, e.y - 14, '#36d6a8', 10);
            this.spawnLeaves(e.x, e.y - 14, '#6cf2c6', 4);
          } else {
            const isPierce = e.armor >= 0.3 && effPierce >= 0.5;
            this.sound.playHit(false, isPierce);
            this.applyEnemyHit(e, p.damage * syn.dmgMult, effPierce, false, isPierce, false, p.sourceUid);
            // Mass-weighted knockback: titans resist pushback while light runners recoil cleanly
            const massKb = e.isBoss ? 0.08 : e.armor >= 0.3 ? 0.38 : 1.0;
            e.knockbackVel = Math.max(e.knockbackVel, 32 * massKb);
            if (isPierce) {
              this.spawnSparks(p.x, p.y, '#fff59c', 9);
              this.spawnRing(p.x, p.y, '#ffe878', 32);
            } else {
              this.spawnSparks(p.x, p.y, '#c8f573', 4);
              this.spawnLeaves(p.x, p.y, '#9be85c', 3);
            }
          }
          hit = true;
          break;
        }
      }

      if (hit) this.projectiles.splice(i, 1);
    }
  }

  private applyEnemyHit(
    e: EnemyEntity,
    rawDamage: number,
    armorPierce: number,
    isSplash: boolean,
    isPierce: boolean,
    isSteam: boolean,
    sourceUid?: number
  ): void {
    const effectiveArmor = e.armor * (1 - armorPierce);
    const guardMult = e.formationGuarded && armorPierce < 0.5 ? 0.8 : 1;
    let dmg = rawDamage * (1 - effectiveArmor) * guardMult;

    // Sootwarden forward ash wall shield absorbs incoming non-piercing hits
    if (e.shieldHp > 0) {
      const shieldShare = armorPierce >= 0.5 ? 0.5 : 1;
      const absorbed = Math.min(e.shieldHp, dmg * shieldShare);
      e.shieldHp -= absorbed;
      dmg -= absorbed;
      this.spawnSparks(e.x - 16, e.y - 30, '#ffb866', 5);
      if (e.shieldHp <= 0) {
        this.sound.playShieldBreak();
        if (this.worldDirector.recordArmorShatter()) {
          this.combatMomentsCount += 1;
          this.sound.playCombatMoment();
        }
        this.spawnRing(e.x - 10, e.y - 24, '#ffd080', 54);
        this.spawnSparks(e.x - 10, e.y - 28, '#ffe699', 14);
        this.addFloatingText(e.x, e.y - 68, 'SHIELD BROKEN!', '#ffd985', 14);
      }
    }

    e.hp -= dmg;
    e.hitFlash = 1;

    const srcDef =
      sourceUid !== undefined ? this.defenders.find((d) => d.uid === sourceUid) : undefined;
    if (srcDef) {
      srcDef.damageDealt += Math.round(dmg);
      const hist = this.historicalPlantStats.get(srcDef.id) ?? { count: 1, kills: 0, damage: 0 };
      hist.damage += Math.round(dmg);
      this.historicalPlantStats.set(srcDef.id, hist);
    }

    // Distinct armor-deflect crystal spark & metallic clink when non-piercing hit strikes armor/guard
    const armorResisted = (e.armor >= 0.3 || e.formationGuarded) && armorPierce < 0.5;
    if (armorResisted) {
      this.spawnSparks(e.x - 10, e.y - 26, '#d4a6ff', 5);
      this.sound.playArmorClink();
    }

    if (e.telegraphActive) {
      e.telegraphActive = false;
      e.telegraphProgress = 0;
      e.telegraphCooldown = 5.5;
      e.telegraphTargetUid = null;
      this.interrupts += 1;
      if (this.interrupts >= 2) this.triggerAchievement('swift_tactician');
      this.sound.playInterrupt();
      if (!this.reducedMotion) this.hitstopTimer = 0.03;
      this.spawnRing(e.x, e.y - 42, '#ffd966', 54);
      this.addFloatingText(e.x, e.y - 76, 'INTERRUPTED!', '#ffe380', 16);
    }

    const label = isPierce ? `${Math.round(dmg)}!` : `${Math.round(dmg)}`;
    this.addFloatingText(
      e.x + (Math.random() - 0.5) * 14,
      e.y - 50 * (e.isFlying ? 1.3 : 1),
      label,
      isSteam
        ? '#a6f9ff'
        : isSplash
        ? '#ffae52'
        : isPierce
        ? '#fff49c'
        : armorResisted
        ? '#d6a6ff'
        : '#f7f9e8',
      isSteam || isSplash || isPierce ? 17 : armorResisted ? 13 : 14
    );

    if (e.hp <= 0) {
      e.clip = 'death';
      e.clipTime = 0;
      e.clipDuration = 0.45;
      this.enemiesDefeated += 1;
      if (srcDef) {
        srcDef.kills += 1;
        const hist = this.historicalPlantStats.get(srcDef.id) ?? { count: 1, kills: 0, damage: 0 };
        hist.kills += 1;
        this.historicalPlantStats.set(srcDef.id, hist);
        this.onMastery?.(srcDef.id, 1);
      }
      if (e.isBoss) {
        this.triggerAchievement('boss_slayer');
        if (this.worldDirector.recordBossKilled(this.simTime)) {
          this.combatMomentsCount += 1;
          this.sound.playCombatMoment();
        }
      }
      if (e.id === 'shellmite') {
        this.spawnRing(e.x, e.y - 16, '#7cf7e4', 72);
        this.addFloatingText(e.x, e.y - 60, 'SHATTER!', '#8affed', 14);
      }
      const spec = ENEMIES[e.id];
      this.dewlight += spec.reward;
      this.dewCollected += spec.reward;
      this.sound.playEnemyDeath();
      if (this.worldDirector.recordEnemyKill(this.simTime, e.x <= ENEMY_BREACH_X + 68)) {
        this.combatMomentsCount += 1;
        this.sound.playCombatMoment();
      }
      this.spawnDeathExplosion(e);
      this.addFloatingText(e.x, e.y - 74, `+${spec.reward}`, '#72ecff', 15);
    } else if (e.clip !== 'attack' && e.clip !== 'special') {
      e.clip = 'hit';
      e.clipTime = 0;
      e.clipDuration = 0.18;
    }
  }

  private spawnDeathExplosion(e: EnemyEntity): void {
    const color =
      e.id === 'vesperion'
        ? '#7cf5ff'
        : e.id === 'pyrecolossus'
        ? '#ffd066'
        : e.id === 'shardback' || e.id === 'shellmite'
        ? '#be82ff'
        : e.id === 'rootmaw' || e.id === 'cinderimp'
        ? '#ff8c38'
        : e.id === 'hushcap' || e.id === 'sporehex'
        ? '#d988ff'
        : e.id === 'mirewing' || e.id === 'galewisp'
        ? '#6df5b8'
        : '#a58a66';
    this.spawnBurst(e.x, e.y - 26, color, e.isBoss ? 22 : 11);
    this.spawnSparks(e.x, e.y - 26, color, e.isBoss ? 14 : 6);
    if (e.id === 'greyling' || e.id === 'rootmaw' || e.id === 'mirewing') {
      this.spawnLeaves(e.x, e.y - 24, '#76b562', e.isBoss ? 8 : 4);
    }
    this.spawnRing(e.x, e.y - 6, color, e.isBoss ? 78 : 42);
    if (e.isBoss) {
      if (this.screenShakeEnabled) {
        this.shakeTimer = 0.4;
        this.shakeIntensity = 7.8;
      }
      if (!this.reducedMotion) this.hitstopTimer = 0.05;
    }
  }

  private updateDewDrops(dt: number): void {
    for (let i = this.dewDrops.length - 1; i >= 0; i--) {
      const d = this.dewDrops[i];
      if (d.collecting) {
        d.collectProgress += dt * 3.2;
        const t = Math.min(1, d.collectProgress);
        const ease = 1 - Math.pow(1 - t, 3);
        d.x = d.collectStartX + (290 - d.collectStartX) * ease;
        d.y = d.collectStartY + (34 - d.collectStartY) * ease;
        if (t >= 1) this.dewDrops.splice(i, 1);
        continue;
      }

      d.age += dt;
      if (d.age < 0.75) {
        const t = d.age / 0.75;
        d.y = d.startY + (d.targetY - d.startY) * (1 - Math.pow(1 - t, 2));
      } else {
        d.y = d.targetY + Math.sin((d.age - 0.75) * 3.2) * 4.5;
      }
      if (d.age >= d.maxAge) this.dewDrops.splice(i, 1);
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.kind === 'ring') p.size += p.vx * dt;
      else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 90 * dt;
      }
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.life += dt;
      f.y += f.vy * dt;
      if (f.life >= f.maxLife) this.floatingTexts.splice(i, 1);
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    const cap = this.reducedMotion ? 90 : 220;
    const actualCount = this.reducedMotion ? Math.max(2, Math.floor(count * 0.4)) : count;
    for (let i = 0; i < actualCount; i++) {
      if (this.particles.length >= cap) this.particles.shift();
      const ang = (Math.PI * 2 * i) / actualCount + (Math.random() - 0.5) * 0.45;
      const spd = 48 + Math.random() * 125;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        size: 3 + Math.random() * 4.4,
        color,
        alpha: 1,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.38,
        kind: 'dot',
      });
    }
  }

  private spawnSparks(x: number, y: number, color: string, count: number): void {
    const cap = this.reducedMotion ? 90 : 220;
    const actualCount = this.reducedMotion ? Math.max(2, Math.floor(count * 0.45)) : count;
    for (let i = 0; i < actualCount; i++) {
      if (this.particles.length >= cap) this.particles.shift();
      const ang = (Math.PI * 2 * i) / actualCount + (Math.random() - 0.5) * 0.55;
      const spd = 95 + Math.random() * 165;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        size: 3.2 + Math.random() * 2.8,
        color,
        alpha: 0.95,
        life: 0,
        maxLife: 0.22 + Math.random() * 0.18,
        kind: 'spark',
      });
    }
  }

  private spawnLeaves(x: number, y: number, color: string, count: number): void {
    const cap = this.reducedMotion ? 90 : 220;
    const actualCount = this.reducedMotion ? Math.max(1, Math.floor(count * 0.4)) : count;
    for (let i = 0; i < actualCount; i++) {
      if (this.particles.length >= cap) this.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 80;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 42,
        size: 3.5 + Math.random() * 2.6,
        color,
        alpha: 0.88,
        life: 0,
        maxLife: 0.52 + Math.random() * 0.34,
        kind: 'leaf',
      });
    }
  }

  private spawnRing(x: number, y: number, color: string, targetRadius: number): void {
    const cap = this.reducedMotion ? 90 : 220;
    if (this.particles.length >= cap) this.particles.shift();
    this.particles.push({
      x,
      y,
      vx: targetRadius * 2.5,
      vy: 0,
      size: 10,
      color,
      alpha: 0.85,
      life: 0,
      maxLife: 0.44,
      kind: 'ring',
    });
  }

  private addFloatingText(x: number, y: number, text: string, color: string, size = 15): void {
    if (this.floatingTexts.length >= 48) this.floatingTexts.shift();
    this.floatingTexts.push({
      x,
      y,
      vy: -38,
      text,
      color,
      life: 0,
      maxLife: 0.96,
      size,
    });
  }

  private emitSnapshot(): void {
    const waveTotal = Math.max(1, this.scheduledSpawns.length);
    const waveSpawned = this.scheduledSpawns.filter((s) => s.spawned).length;
    const progress = this.inPrep
      ? 0
      : Math.min(1, (this.waveIndex + waveSpawned / waveTotal) / this.stage.waves.length);

    let hintKey: GameSnapshot['hintKey'] = 'open';
    if (this.shovelMode) hintKey = 'shovel';
    else if (this.dewDrops.some((d) => !d.collecting)) hintKey = 'dew';
    else if (this.enemies.some((e) => e.hp > 0 && e.telegraphActive)) hintKey = 'hushcap';
    else if (this.enemies.some((e) => e.hp > 0 && e.isFlying)) hintKey = 'mirewing';

    let selectedPlant: GameSnapshot['selectedPlant'] = null;
    if (this.selectedPlantUid !== null) {
      const def = this.defenders.find((d) => d.uid === this.selectedPlantUid);
      if (def) {
        const upgradeCost = this.getUpgradeCost(def);
        const screen = this.logicalToClient(def.x, def.y - 96);
        selectedPlant = {
          uid: def.uid,
          id: def.id,
          level: def.level,
          branch: def.branch,
          upgradeCost,
          sellValue: Math.floor(def.totalInvested * 0.6),
          screenX: screen.x,
          screenY: screen.y,
          canUpgrade: def.level < 3 && this.dewlight >= upgradeCost,
          kills: def.kills,
          damageDealt: Math.round(def.damageDealt),
        };
      }
    }

    const activeBoss = this.enemies.find((e) => e.hp > 0 && e.isBoss);
    const bossEncounter = activeBoss ? BOSS_ENCOUNTERS[activeBoss.id] : undefined;
    const bossPhaseDef =
      activeBoss && bossEncounter ? bossEncounter.phases[activeBoss.bossPhase - 1] : undefined;
    const boss: BossHudState | null = activeBoss
      ? {
          id: activeBoss.id,
          name: ENEMIES[activeBoss.id].name,
          hp: Math.max(0, Math.round(activeBoss.hp)),
          maxHp: activeBoss.maxHp,
          phase: activeBoss.bossPhase,
          phaseLabel: bossPhaseDef?.label,
          weaknessHint: bossEncounter?.weaknessHint,
          armorPct: Math.round(activeBoss.armor * 100),
          roaring: activeBoss.bossRoarTimer > 0,
        }
      : null;

    this.onSnapshot({
      phase: this.phase,
      mode: this.mode,
      stageIndex: this.stageIndex,
      stageName: this.stage.name,
      stageSubtitle: this.stage.subtitle,
      dewlight: this.dewlight,
      hearts: this.hearts,
      maxHearts: this.maxHearts,
      waveIndex: this.waveIndex,
      totalWaves: this.mode === 'endless' ? Math.max(this.waveIndex + 1, this.stage.waves.length) : this.stage.waves.length,
      waveProgress: progress,
      prepRemaining: this.prepRemaining,
      inPrep: this.inPrep,
      selectedDefender: this.selectedDefender,
      shovelMode: this.shovelMode,
      cooldowns: { ...this.cooldowns },
      speedMultiplier: this.speedMultiplier,
      simTime: this.simTime,
      enemiesRemaining: this.enemies.filter((e) => e.hp > 0).length,
      defendersCount: this.defenders.length,
      enemiesDefeated: this.enemiesDefeated,
      dewCollected: this.dewCollected,
      steamCombos: this.steamCombos,
      groundedScouts: this.groundedScouts,
      interrupts: this.interrupts,
      canSendWaveEarly: this.phase === 'PLAYING' && this.inPrep && this.prepRemaining > 0.5,
      hintKey,
      tutorialStep: this.tutorialStep,
      boss,
      stageEvent: this.stageEvent ? { ...this.stageEvent } : null,
      selectedPlant,
      activeChallenges: { ...this.challenges },
      recentAchievement: this.recentAchievement,
      difficulty: this.difficulty,
      biomeStatus: {
        stageId: this.biome.stageId,
        phase: this.biome.phase,
        activeLanes: [...this.biome.activeLanes],
        remaining: Math.max(
          0,
          this.biome.stageId === 'courtyard' ? this.biome.timer : this.biome.cycleTimer
        ),
      },
      objectives: this.objectives.map((o) => ({ ...o })),
      directorTag: this.directorTag,
      totalSynergies: this.totalSynergies,
      recentSynergy: this.recentSynergy,
      runSummary: this.runSummary,
      combatMoment: this.worldDirector.combatMoment
        ? {
            id: this.worldDirector.combatMoment.id,
            title: this.worldDirector.combatMoment.title,
            detail: this.worldDirector.combatMoment.detail,
            color: this.worldDirector.combatMoment.color,
          }
        : null,
      livingWorld: {
        activeCount: this.worldDirector.activeEvents.length,
        eagleSpawned: this.worldDirector.getStats().eagleSpawned,
        eagleClaimed: this.worldDirector.getStats().eagleClaimed,
        claimedCount: this.worldDirector.getStats().claimedCount,
        dewEarned: this.worldDirector.getStats().dewEarned,
        hoveringInteractive: this.hoveringInteractive,
      },
    });
  }

  // ==================== RENDERING ====================
  private getBlurredBg(stageId: string, bgImg: HTMLImageElement, viewW: number, viewH: number): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const key = `${stageId}:${Math.round(viewW)}x${Math.round(viewH)}`;
    if (this.blurredBgCanvas && this.blurredBgKey === key) return this.blurredBgCanvas;
    const off = document.createElement('canvas');
    off.width = Math.max(1, Math.round(viewW * 0.5));
    off.height = Math.max(1, Math.round(viewH * 0.5));
    const octx = off.getContext('2d');
    if (!octx) return null;
    const coverScale = Math.max(off.width / LOGICAL_WIDTH, off.height / LOGICAL_HEIGHT);
    const cw = LOGICAL_WIDTH * coverScale;
    const ch = LOGICAL_HEIGHT * coverScale;
    octx.filter = 'blur(8px)';
    octx.globalAlpha = 0.44;
    octx.drawImage(bgImg, (off.width - cw) / 2, (off.height - ch) / 2, cw, ch);
    this.blurredBgCanvas = off;
    this.blurredBgKey = key;
    return off;
  }

  private render(): void {
    const ctx = this.ctx;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const viewW = this.canvas.width / dpr;
    const viewH = this.canvas.height / dpr;
    ctx.fillStyle = '#0e1b16';
    ctx.fillRect(0, 0, viewW, viewH);

    const bgImg = this.stageImages[this.stage.id];
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const cached = this.getBlurredBg(this.stage.id, bgImg, viewW, viewH);
      if (cached) {
        ctx.drawImage(cached, 0, 0, viewW, viewH);
      }
    }

    let sx = 0;
    let sy = 0;
    if (this.shakeTimer > 0) {
      sx = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      sy = (Math.random() - 0.5) * 2 * this.shakeIntensity;
    }
    ctx.translate(this.viewOffsetX + sx, this.viewOffsetY + sy);
    ctx.scale(this.viewScale, this.viewScale);

    ctx.beginPath();
    ctx.rect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.clip();

    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      // Subtle 3D background parallax shift (slightly zoomed so edges never show)
      ctx.save();
      const px = -this.parallaxX * 10;
      const py = -this.parallaxY * 5;
      ctx.drawImage(bgImg, -14 + px, -8 + py, LOGICAL_WIDTH + 28, LOGICAL_HEIGHT + 16);
      ctx.restore();
    } else {
      ctx.fillStyle = '#1d3a2c';
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }

    this.renderAtmosphereOverlay(ctx);
    this.renderEnvironmentLife(ctx);
    this.renderHeartSanctuary(ctx);

    if (this.phase !== 'TITLE_MENU') {
      this.renderLaneSightline(ctx);
      renderBiomeOverlay(ctx, this.biome, this.simTime);
      this.renderPlantingRings(ctx);
      this.renderGroundCracks(ctx);
      this.renderSynergyTethers(ctx);
      this.renderMyceliumBeds(ctx);
      this.renderRelics(ctx);
      this.renderLaneThreats(ctx);
      renderWorldEventsLayer(ctx, this.worldDirector, this.simTime, 'back');
      this.renderAfterImages(ctx);
      this.renderEntities(ctx);
      this.renderSupportBeams(ctx);
      this.renderChainArcs(ctx);
      this.renderProjectiles(ctx);
      this.renderDewDrops(ctx);
      renderWorldEventsLayer(ctx, this.worldDirector, this.simTime, 'front');
      this.renderParticles(ctx);
      this.renderFloatingTexts(ctx);
      this.renderWaveBanner(ctx);
    } else {
      this.renderTitleShowcase(ctx);
    }

    this.renderAmbientMotes(ctx);
    this.renderForegroundDepthLayer(ctx);
    ctx.restore();
  }

  private getEnvContext(): EnvRenderContext {
    return {
      stage: this.stage,
      demoTime: this.demoTime,
      parallaxX: this.parallaxX,
      parallaxY: this.parallaxY,
      stageEvent: this.stageEvent,
      ambientMotes: this.ambientMotes,
      logicalWidth: LOGICAL_WIDTH,
      logicalHeight: LOGICAL_HEIGHT,
      getLaneY,
    };
  }

  private renderEnvironmentLife(ctx: CanvasRenderingContext2D): void {
    renderEnvLife(ctx, this.getEnvContext());
  }

  private renderForegroundDepthLayer(ctx: CanvasRenderingContext2D): void {
    renderEnvForegroundDepth(ctx, this.getEnvContext());
  }

  private renderAtmosphereOverlay(ctx: CanvasRenderingContext2D): void {
    renderEnvAtmosphereOverlay(ctx, this.getEnvContext());
  }

  private renderHeartSanctuary(ctx: CanvasRenderingContext2D): void {
    const pulse = 0.5 + 0.5 * Math.sin(this.demoTime * 2.6);
    const active = this.hearts > 0;
    const x = HEART_X;
    const y = 408;

    ctx.save();
    const glow = ctx.createRadialGradient(x, y, 8, x, y, 60 + pulse * 10);
    glow.addColorStop(0, active ? 'rgba(120, 255, 224, 0.55)' : 'rgba(255, 90, 90, 0.25)');
    glow.addColorStop(1, 'rgba(120, 255, 224, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 70, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = active ? 'rgba(170, 255, 232, 0.5)' : 'rgba(255, 140, 140, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y + 36, 32, 11, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.translate(x, y + Math.sin(this.demoTime * 2.1) * 5);
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(18, -6);
    ctx.lineTo(0, 22);
    ctx.lineTo(-18, -6);
    ctx.closePath();
    ctx.fillStyle = active ? '#7ef7d6' : '#8a5252';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = active ? '#ecfff9' : '#d89b9b';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(8, -6);
    ctx.lineTo(0, 10);
    ctx.lineTo(-8, -6);
    ctx.closePath();
    ctx.fillStyle = active ? 'rgba(255,255,255,0.72)' : 'rgba(255,200,200,0.3)';
    ctx.fill();
    ctx.restore();
  }

  private renderRelics(ctx: CanvasRenderingContext2D): void {
    for (const r of this.relics) {
      if (r.state === 'spent') continue;
      ctx.save();
      ctx.translate(r.x, r.y);
      const scale = r.state === 'sweeping' ? 1.35 : 0.92 + Math.sin(r.pulse) * 0.08;
      const glow = ctx.createRadialGradient(0, -8, 2, 0, -8, r.state === 'sweeping' ? 48 : 26);
      glow.addColorStop(0, 'rgba(110, 255, 195, 0.72)');
      glow.addColorStop(1, 'rgba(50, 200, 140, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -8, r.state === 'sweeping' ? 50 : 28, 0, Math.PI * 2);
      ctx.fill();

      ctx.scale(scale, scale);
      ctx.fillStyle = '#4beea6';
      ctx.strokeStyle = '#e7fff3';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(14, -8);
      ctx.lineTo(-4, -19);
      ctx.lineTo(-12, -8);
      ctx.lineTo(-4, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderGroundCracks(ctx: CanvasRenderingContext2D): void {
    renderVfxGroundCracks(ctx, this.groundCracks);
  }

  private renderAfterImages(ctx: CanvasRenderingContext2D): void {
    renderVfxAfterImages(ctx, this.afterImages, this.spriteImages);
  }

  private renderLaneSightline(ctx: CanvasRenderingContext2D): void {
    if (!this.hoverCell || !this.selectedDefender || this.shovelMode) return;
    if (
      this.selectedDefender !== 'thornlance' &&
      this.selectedDefender !== 'embercup' &&
      this.selectedDefender !== 'mosskeeper' &&
      this.selectedDefender !== 'voltfern' &&
      this.selectedDefender !== 'sunspire'
    ) {
      return;
    }
    const pos = getCellPos(this.hoverCell.lane, this.hoverCell.col);
    const color =
      this.selectedDefender === 'embercup'
        ? 'rgba(255, 140, 72, 0.28)'
        : this.selectedDefender === 'mosskeeper'
        ? 'rgba(62, 232, 188, 0.28)'
        : this.selectedDefender === 'voltfern'
        ? 'rgba(255, 224, 78, 0.34)'
        : this.selectedDefender === 'sunspire'
        ? 'rgba(255, 198, 72, 0.36)'
        : 'rgba(175, 248, 120, 0.3)';
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(pos.x + 36, pos.y - 12);
    ctx.lineTo(ENEMY_ENTRY_X + 20, pos.y - 12);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private getBiomeShadowRgb(): string {
    switch (this.stage.ambientType) {
      case 'mist':
        return '10, 24, 34';
      case 'ember':
        return '28, 12, 8';
      case 'lunar':
        return '10, 14, 34';
      case 'aqua':
        return '6, 26, 24';
      case 'ash':
        return '24, 12, 20';
      default:
        return '8, 22, 12';
    }
  }

  private renderPlantingRings(ctx: CanvasRenderingContext2D): void {
    const canPlant = Boolean(this.selectedDefender && !this.shovelMode);
    const shadowRgb = this.getBiomeShadowRgb();
    const isAuraPreview =
      canPlant &&
      this.hoverCell &&
      (this.selectedDefender === 'barkshield' ||
        this.selectedDefender === 'bloomweaver' ||
        this.selectedDefender === 'willowward');

    for (let lane = 0; lane < LANES; lane++) {
      for (let col = 0; col < COLS; col++) {
        const pos = getCellPos(lane, col);
        const depth = getLaneScale(lane);
        const plant = this.defenders.find((d) => d.lane === lane && d.col === col);
        const occupied = Boolean(plant);
        const isHover =
          this.hoverCell && this.hoverCell.lane === lane && this.hoverCell.col === col;
        const isSelectedPlant = plant && plant.uid === this.selectedPlantUid;

        let auraHighlight = false;
        if (isAuraPreview && this.hoverCell && !isHover) {
          if (this.selectedDefender === 'barkshield') {
            auraHighlight =
              Math.abs(lane - this.hoverCell.lane) + Math.abs(col - this.hoverCell.col) === 1;
          } else if (
            this.selectedDefender === 'bloomweaver' ||
            this.selectedDefender === 'willowward'
          ) {
            auraHighlight =
              Math.abs(lane - this.hoverCell.lane) <= 1 &&
              Math.abs(col - this.hoverCell.col) <= 1;
          }
        }

        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.scale(depth, depth);

        // Subtle biome-tinted recessed stone lip beneath each ring
        ctx.beginPath();
        ctx.ellipse(0, 3.8, 39, 16, 0, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${shadowRgb}, 0.2)`;
        ctx.fill();

        ctx.beginPath();
        ctx.ellipse(0, 0, 38, 16, 0, 0, Math.PI * 2);

        if (isSelectedPlant) {
          ctx.fillStyle = 'rgba(255, 224, 102, 0.28)';
          ctx.strokeStyle = '#ffe270';
          ctx.lineWidth = 2.8;
        } else if (isHover && this.shovelMode && occupied) {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.34)';
          ctx.strokeStyle = '#fca5a5';
          ctx.lineWidth = 2.6;
        } else if (isHover && canPlant && !occupied) {
          const affordable =
            this.selectedDefender &&
            this.dewlight >= DEFENDERS[this.selectedDefender].cost &&
            this.cooldowns[this.selectedDefender] <= 0;
          ctx.fillStyle = affordable
            ? 'rgba(134, 247, 172, 0.3)'
            : 'rgba(255, 130, 110, 0.24)';
          ctx.strokeStyle = affordable ? '#d9ffea' : '#ffb8ac';
          ctx.lineWidth = 2.5;
        } else if (auraHighlight) {
          ctx.fillStyle =
            this.selectedDefender === 'barkshield'
              ? 'rgba(244, 198, 92, 0.24)'
              : 'rgba(244, 128, 194, 0.24)';
          ctx.strokeStyle =
            this.selectedDefender === 'barkshield' ? '#f7d378' : '#f7a6d2';
          ctx.lineWidth = 2.2;
        } else {
          ctx.fillStyle = occupied
            ? 'rgba(170, 232, 192, 0.09)'
            : canPlant
            ? 'rgba(225, 248, 228, 0.1)'
            : 'rgba(225, 245, 228, 0.045)';
          ctx.strokeStyle = occupied
            ? 'rgba(195, 242, 206, 0.28)'
            : canPlant
            ? 'rgba(225, 250, 226, 0.42)'
            : 'rgba(220, 240, 218, 0.26)';
          ctx.lineWidth = canPlant ? 1.5 : 1.15;
        }
        ctx.fill();
        ctx.stroke();

        if (!occupied) {
          ctx.beginPath();
          ctx.ellipse(0, 0, 27, 10, 0, 0, Math.PI * 2);
          ctx.strokeStyle = canPlant
            ? 'rgba(255, 255, 255, 0.2)'
            : 'rgba(255, 255, 255, 0.1)';
          ctx.lineWidth = 0.9;
          ctx.stroke();

          ctx.strokeStyle = canPlant
            ? 'rgba(232, 252, 224, 0.42)'
            : 'rgba(226, 244, 218, 0.22)';
          ctx.lineWidth = 1.05;
          ctx.beginPath();
          ctx.moveTo(0, -3.5);
          ctx.quadraticCurveTo(5.5, -0.8, 0, 3.5);
          ctx.quadraticCurveTo(-5.5, -0.8, 0, -3.5);
          ctx.stroke();
        }

        if (isHover && canPlant && !occupied && this.selectedDefender) {
          const img = this.spriteImages[this.selectedDefender];
          if (img && img.complete) {
            ctx.globalAlpha = 0.55;
            ctx.drawImage(img, -46, -78, 92, 92);
          }
        }
        ctx.restore();
      }
    }
  }

  private renderSynergyTethers(ctx: CanvasRenderingContext2D): void {
    const tanks = this.defenders.filter((d) => d.id === 'barkshield');
    if (tanks.length === 0) return;

    ctx.save();
    for (const tank of tanks) {
      for (const ally of this.defenders) {
        if (ally.uid === tank.uid) continue;
        if (Math.abs(ally.lane - tank.lane) + Math.abs(ally.col - tank.col) <= 1) {
          const pulse = 0.32 + 0.22 * Math.sin(this.demoTime * 3.8 + ally.uid);
          ctx.strokeStyle = `rgba(244, 198, 92, ${pulse})`;
          ctx.lineWidth = 2.2;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(tank.x, tank.y - 2);
          ctx.lineTo(ally.x, ally.y - 2);
          ctx.stroke();
        }
      }
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  private renderSupportBeams(ctx: CanvasRenderingContext2D): void {
    renderVfxSupportBeams(ctx, this.supportBeams);
  }

  private renderChainArcs(ctx: CanvasRenderingContext2D): void {
    renderVfxChainArcs(ctx, this.chainArcs, this.demoTime);
  }

  private renderLaneThreats(ctx: CanvasRenderingContext2D): void {
    if (this.laneThreats.length === 0) return;
    const seen = new Set<number>();
    for (const th of this.laneThreats) {
      if (seen.has(th.lane)) continue;
      seen.add(th.lane);
      const y = getLaneY(th.lane) - 18;
      const pulse = 0.55 + 0.45 * Math.sin(this.demoTime * 8);
      const color =
        th.enemyId === 'pyrecolossus'
          ? '#ffd066'
          : th.enemyId === 'vesperion'
          ? '#7cf5ff'
          : th.enemyId === 'rootmaw' || th.enemyId === 'cinderimp'
          ? '#ff8636'
          : th.enemyId === 'shardback' || th.enemyId === 'shellmite'
          ? '#bc7cff'
          : th.enemyId === 'mirewing' || th.enemyId === 'galewisp'
          ? '#4df0c0'
          : th.enemyId === 'hushcap' || th.enemyId === 'sporehex'
          ? '#d682ff'
          : th.enemyId === 'sootwarden'
          ? '#ffa35c'
          : '#ffcb6b';

      ctx.save();
      ctx.translate(1240, y);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = color;
      ctx.strokeStyle = '#101814';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(6, -13);
      ctx.lineTo(0, 0);
      ctx.lineTo(6, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderMyceliumBeds(ctx: CanvasRenderingContext2D): void {
    for (const bed of this.myceliumBeds) {
      const alpha = Math.min(1, bed.remaining / 1.2) * 0.62;
      ctx.save();
      ctx.translate(bed.x, bed.y + 4);
      const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, bed.radius);
      grad.addColorStop(0, `rgba(28, 210, 165, ${alpha})`);
      grad.addColorStop(0.65, `rgba(18, 160, 130, ${alpha * 0.55})`);
      grad.addColorStop(1, 'rgba(18, 160, 130, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, bed.radius, 25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(110, 255, 212, ${alpha * 0.72})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderEntities(ctx: CanvasRenderingContext2D): void {
    type DrawItem = { y: number; draw: () => void };
    const queue: DrawItem[] = [];
    for (const def of this.defenders) queue.push({ y: def.y, draw: () => this.drawDefender(ctx, def) });
    for (const e of this.enemies) {
      queue.push({ y: e.isFlying ? e.y + 200 : e.y, draw: () => this.drawEnemy(ctx, e) });
    }
    queue.sort((a, b) => a.y - b.y);
    for (const item of queue) item.draw();
  }

  private drawDefender(ctx: CanvasRenderingContext2D, def: DefenderEntity): void {
    const img = this.spriteImages[def.id];
    const s = getLaneScale(def.lane);

    ctx.save();

    // Upgraded Level Halo (Lv.2 gold, Lv.3 radiant amber-cyan)
    if (def.level > 1) {
      ctx.strokeStyle = def.level === 3 ? '#7cf7ff' : '#ffd866';
      ctx.lineWidth = 2.6 * s;
      ctx.beginPath();
      ctx.ellipse(def.x, def.y + 3 * s, 41 * s, 18 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (def.protectedByBarkshield) {
      ctx.strokeStyle = 'rgba(244, 198, 92, 0.85)';
      ctx.lineWidth = 2.2 * s;
      ctx.beginPath();
      ctx.ellipse(def.x, def.y + 2 * s, 37 * s, 15 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (def.buffTimer > 0 && def.id !== 'dewbell') {
      ctx.strokeStyle = 'rgba(244, 128, 194, 0.82)';
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.ellipse(def.x, def.y + 1 * s, 34 * s, 13 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (def.willowWardTimer > 0) {
      ctx.strokeStyle = 'rgba(77, 235, 185, 0.86)';
      ctx.lineWidth = 2.2 * s;
      ctx.beginPath();
      ctx.ellipse(def.x, def.y + 4 * s, 43 * s, 19 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    if (img) {
      const isAlert =
        def.id !== 'dewbell' &&
        this.enemies.some(
          (e) =>
            e.hp > 0 &&
            (def.id === 'mosskeeper'
              ? e.isFlying || (e.lane === def.lane && e.x > def.x - 40 && e.x < def.x + 680)
              : e.lane === def.lane && e.x > def.x - 40 && e.x < def.x + 640)
        );
      const isCritical = def.hp / Math.max(1, def.maxHp) < 0.35;
      drawArticulatedDefender(
        ctx,
        def.id,
        img,
        def.x,
        def.y,
        s,
        def.clip,
        def.clipTime,
        def.clipDuration,
        this.simTime,
        def.uid,
        def.silenceTimer > 0,
        def.level,
        def.recoil,
        def.chargeGlow,
        def.hitFlash,
        isAlert,
        isCritical,
        this.getBiomeShadowRgb()
      );
    }

    // Dewbell swelling crown drop charge visual
    if (def.id === 'dewbell') {
      const charge = def.chargeGlow;
      if (charge > 0.25) {
        ctx.save();
        const r = (3 + charge * 5.2) * s;
        // Clamp crown droplet cleanly below top defender card tray even on lane 0!
        const crownY = Math.max(152, def.y - 58 * s);
        ctx.fillStyle = `rgba(110, 245, 255, ${0.4 + charge * 0.55})`;
        ctx.beginPath();
        ctx.arc(def.x, crownY, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      const secs = Math.ceil(Math.max(0, def.produceTimer));
      const bw = 40 * s;
      ctx.save();
      ctx.fillStyle = 'rgba(12, 32, 36, 0.78)';
      ctx.fillRect(def.x - bw / 2, def.y + 12 * s, bw, 5 * s);
      ctx.fillStyle = '#38d9f5';
      ctx.fillRect(def.x - bw / 2, def.y + 12 * s, bw * charge, 5 * s);
      ctx.fillStyle = '#e7fbff';
      ctx.font = `700 ${Math.round(10 * s)}px DM Sans, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`${secs}s`, def.x, def.y + 27 * s);
      ctx.restore();
    }

    // Golden star pips for Lv.2 / Lv.3
    if (def.level > 1) {
      ctx.save();
      for (let i = 0; i < def.level; i++) {
        const px = def.x + (i - (def.level - 1) / 2) * 10 * s;
        ctx.fillStyle = def.level === 3 ? '#7cf7ff' : '#ffd866';
        ctx.strokeStyle = '#1b261e';
        ctx.lineWidth = 1.2 * s;
        ctx.beginPath();
        ctx.arc(px, def.y - 84 * s, 3.6 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    if (def.silenceTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#d38eff';
      ctx.lineWidth = 2.6 * s;
      ctx.beginPath();
      ctx.arc(def.x, def.y - 68 * s, 13 * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#f2dcff';
      ctx.font = `700 ${Math.round(10 * s)}px DM Sans, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`${def.silenceTimer.toFixed(1)}`, def.x, def.y - 64 * s);
      ctx.restore();
    }

    if (def.hp < def.maxHp || def.barrier > 0) {
      const w = 50 * s;
      const bx = def.x - w / 2;
      const by = def.y - 77 * s;
      ctx.fillStyle = 'rgba(8, 16, 12, 0.78)';
      ctx.fillRect(bx, by, w, 6.5 * s);
      ctx.fillStyle = def.hp / def.maxHp > 0.45 ? '#5be08a' : '#f0715d';
      ctx.fillRect(bx, by, w * Math.max(0, def.hp / def.maxHp), 6.5 * s);
      if (def.barrier > 0) {
        ctx.fillStyle = '#f9b7e2';
        ctx.fillRect(bx, by - 3.5 * s, w * Math.min(1, def.barrier / 80), 2.8 * s);
      }
    }
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity): void {
    const img = this.spriteImages[e.id];
    const spec = ENEMIES[e.id];
    const s = getLaneScale(e.lane);
    const lift = e.isFlying ? 48 * e.flyHeight * s : 0;

    ctx.save();

    // Mirewing dashed flight path preview + altitude tether
    if (e.isFlying && e.hp > 0) {
      ctx.strokeStyle = 'rgba(130, 240, 210, 0.28)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y + 2 * s);
      ctx.lineTo(e.x, e.y - lift + 10 * s);
      ctx.stroke();
      if (e.flyPhase === 'transit' || e.flyPhase === 'return' || e.flyPhase === 'forced-land') {
        ctx.strokeStyle =
          e.flyPhase === 'forced-land'
            ? 'rgba(88, 255, 192, 0.55)'
            : 'rgba(190, 245, 225, 0.25)';
        ctx.beginPath();
        ctx.moveTo(e.x, e.y - lift);
        ctx.lineTo(e.flyTargetX, e.flyTargetY);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    if (e.slowTimer > 0 && e.hp > 0) {
      ctx.strokeStyle = 'rgba(62, 232, 188, 0.85)';
      ctx.lineWidth = 2.4 * s;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 4 * s, 30 * s, 11 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (e.rootTimer > 0 && e.hp > 0) {
      ctx.strokeStyle = '#a6ff4d';
      ctx.lineWidth = 3.2 * s;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 2 * s, 34 * s, 13 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    if (img) {
      const spawnAge = this.simTime - (e.spawnTime ?? -10);
      const biomeSlowAnim =
        this.biome.stageId === 'glasswater' && isLaneInBiomeEffect(this.biome, e.lane)
          ? 0.82
          : this.biome.stageId === 'sunken' && this.biome.phase === 'active'
          ? e.armor >= 0.25
            ? 0.72
            : 0.84
          : 1;
      const moveSpeedMult =
        DIFFICULTY_TIERS[this.difficulty].enemySpeedMult *
        biomeSlowAnim *
        (this.challenges.swiftSwarm ? 1.18 : 1) *
        (e.packBonus ? 1.18 : 1) *
        (this.stageEvent?.lane === e.lane
          ? this.stageEvent.kind === 'mist_veil'
            ? 0.88
            : this.stageEvent.kind === 'tidal_surge'
            ? 0.82
            : 1
          : 1);
      drawArticulatedEnemy(
        ctx,
        e.id,
        img,
        e.x,
        e.y,
        s,
        e.clip,
        e.clipTime,
        e.clipDuration,
        this.simTime,
        e.uid,
        spec.scale,
        e.isFlying,
        e.flyHeight,
        e.slowTimer > 0,
        e.bankAngle,
        e.hitFlash,
        e.bossPhase,
        e.formationGuarded,
        e.packBonus,
        e.bossRoarTimer > 0,
        spawnAge,
        e.rootTimer > 0,
        e.telegraphActive,
        moveSpeedMult,
        this.getBiomeShadowRgb()
      );
    }

    if (e.telegraphActive && e.hp > 0) {
      const target = this.defenders.find((d) => d.uid === e.telegraphTargetUid);
      const originY = e.y - 42 * s;
      ctx.save();
      // Expanding danger dome
      ctx.fillStyle = `rgba(196, 108, 255, ${0.12 + e.telegraphProgress * 0.18})`;
      ctx.beginPath();
      ctx.arc(e.x, originY, (26 + e.telegraphProgress * 22) * s, 0, Math.PI * 2);
      ctx.fill();

      if (target) {
        const ts = getLaneScale(target.lane);
        // Crackling lightning telegraph beam
        ctx.strokeStyle = `rgba(225, 150, 255, ${0.55 + e.telegraphProgress * 0.45})`;
        ctx.lineWidth = 2.6 * s;
        ctx.beginPath();
        const segs = 6;
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const bx = e.x + (target.x - e.x) * t;
          const by =
            originY +
            (target.y - 30 * ts - originY) * t +
            (i > 0 && i < segs ? Math.sin(this.demoTime * 35 + i * 4) * 7 * s : 0);
          if (i === 0) ctx.moveTo(bx, by);
          else ctx.lineTo(bx, by);
        }
        ctx.stroke();
      }
      ctx.strokeStyle = '#e09eff';
      ctx.lineWidth = 4.2 * s;
      ctx.beginPath();
      ctx.arc(
        e.x,
        e.y - 48 * s,
        28 * s,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * e.telegraphProgress
      );
      ctx.stroke();
      ctx.restore();
    }

    if (e.hp > 0) {
      const w = 52 * Math.min(1.25, spec.scale) * s;
      const bx = e.x - w / 2;
      const by = e.y - 86 * spec.scale * s - lift;
      ctx.fillStyle = 'rgba(10, 12, 16, 0.8)';
      ctx.fillRect(bx, by, w, 6.5 * s);
      const pct = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = e.armor > 0.3 ? '#b084ff' : '#f26d5c';
      ctx.fillRect(bx, by, w * pct, 6.5 * s);
      if (e.shieldHp > 0) {
        ctx.fillStyle = '#ffbe66';
        ctx.fillRect(bx, by - 4 * s, w * Math.min(1, e.shieldHp / 100), 3 * s);
      }
      if (e.isFlying) {
        ctx.fillStyle = '#e7ffca';
        ctx.font = `700 ${Math.round(9 * s)}px DM Sans, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('AIR', e.x, by - 4 * s);
      } else if (e.armor >= 0.3) {
        ctx.fillStyle = '#e0c6ff';
        ctx.font = `700 ${Math.round(9 * s)}px DM Sans, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('ARMOR', e.x, by - (e.shieldHp > 0 ? 7 : 4) * s);
      }
    }
  }

  private renderProjectiles(ctx: CanvasRenderingContext2D): void {
    renderVfxProjectiles(ctx, this.projectiles, this.demoTime);
  }

  private renderDewDrops(ctx: CanvasRenderingContext2D): void {
    for (const d of this.dewDrops) {
      const pulse = 0.5 + 0.5 * Math.sin(this.demoTime * 5 + d.uid);
      const expiring = !d.collecting && d.maxAge - d.age < 4;
      if (expiring && Math.floor(this.demoTime * 8) % 2 === 0) continue;

      ctx.save();
      ctx.translate(d.x, d.y);

      if (!d.collecting) {
        const ringR = 24 + ((this.demoTime * 28 + d.uid * 9) % 24);
        ctx.strokeStyle = `rgba(120, 245, 255, ${0.48 * (1 - (ringR - 24) / 24)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }

      const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 32 + pulse * 6);
      halo.addColorStop(0, 'rgba(130, 245, 255, 0.92)');
      halo.addColorStop(0.6, 'rgba(56, 208, 242, 0.3)');
      halo.addColorStop(1, 'rgba(56, 208, 242, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, -19);
      ctx.bezierCurveTo(15, -2, 15, 16, 0, 17);
      ctx.bezierCurveTo(-15, 16, -15, -2, 0, -19);
      ctx.fillStyle = '#3ad9f5';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#e7fcff';
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.ellipse(-4, -2, 3, 6.2, -0.35, 0, Math.PI * 2);
      ctx.fill();

      if (!d.collecting) {
        ctx.font = '700 12px DM Sans, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#e8fcff';
        ctx.shadowColor = 'rgba(0,0,0,0.7)';
        ctx.shadowBlur = 4;
        ctx.fillText(`+${d.value}`, 0, 32);
      }
      ctx.restore();
    }
  }

  private renderWaveBanner(ctx: CanvasRenderingContext2D): void {
    const b = this.waveBanner;
    if (!b) return;
    const t = b.life / b.maxLife;
    const alpha = t < 0.15 ? t / 0.15 : t > 0.78 ? (1 - t) / 0.22 : 1;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(LOGICAL_WIDTH / 2, 198 - (1 - alpha) * 14);

    const w = 380;
    const h = 64;
    const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    grad.addColorStop(0, 'rgba(18, 36, 26, 0)');
    grad.addColorStop(0.2, b.isFinal ? 'rgba(92, 34, 24, 0.88)' : 'rgba(18, 42, 30, 0.86)');
    grad.addColorStop(0.8, b.isFinal ? 'rgba(92, 34, 24, 0.88)' : 'rgba(18, 42, 30, 0.86)');
    grad.addColorStop(1, 'rgba(18, 36, 26, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(-w / 2, -h / 2, w, h);

    ctx.font = '700 26px Cinzel, Vazirmatn, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = b.isFinal ? '#ffd984' : '#f2f9e9';
    ctx.fillText(b.title, 0, 4);

    ctx.font = '600 11px DM Sans, sans-serif';
    ctx.fillStyle = b.isFinal ? '#ffb380' : '#b7e6c4';
    ctx.fillText(b.subtitle, 0, 21);
    ctx.restore();
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
    renderVfxParticles(ctx, this.particles);
  }

  private renderFloatingTexts(ctx: CanvasRenderingContext2D): void {
    renderVfxFloatingTexts(ctx, this.floatingTexts);
  }

  private renderTitleShowcase(ctx: CanvasRenderingContext2D): void {
    const isNewWorld = this.stageIndex >= 3;
    const preview: Array<{ id: DefenderId; lane: number; col: number }> = isNewWorld
      ? [
          { id: 'willowward', lane: 2, col: 0 },
          { id: 'sunspire', lane: 1, col: 2 },
          { id: 'voltfern', lane: 3, col: 2 },
          { id: 'snaptrap', lane: 2, col: 4 },
          { id: 'dewbell', lane: 2, col: 1 },
        ]
      : [
          { id: 'dewbell', lane: 2, col: 0 },
          { id: 'thornlance', lane: 2, col: 2 },
          { id: 'barkshield', lane: 2, col: 4 },
          { id: 'bloomweaver', lane: 1, col: 2 },
          { id: 'mosskeeper', lane: 3, col: 1 },
        ];
    for (let i = 0; i < preview.length; i++) {
      const item = preview[i];
      const pos = getCellPos(item.lane, item.col);
      const img = this.spriteImages[item.id];
      if (!img) continue;
      drawArticulatedDefender(
        ctx,
        item.id,
        img,
        pos.x,
        pos.y,
        getLaneScale(item.lane),
        'idle',
        this.demoTime,
        1,
        this.demoTime,
        i + 1,
        false,
        1,
        0,
        0.5 + 0.4 * Math.sin(this.demoTime * 2 + i),
        0,
        false,
        false,
        this.getBiomeShadowRgb()
      );
    }

    const demoEnemies: Array<{ id: EnemyId; lane: number; x: number; flying?: boolean }> =
      this.stage.id === 'moonveil'
        ? [
            { id: 'blightrunner', lane: 2, x: 925 },
            { id: 'sporehex', lane: 3, x: 1015 },
            { id: 'galewisp', lane: 1, x: 965, flying: true },
            { id: 'vesperion', lane: 4, x: 1090 },
          ]
        : this.stage.id === 'ashen'
        ? [
            { id: 'cinderimp', lane: 2, x: 925 },
            { id: 'sootwarden', lane: 3, x: 1020 },
            { id: 'galewisp', lane: 1, x: 970, flying: true },
            { id: 'pyrecolossus', lane: 4, x: 1090 },
          ]
        : this.stage.id === 'sunken'
        ? [
            { id: 'shellmite', lane: 2, x: 930 },
            { id: 'sootwarden', lane: 3, x: 1025 },
            { id: 'galewisp', lane: 1, x: 965, flying: true },
            { id: 'rootmaw', lane: 4, x: 1085 },
          ]
        : [
            { id: 'greyling', lane: 2, x: 935 },
            { id: 'shardback', lane: 3, x: 1030 },
            { id: 'mirewing', lane: 1, x: 970, flying: true },
            { id: 'rootmaw', lane: 4, x: 1085 },
          ];
    for (let i = 0; i < demoEnemies.length; i++) {
      const item = demoEnemies[i];
      const y = getLaneY(item.lane);
      const img = this.spriteImages[item.id];
      if (!img) continue;
      drawArticulatedEnemy(
        ctx,
        item.id,
        img,
        item.x,
        y,
        getLaneScale(item.lane),
        'walk',
        this.demoTime,
        1,
        this.demoTime,
        i + 20,
        ENEMIES[item.id].scale,
        Boolean(item.flying),
        1,
        false,
        Math.sin(this.demoTime * 2) * 0.08,
        0,
        1,
        false,
        false,
        false,
        1,
        false,
        false,
        1,
        this.getBiomeShadowRgb()
      );
    }
  }

  private renderAmbientMotes(ctx: CanvasRenderingContext2D): void {
    renderEnvAmbientMotes(ctx, this.getEnvContext());
  }
}
