import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpCircle,
  BookOpen,
  Download,
  Droplet,
  FastForward,
  Flame,
  Heart,
  Infinity as InfinityIcon,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Settings,
  Shovel,
  Skull,
  Star,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  CHALLENGE_DEFS,
  DEFENDER_ORDER,
  DEFENDERS,
  ENEMIES,
  STAGES,
  UI_STRINGS,
} from './game/data';
import { GreenDefenseEngine } from './game/engine';
import { loadSaveData, persistSaveData } from './game/save';
import { DIFFICULTY_ORDER, DIFFICULTY_TIERS, type DifficultyTierId } from './game/difficulty';
import { BIOME_META } from './game/biomeMechanics';
import { SYNERGIES, SYNERGY_ORDER } from './game/synergies';
import { UPGRADE_BRANCHES } from './game/upgrades';
import type {
  AchievementId,
  AudioSettings,
  ChallengeModifiers,
  DefenderId,
  EnemyId,
  GameSnapshot,
  Lang,
  SaveDataV2,
} from './game/types';

const ENEMY_ORDER: EnemyId[] = [
  'greyling',
  'blightrunner',
  'mirewing',
  'galewisp',
  'shardback',
  'shellmite',
  'hushcap',
  'sporehex',
  'sootwarden',
  'cinderimp',
  'rootmaw',
  'vesperion',
  'pyrecolossus',
];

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

function formatTime(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

function AchievementIcon({ icon, className }: { icon: string; className?: string }) {
  if (icon === 'heart') return <Heart className={className} />;
  if (icon === 'flame') return <Flame className={className} />;
  if (icon === 'skull') return <Skull className={className} />;
  if (icon === 'wind') return <Wind className={className} />;
  if (icon === 'zap') return <Zap className={className} />;
  return <Trophy className={className} />;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GreenDefenseEngine | null>(null);

  const [save, setSave] = useState<SaveDataV2>(() => loadSaveData());
  const [lang, setLang] = useState<Lang>('fa');
  const [codexOpen, setCodexOpen] = useState(false);
  const [codexTab, setCodexTab] = useState<'guardians' | 'enemies' | 'synergies' | 'achievements'>('guardians');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [portraitDismissed, setPortraitDismissed] = useState(false);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);

  const [snap, setSnap] = useState<GameSnapshot>({
    phase: 'TITLE_MENU',
    mode: 'campaign',
    stageIndex: 0,
    stageName: STAGES[0].name,
    stageSubtitle: STAGES[0].subtitle,
    dewlight: STAGES[0].startingDew,
    hearts: 3,
    maxHearts: 3,
    waveIndex: 0,
    totalWaves: STAGES[0].waves.length,
    waveProgress: 0,
    prepRemaining: STAGES[0].prepSeconds,
    inPrep: true,
    selectedDefender: 'dewbell',
    shovelMode: false,
    cooldowns: {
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
    },
    speedMultiplier: 1,
    simTime: 0,
    enemiesRemaining: 0,
    defendersCount: 0,
    enemiesDefeated: 0,
    dewCollected: 0,
    steamCombos: 0,
    groundedScouts: 0,
    interrupts: 0,
    canSendWaveEarly: false,
    hintKey: 'open',
    tutorialStep: 'plant',
    boss: null,
    stageEvent: null,
    selectedPlant: null,
    activeChallenges: save.challenges,
    recentAchievement: null,
    difficulty: save.difficulty ?? 'warden',
    biomeStatus: { stageId: STAGES[0].id, phase: 'active', activeLanes: [2], remaining: 11 },
    objectives: [],
    directorTag: 'balanced',
    totalSynergies: 0,
    recentSynergy: null,
    runSummary: null,
  });

  const isStandalone =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { __GREEN_DEFENSE_ASSETS__?: Record<string, string> })
        .__GREEN_DEFENSE_ASSETS__
    );

  const updateSave = (updater: (prev: SaveDataV2) => SaveDataV2) => {
    setSave((prev) => {
      const next = updater(prev);
      persistSaveData(next);
      return next;
    });
  };

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    const checkOrient = () => {
      setIsPortraitMobile(window.innerWidth < 680 && window.innerHeight > window.innerWidth);
    };
    checkOrient();
    window.addEventListener('resize', checkOrient);
    return () => window.removeEventListener('resize', checkOrient);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GreenDefenseEngine(canvas, (nextSnap) => setSnap(nextSnap), {
      onStageClear: (stageId, hearts, simTime) => {
        updateSave((prev) => {
          const existing = prev.records[stageId];
          return {
            ...prev,
            records: {
              ...prev.records,
              [stageId]: {
                ...existing,
                cleared: true,
                bestHearts: Math.max(existing?.bestHearts ?? 0, hearts),
                bestTime: existing ? Math.min(existing.bestTime, simTime) : simTime,
              },
            },
          };
        });
      },
      onAchievement: (achId: AchievementId) => {
        updateSave((prev) =>
          prev.achievements.includes(achId)
            ? prev
            : { ...prev, achievements: [...prev.achievements, achId] }
        );
      },
      onMastery: (defId: DefenderId, delta: number) => {
        updateSave((prev) => ({
          ...prev,
          mastery: {
            ...prev.mastery,
            [defId]: (prev.mastery[defId] ?? 0) + delta,
          },
        }));
      },
      onEndlessWave: (wave: number) => {
        updateSave((prev) =>
          wave > prev.bestEndlessWave ? { ...prev, bestEndlessWave: wave } : prev
        );
      },
      onTutorialComplete: () => {
        updateSave((prev) => ({ ...prev, tutorialCompleted: true }));
      },
    });
    engineRef.current = engine;
    engine.setAudioSettings(save.settings);
    engine.setChallenges(save.challenges);
    engine.setDifficulty(save.difficulty ?? 'warden');
    engine.setTutorialCompleted(save.tutorialCompleted);
    engine.setObjectivesCallback((stageId, completedIds, sigils) => {
      updateSave((prev) => {
        const cur = new Set(prev.completedObjectives?.[stageId] ?? []);
        let newlyCompleted = 0;
        for (const id of completedIds) {
          if (!cur.has(id)) {
            cur.add(id);
            newlyCompleted += 1;
          }
        }
        const diffBonusKey = `__diff_${prev.difficulty ?? 'warden'}`;
        const diffBonus = !cur.has(diffBonusKey) && sigils > completedIds.length
          ? sigils - completedIds.length
          : 0;
        if (diffBonus > 0) cur.add(diffBonusKey);
        return {
          ...prev,
          totalSigils: (prev.totalSigils ?? 0) + newlyCompleted + diffBonus,
          completedObjectives: {
            ...(prev.completedObjectives ?? {}),
            [stageId]: Array.from(cur),
          },
        };
      });
    });
    engine.setGardenDiscoverCallback((collectionId) => {
      updateSave((prev) => {
        const set = new Set(prev.gardenCollection ?? []);
        if (set.has(collectionId)) return prev;
        set.add(collectionId);
        return { ...prev, gardenCollection: Array.from(set) };
      });
    });
    (window as unknown as Record<string, unknown>).__gdLiving = {
      trigger: (id: string) => engine.triggerWorldEvent(id as never),
      getState: () => {
        const dir = engine.getWorldEventDirector();
        return {
          stats: dir.getStats(),
          active: dir.activeEvents.map((e) => ({
            id: e.eventId,
            x: e.x,
            y: e.y,
            crateX: e.crateX,
            crateY: e.crateY,
            crateState: e.crateState,
            eagleState: e.eagleState,
            rewardClaimed: e.rewardClaimed,
          })),
        };
      },
      spawnBoss: () => {
        const e = engine as unknown as { spawnEnemy: (entry: { delay: number; enemyId: 'rootmaw'; lane: number }) => void; inPrep: boolean; sendWaveEarly: () => void };
        if (e.inPrep) e.sendWaveEarly();
        e.spawnEnemy({ delay: 0, enemyId: 'rootmaw', lane: 2 });
      },
      spawnHeavy: () => {
        const e = engine as unknown as { spawnEnemy: (entry: { delay: number; enemyId: 'shardback'; lane: number }) => void; inPrep: boolean; sendWaveEarly: () => void };
        if (e.inPrep) e.sendWaveEarly();
        e.spawnEnemy({ delay: 0, enemyId: 'shardback', lane: 1 });
      },
    };
    engine.startLoop();

    const onResize = () => engine.resize();
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setAudioSettings(save.settings);
  }, [save.settings]);

  useEffect(() => {
    engineRef.current?.setChallenges(save.challenges);
  }, [save.challenges]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (e.key === 'Escape') {
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        if (codexOpen) {
          setCodexOpen(false);
          return;
        }
      }
      if (snap.phase !== 'PLAYING' && snap.phase !== 'PAUSED') return;

      if (e.key === ' ') {
        if (settingsOpen || codexOpen) return;
        e.preventDefault();
        engine.togglePause();
        return;
      }
      if (e.key === 'Escape') {
        engine.selectDefender(null);
        return;
      }
      if (e.key.toLowerCase() === 's') {
        engine.toggleShovel();
        return;
      }
      if (e.key.toLowerCase() === 'c') {
        setCodexOpen((v) => !v);
        return;
      }
      if (e.key === '0' && DEFENDER_ORDER.length >= 10) {
        engine.selectDefender(DEFENDER_ORDER[9]);
        return;
      }
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= Math.min(9, DEFENDER_ORDER.length)) {
        engine.selectDefender(DEFENDER_ORDER[num - 1]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [snap.phase, codexOpen, settingsOpen]);

  const setAudioField = <K extends keyof AudioSettings>(key: K, value: AudioSettings[K]) => {
    updateSave((prev) => ({
      ...prev,
      settings: { ...prev.settings, [key]: value },
    }));
  };

  const toggleChallenge = (key: keyof ChallengeModifiers) => {
    updateSave((prev) => ({
      ...prev,
      challenges: { ...prev.challenges, [key]: !prev.challenges[key] },
    }));
  };

  const selectedDef = snap.selectedDefender ? DEFENDERS[snap.selectedDefender] : null;
  const isPlaying = snap.phase === 'PLAYING';
  const isRtl = lang === 'fa';
  const recentAch = snap.recentAchievement
    ? ACHIEVEMENTS.find((a) => a.id === snap.recentAchievement)
    : null;
  const activeChallengesCount = Object.values(save.challenges).filter(Boolean).length;

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="relative w-screen h-screen overflow-hidden bg-[#0e1b16] text-stone-900 select-none"
    >
      <canvas
        ref={canvasRef}
        onPointerMove={(e) => engineRef.current?.handlePointerMove(e.clientX, e.clientY)}
        onPointerLeave={() => engineRef.current?.handlePointerLeave()}
        onPointerDown={(e) => engineRef.current?.handlePointerDown(e.clientX, e.clientY)}
        className={`block w-full h-full touch-none ${
          isPlaying
            ? snap.shovelMode
              ? 'cursor-crosshair'
              : snap.selectedDefender
              ? 'cursor-pointer'
              : 'cursor-default'
            : 'cursor-default'
        }`}
      />

      {/* ==================== ACHIEVEMENT TOAST ==================== */}
      {recentAch && (
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          className="pointer-events-none absolute top-16 end-3 z-50 flex items-center gap-2.5 rounded-2xl bg-[#152d21]/95 border border-[#f5d36d]/80 px-4 py-2.5 shadow-2xl text-[#fef8e2] backdrop-blur-md animate-bounce"
        >
          <AchievementIcon icon={recentAch.icon} className="w-5 h-5 text-[#ffd966] shrink-0" />
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#f8d77a]">
              {UI_STRINGS.achievementUnlocked[lang]}
            </div>
            <div className="text-xs font-bold truncate">{recentAch.title[lang]}</div>
          </div>
        </div>
      )}

      {/* ==================== MOBILE PORTRAIT ROTATE SUGGESTION ==================== */}
      {isPortraitMobile && !portraitDismissed && (
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center p-6 bg-[#0a1712]/95 text-center text-[#f1f6ec] gap-4"
        >
          <RotateCw className="w-12 h-12 text-[#7ee39b]" />
          <h2 className="text-xl font-bold">{UI_STRINGS.rotateTitle[lang]}</h2>
          <p className="text-sm text-[#c4d8c8] max-w-xs">{UI_STRINGS.rotateHint[lang]}</p>
          <button
            type="button"
            onClick={() => setPortraitDismissed(true)}
            className="min-h-[44px] px-6 rounded-full bg-white/15 border border-white/30 text-sm font-semibold text-white cursor-pointer"
          >
            {UI_STRINGS.dismissOverlay[lang]}
          </button>
        </div>
      )}

      {/* ==================== ACTIVE PLAY HUD ==================== */}
      {snap.phase !== 'TITLE_MENU' && (
        <>
          <header
            dir="ltr"
            className="pointer-events-none absolute top-0 inset-x-0 z-20 flex items-center justify-between gap-1.5 px-2 sm:px-3 py-1.5 sm:py-2"
          >
            <div className="pointer-events-auto flex items-center gap-2 sm:gap-3 rounded-full bg-[#e9f0e4]/92 backdrop-blur-md px-3 sm:px-4 py-1 sm:py-1.5 shadow-md border border-white/65 max-w-[68vw] overflow-x-auto no-scrollbar">
              <span className="hidden md:inline font-semibold text-sm text-[#1e3828] whitespace-nowrap">
                {snap.stageName[lang]}
              </span>
              <span className="hidden md:inline h-4 w-px bg-[#1e3828]/20" aria-hidden="true" />

              <div className="flex items-center gap-1 whitespace-nowrap">
                <Droplet className="w-4 h-4 text-[#0c9ab8] fill-[#3ad9f5]" />
                <span className="hidden sm:inline text-[11px] font-semibold tracking-wide text-[#2d584e]">
                  DEWLIGHT
                </span>
                <span className="text-sm sm:text-base font-bold text-[#143025] tabular-nums min-w-[2.5ch]">
                  {snap.dewlight}
                </span>
              </div>

              <span className="h-4 w-px bg-[#1e3828]/20" aria-hidden="true" />

              <div className="flex items-center gap-1 whitespace-nowrap">
                <span className="hidden sm:inline text-xs text-[#314a3b] font-medium">
                  {UI_STRINGS.heartSeeds[lang]}
                </span>
                <div
                  className="flex items-center gap-0.5 sm:gap-1"
                  aria-label={`Hearts ${snap.hearts}/${snap.maxHearts}`}
                >
                  {Array.from({ length: snap.maxHearts }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`inline-block w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full border transition-colors ${
                        idx < snap.hearts
                          ? 'bg-gradient-to-b from-[#f7947b] to-[#d95343] border-[#963125] shadow-sm'
                          : 'bg-[#1f2e26]/20 border-[#1f2e26]/30'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <span className="h-4 w-px bg-[#1e3828]/20" aria-hidden="true" />

              <div className="flex items-center gap-1.5 sm:gap-2 whitespace-nowrap">
                <span className="text-[11px] sm:text-xs font-semibold text-[#1e3828] tabular-nums">
                  {snap.mode === 'endless' ? (
                    <span className="inline-flex items-center gap-0.5">
                      <InfinityIcon className="w-3.5 h-3.5" /> {snap.waveIndex + 1}
                    </span>
                  ) : (
                    `${UI_STRINGS.wave[lang]} ${snap.waveIndex + 1}/${snap.totalWaves}`
                  )}
                </span>
                <div className="hidden sm:block relative w-24 h-2.5 rounded-full bg-[#1e3828]/15 overflow-hidden border border-[#1e3828]/25">
                  <div
                    className="h-full bg-gradient-to-r from-[#58c47d] to-[#e0b84e] transition-[width] duration-150"
                    style={{ width: `${Math.max(4, Math.round(snap.waveProgress * 100))}%` }}
                  />
                </div>
              </div>

              {snap.inPrep && (
                <>
                  <span className="h-4 w-px bg-[#1e3828]/20" aria-hidden="true" />
                  <span className="text-[11px] sm:text-xs font-semibold text-[#23543a] tabular-nums whitespace-nowrap">
                    {UI_STRINGS.prep[lang]} {Math.ceil(snap.prepRemaining)}
                    {UI_STRINGS.secondsShort[lang]}
                  </span>
                </>
              )}
            </div>

            <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
              {snap.canSendWaveEarly && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.sendWaveEarly()}
                  className="min-h-[36px] flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold bg-gradient-to-b from-[#ffd56b] to-[#e6a42b] text-[#2c1f06] border border-[#b87b12] shadow-sm hover:brightness-105 cursor-pointer whitespace-nowrap"
                >
                  <FastForward className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{UI_STRINGS.sendWaveNow[lang]}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => engineRef.current?.toggleShovel()}
                title={UI_STRINGS.shovel[lang]}
                className={`min-h-[36px] min-w-[36px] flex items-center justify-center gap-1 px-2 py-1 rounded-full text-xs font-semibold border shadow-sm transition-colors cursor-pointer ${
                  snap.shovelMode
                    ? 'bg-[#d95343] text-white border-[#a83226]'
                    : 'bg-[#e9f0e4]/92 text-[#1f3a2a] border-white/60 hover:bg-white'
                }`}
              >
                <Shovel className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setCodexOpen(true)}
                title={UI_STRINGS.codex[lang]}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center px-2 py-1 rounded-full text-xs font-semibold bg-[#e9f0e4]/92 text-[#1f3a2a] border border-white/60 shadow-sm hover:bg-white cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                aria-label={snap.phase === 'PAUSED' ? UI_STRINGS.resume[lang] : UI_STRINGS.pause[lang]}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#e9f0e4]/92 text-[#1f3a2a] border border-white/60 shadow-sm hover:bg-white cursor-pointer"
              >
                {snap.phase === 'PAUSED' ? (
                  <Play className="w-4 h-4" />
                ) : (
                  <Pause className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.toggleSpeed()}
                className={`min-h-[36px] px-2.5 py-1 rounded-full text-xs font-bold border shadow-sm cursor-pointer tabular-nums ${
                  snap.speedMultiplier === 2
                    ? 'bg-[#e8b84a] text-[#28200a] border-[#c49228]'
                    : 'bg-[#e9f0e4]/92 text-[#1f3a2a] border-white/60 hover:bg-white'
                }`}
              >
                ×{snap.speedMultiplier}
              </button>

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label={UI_STRINGS.settings[lang]}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center px-2 py-1 rounded-full text-xs font-semibold bg-[#e9f0e4]/92 text-[#1f3a2a] border border-white/60 shadow-sm hover:bg-white cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setAudioField('soundEnabled', !save.settings.soundEnabled)}
                aria-label={UI_STRINGS.sound[lang]}
                className={`min-h-[36px] min-w-[36px] hidden sm:flex items-center justify-center px-2 py-1 rounded-full border shadow-sm cursor-pointer ${
                  save.settings.soundEnabled
                    ? 'bg-[#e9f0e4]/92 text-[#1f3a2a] border-white/60 hover:bg-white'
                    : 'bg-[#2a332e]/80 text-stone-200 border-white/20'
                }`}
              >
                {save.settings.soundEnabled ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setLang((prev) => (prev === 'fa' ? 'en' : 'fa'))}
                className="min-h-[36px] px-2.5 py-1 rounded-full text-xs font-bold bg-[#1c3327]/90 text-[#ecf5e6] border border-white/30 shadow-sm hover:bg-[#254434] cursor-pointer"
              >
                {lang === 'fa' ? 'EN' : 'فا'}
              </button>
            </div>
          </header>

          {/* ==================== BOSS HEALTH BAR (ALL 3-PHASE BOSSES) ==================== */}
          {snap.boss && (
            <div
              dir={isRtl ? 'rtl' : 'ltr'}
              className="pointer-events-none absolute top-[124px] sm:top-[118px] left-1/2 -translate-x-1/2 z-20 w-[min(460px,90vw)]"
            >
              <div
                className={`rounded-2xl backdrop-blur-md px-3.5 py-1.5 shadow-xl ${
                  snap.boss.id === 'vesperion'
                    ? 'bg-[#0e1a26]/92 border border-[#72e6ff]/75 text-[#e8fbff]'
                    : snap.boss.id === 'pyrecolossus'
                    ? 'bg-[#1c100f]/92 border border-[#ffd066]/80 text-[#fff6dc]'
                    : 'bg-[#1b1116]/90 border border-[#ff9b4f]/70 text-[#fff3de]'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                  <span className="flex items-center gap-1.5">
                    <Skull
                      className={`w-3.5 h-3.5 ${
                        snap.boss.id === 'vesperion'
                          ? 'text-[#7cf5ff]'
                          : snap.boss.id === 'pyrecolossus'
                          ? 'text-[#ffd466]'
                          : 'text-[#ff9f43]'
                      }`}
                    />
                    {snap.boss.name[lang]} ·{' '}
                    {snap.boss.phaseLabel
                      ? snap.boss.phaseLabel[lang]
                      : `${UI_STRINGS.bossPhaseLabel[lang]} ${snap.boss.phase}/3`}
                  </span>
                  <span
                    className={`tabular-nums ${
                      snap.boss.id === 'vesperion' ? 'text-[#9bf7ff]' : 'text-[#ffd580]'
                    }`}
                  >
                    {snap.boss.hp} / {snap.boss.maxHp} · {UI_STRINGS.armorLabel[lang]} {snap.boss.armorPct}%
                  </span>
                </div>
                {snap.boss.weaknessHint && (
                  <div className="text-[10px] text-[#e8f5e9]/90 mb-1 truncate">
                    {snap.boss.weaknessHint[lang]}
                  </div>
                )}
                <div className="relative h-3 rounded-full bg-black/50 overflow-hidden border border-white/25">
                  <div
                    className={`h-full transition-[width] duration-100 ${
                      snap.boss.id === 'vesperion'
                        ? snap.boss.phase === 3
                          ? 'bg-gradient-to-r from-[#d8ffff] via-[#6be4ff] to-[#3d88ff]'
                          : 'bg-gradient-to-r from-[#38a4d8] to-[#7cf5ff]'
                        : snap.boss.id === 'pyrecolossus'
                        ? snap.boss.phase === 3
                          ? 'bg-gradient-to-r from-[#fff38a] via-[#ff8e24] to-[#e62b1c]'
                          : 'bg-gradient-to-r from-[#e06a20] to-[#ffd05a]'
                        : snap.boss.phase === 3
                        ? 'bg-gradient-to-r from-[#ffdf5a] via-[#ff7b24] to-[#ff3b2f]'
                        : snap.boss.phase === 2
                        ? 'bg-gradient-to-r from-[#ff9436] to-[#e04824]'
                        : 'bg-gradient-to-r from-[#cc5834] to-[#ff8b38]'
                    }`}
                    style={{ width: `${Math.max(2, (snap.boss.hp / snap.boss.maxHp) * 100)}%` }}
                  />
                  {/* Phase notches at 33% and 66% */}
                  <span className="absolute inset-y-0 left-[33.3%] w-0.5 bg-white/60" />
                  <span className="absolute inset-y-0 left-[66.6%] w-0.5 bg-white/60" />
                </div>
              </div>
            </div>
          )}

          {/* ==================== BIOME MECHANIC & SYNERGY TOAST BAR ==================== */}
          {!snap.boss && (
            <div
              dir={isRtl ? 'rtl' : 'ltr'}
              className="pointer-events-none absolute top-[122px] sm:top-[116px] left-1/2 -translate-x-1/2 z-20 flex items-center gap-2"
            >
              {(() => {
                const bm = BIOME_META[snap.biomeStatus.stageId] ?? BIOME_META.courtyard;
                const isWarn = snap.biomeStatus.phase === 'warning';
                const isAct = snap.biomeStatus.phase === 'active';
                return (
                  <div
                    className={`rounded-full px-3 py-1 text-[10.5px] font-bold shadow-lg whitespace-nowrap border backdrop-blur-sm ${
                      isWarn
                        ? 'bg-[#6e1f14]/92 border-[#ff8e6b] text-[#ffe5db] animate-pulse'
                        : isAct
                        ? 'bg-[#122b23]/88 border-[#8deed2]/65 text-[#e8fff7]'
                        : 'bg-[#13261e]/72 border-white/25 text-[#d7e8dc]'
                    }`}
                  >
                    {bm.title[lang]}
                    {isWarn
                      ? lang === 'fa'
                        ? ' · هشدار!'
                        : ' · WARNING!'
                      : isAct && snap.biomeStatus.remaining > 0
                      ? ` · ${Math.ceil(snap.biomeStatus.remaining)}s`
                      : ''}
                  </div>
                );
              })()}
              {snap.recentSynergy && (
                <div className="rounded-full bg-[#241b35]/92 border border-[#f5d073]/80 px-3 py-1 text-[10.5px] font-bold text-[#ffeaa3] shadow-lg whitespace-nowrap">
                  {SYNERGIES[snap.recentSynergy].name[lang]}
                </div>
              )}
              {snap.combatMoment && (
                <div
                  className="rounded-full bg-[#1a2232]/92 px-3 py-1 text-[10.5px] font-bold shadow-lg whitespace-nowrap border animate-pulse"
                  style={{ borderColor: snap.combatMoment.color, color: snap.combatMoment.color }}
                >
                  {snap.combatMoment.title[lang]}
                </div>
              )}
              {snap.totalSynergies > 0 && !snap.recentSynergy && !snap.combatMoment && (
                <div className="hidden sm:block rounded-full bg-[#13261e]/72 border border-white/20 px-2.5 py-1 text-[10px] font-semibold text-[#d4efdf] tabular-nums">
                  {lang === 'fa' ? 'هم‌افزایی' : 'Combos'}: {snap.totalSynergies}
                </div>
              )}
            </div>
          )}

          {/* ==================== RESPONSIVE DEFENDER CARD TRAY ==================== */}
          <div
            dir={isRtl ? 'rtl' : 'ltr'}
            className="pointer-events-none absolute top-11 sm:top-12 inset-x-0 z-20 flex items-start justify-center px-1.5 sm:px-2"
          >
            <div className="pointer-events-auto flex items-stretch gap-1 sm:gap-1.5 overflow-x-auto max-w-full pb-1">
              {DEFENDER_ORDER.map((id, idx) => {
                const def = DEFENDERS[id];
                const cd = snap.cooldowns[id] ?? 0;
                const affordable = snap.dewlight >= def.cost;
                const ready = cd <= 0 && affordable;
                const selected = snap.selectedDefender === id && !snap.shovelMode;
                const cdPct = Math.min(100, (cd / Math.max(0.1, def.cooldown)) * 100);

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => engineRef.current?.selectDefender(id)}
                    className={`relative shrink-0 flex items-center gap-1 w-[100px] sm:w-[119px] min-h-[52px] p-1 rounded-2xl border-2 text-start shadow-md backdrop-blur-md transition-transform duration-150 cursor-pointer overflow-hidden ${
                      selected
                        ? 'bg-[#f8f5e6]/96 border-[#d6a336] -translate-y-0.5 ring-2 ring-[#f3d177]/80'
                        : ready
                        ? 'bg-[#e8efe3]/92 border-white/75 hover:bg-[#f4f8f0]/96 hover:-translate-y-0.5'
                        : 'bg-[#d8dfd3]/78 border-white/40 opacity-80'
                    }`}
                  >
                    <span className="hidden sm:inline absolute top-1 end-1 text-[8px] font-bold text-[#2b4435]/55 tabular-nums">
                      {idx === 9 ? '0' : idx + 1}
                    </span>

                    <div className="relative w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-[#1a2f24]/10 flex items-center justify-center overflow-hidden">
                      <img
                        src={resolveAsset(def.sprite)}
                        alt={def.name[lang]}
                        className="w-9 h-9 sm:w-11 sm:h-11 object-contain"
                      />
                    </div>

                    <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                      <span className="text-[10px] sm:text-xs font-bold text-[#1a3324] truncate leading-tight">
                        {def.name[lang]}
                      </span>
                      <span className="hidden sm:block text-[10px] text-[#3c5947] truncate leading-tight">
                        {def.roleShort[lang]}
                      </span>
                      <div className="flex items-center justify-between gap-1 mt-0.5">
                        <span
                          className={`inline-flex items-center gap-0.5 text-[11px] sm:text-xs font-bold tabular-nums ${
                            affordable ? 'text-[#0c5e70]' : 'text-[#a3382c]'
                          }`}
                        >
                          <Droplet className="w-3 h-3 fill-[#34d4f2] text-[#0b89a3]" />
                          {def.cost}
                        </span>
                        <span className="hidden sm:inline text-[9px] font-semibold text-[#445c4b] tabular-nums">
                          VIT {def.maxHp}
                        </span>
                      </div>
                    </div>

                    {cd > 0 && (
                      <>
                        <div
                          className="absolute inset-x-0 bottom-0 bg-[#14261c]/48 pointer-events-none"
                          style={{ height: `${cdPct}%` }}
                        />
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <span className="px-1.5 py-0.5 rounded-md bg-[#0f2218]/85 text-[11px] font-bold text-white shadow tabular-nums border border-white/20">
                            {cd.toFixed(1)}s
                          </span>
                        </div>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ==================== FLOATING UPGRADE / SELL POPUP ==================== */}
          {snap.selectedPlant && isPlaying && (
            <div
              dir={isRtl ? 'rtl' : 'ltr'}
              style={{
                left: `${Math.max(125, Math.min(window.innerWidth - 125, snap.selectedPlant.screenX))}px`,
                top: `${Math.max(126, snap.selectedPlant.screenY)}px`,
              }}
              className="absolute z-30 -translate-x-1/2 -translate-y-full flex items-center gap-1.5 rounded-full bg-[#13261c]/94 backdrop-blur-md border border-[#f5d57a]/75 px-3 py-1.5 shadow-xl text-white"
            >
              <div className="px-1 leading-tight whitespace-nowrap">
                <div className="text-[11px] font-bold text-[#ffe58f] tabular-nums">
                  {DEFENDERS[snap.selectedPlant.id].name[lang]} · Lv.{snap.selectedPlant.level}
                </div>
                {snap.selectedPlant.damageDealt > 0 && (
                  <div className="text-[9px] text-[#b9dfcb] tabular-nums">
                    DMG {snap.selectedPlant.damageDealt} · K {snap.selectedPlant.kills}
                  </div>
                )}
              </div>
              {snap.selectedPlant.level === 1 ? (
                <div className="flex items-center gap-1">
                  {UPGRADE_BRANCHES[snap.selectedPlant.id].map((br) => (
                    <button
                      key={br.id}
                      type="button"
                      disabled={!snap.selectedPlant?.canUpgrade}
                      title={`${br.effect[lang]} (${br.tradeoff[lang]})`}
                      onClick={() => engineRef.current?.upgradeSelectedPlant(br.id, 1)}
                      className={`min-h-[34px] inline-flex flex-col items-center justify-center px-2 py-0.5 rounded-xl text-[9.5px] leading-tight font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        snap.selectedPlant?.canUpgrade
                          ? 'bg-[#e8b84a] text-[#281e06] hover:brightness-105'
                          : 'bg-white/15 text-white/45 cursor-not-allowed'
                      }`}
                    >
                      <span>{br.name[lang]}</span>
                      <span className="opacity-80 tabular-nums">{snap.selectedPlant?.upgradeCost}</span>
                    </button>
                  ))}
                </div>
              ) : snap.selectedPlant.level === 2 ? (
                <button
                  type="button"
                  disabled={!snap.selectedPlant.canUpgrade}
                  onClick={() => engineRef.current?.upgradeSelectedPlant(snap.selectedPlant?.branch, 2)}
                  className={`min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    snap.selectedPlant.canUpgrade
                      ? 'bg-[#6de8ff] text-[#092930] hover:brightness-105'
                      : 'bg-white/15 text-white/45 cursor-not-allowed'
                  }`}
                >
                  <ArrowUpCircle className="w-3.5 h-3.5" />
                  {lang === 'fa' ? 'استادی Lv.3' : 'Master'} {snap.selectedPlant.upgradeCost}
                </button>
              ) : (
                <span className="px-2 py-0.5 text-[10px] font-bold text-[#7ef7ff]">MAX</span>
              )}
              <button
                type="button"
                onClick={() => engineRef.current?.sellSelectedPlant()}
                className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#b53f34]/90 text-white hover:bg-[#cc4a3e] whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />+{snap.selectedPlant.sellValue}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.dismissPlantSelection()}
                aria-label={UI_STRINGS.close[lang]}
                className="p-1 rounded-full hover:bg-white/15 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* ==================== BOTTOM CONTEXTUAL HINT / TUTORIAL STRIP ==================== */}
          <footer className="pointer-events-none absolute bottom-2 inset-x-0 z-20 flex flex-col items-center gap-1 px-3">
            <div className="rounded-full bg-[#e9f0e4]/90 backdrop-blur-md border border-white/65 px-4 sm:px-5 py-1.5 shadow-sm text-[11px] sm:text-xs font-medium text-[#1f3628] max-w-4xl truncate">
              {snap.tutorialStep !== 'done' && !snap.shovelMode ? (
                <span className="font-bold text-[#145938]">
                  {UI_STRINGS.tutorial[snap.tutorialStep][lang]}
                </span>
              ) : snap.waveIndex >= 1 && !snap.selectedPlant ? (
                <>
                  <span className="font-bold text-[#145938]">
                    {(BIOME_META[snap.biomeStatus.stageId] ?? BIOME_META.courtyard).title[lang]}
                  </span>
                  <span className="mx-1.5 opacity-45">·</span>
                  <span>
                    {(BIOME_META[snap.biomeStatus.stageId] ?? BIOME_META.courtyard).shortRule[lang]}
                  </span>
                </>
              ) : selectedDef && !snap.shovelMode && !snap.selectedPlant ? (
                <>
                  <span className="font-bold">{selectedDef.name[lang]}</span>
                  <span className="mx-1.5 opacity-45">·</span>
                  <span>{selectedDef.description[lang]}</span>
                </>
              ) : (
                UI_STRINGS.hints[snap.hintKey][lang]
              )}
            </div>
          </footer>
        </>
      )}

      {/* ==================== TITLE MENU OVERLAY ==================== */}
      {snap.phase === 'TITLE_MENU' && (
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          className="absolute inset-0 z-30 flex flex-col justify-between p-3 sm:p-4 bg-gradient-to-b from-[#0b1b14]/65 via-[#0b1b14]/22 to-[#0b1b14]/84 overflow-y-auto"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-display text-base sm:text-lg font-bold tracking-[0.14em] text-[#eef6e7] drop-shadow">
              {UI_STRINGS.gameTitle[lang]}
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setCodexTab('guardians');
                  setCodexOpen(true);
                }}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 rounded-full text-xs font-bold bg-[#142b20]/85 text-[#ecf5e6] border border-white/30 hover:bg-[#1e3d2e] shadow cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" />
                {UI_STRINGS.codex[lang]}
              </button>

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-full text-xs font-bold bg-[#142b20]/85 text-[#ecf5e6] border border-white/30 hover:bg-[#1e3d2e] shadow cursor-pointer whitespace-nowrap"
              >
                <Settings className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{UI_STRINGS.settings[lang]}</span>
              </button>

              {!isStandalone && (
                <a
                  href="/green-defense-standalone.html"
                  download="green-defense-standalone.html"
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 rounded-full text-xs font-bold bg-[#e8c15a] text-[#281e06] border border-[#ffdf85] hover:brightness-105 shadow cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  {UI_STRINGS.downloadHtml[lang]}
                </a>
              )}

              <button
                type="button"
                onClick={() => setLang((prev) => (prev === 'fa' ? 'en' : 'fa'))}
                className="min-h-[38px] px-3.5 rounded-full text-xs font-bold bg-[#e9f0e4]/92 text-[#183324] border border-white/70 hover:bg-white shadow cursor-pointer whitespace-nowrap"
              >
                {lang === 'fa' ? 'English' : 'فارسی'}
              </button>
            </div>
          </div>

          <div className="mx-auto my-1.5 w-full max-w-4xl flex flex-col items-center text-center gap-2.5">
            <div>
              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-wide text-[#f6f9ef] drop-shadow-[0_4px_18px_rgba(0,0,0,0.55)]">
                GREEN DEFENSE
              </h1>
              <p className="mt-0.5 text-xs md:text-sm text-[#e4f0da] drop-shadow">
                {UI_STRINGS.gameTagline[lang]}
              </p>
            </div>

            <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {STAGES.map((st, idx) => {
                const active = snap.stageIndex === idx;
                const rec = save.records[st.id];
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => engineRef.current?.selectStage(idx)}
                    className={`group rounded-2xl overflow-hidden border-2 text-start transition-transform duration-150 cursor-pointer shadow-lg backdrop-blur-md ${
                      active
                        ? 'border-[#e8c15a] bg-[#162d22]/92 scale-[1.02]'
                        : 'border-white/30 bg-[#12241c]/75 hover:border-white/65'
                    }`}
                  >
                    <div className="relative h-16 sm:h-[74px] overflow-hidden">
                      <img
                        src={resolveAsset(st.background)}
                        alt={st.name[lang]}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0d1c15]/88 via-transparent to-transparent" />
                      <span className="absolute bottom-1.5 start-2.5 text-[11px] font-bold text-[#f4f8ee] tabular-nums">
                        {lang === 'fa' ? `جهان ${idx + 1}` : `World ${idx + 1}`} · {st.waves.length}{' '}
                        {UI_STRINGS.wave[lang]}
                      </span>
                      <div className="absolute bottom-1.5 end-2 flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, di) => (
                          <span
                            key={di}
                            className={`w-1.5 h-1.5 rounded-full ${
                              di < st.difficulty ? 'bg-[#ffbe55]' : 'bg-white/25'
                            }`}
                          />
                        ))}
                      </div>
                      {rec?.cleared && (
                        <div className="absolute top-2 end-2 flex items-center gap-0.5 bg-[#12241c]/75 px-1.5 py-0.5 rounded-full border border-[#e8c15a]/50">
                          {Array.from({ length: 3 }).map((_, si) => (
                            <Star
                              key={si}
                              className={`w-3 h-3 ${
                                si < rec.bestHearts
                                  ? 'text-[#f8cf60] fill-[#f8cf60]'
                                  : 'text-white/25'
                              }`}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#f3f7eb] truncate">
                          {st.name[lang]}
                        </div>
                        <div className="text-xs text-[#bdd2be] truncate">{st.subtitle[lang]}</div>
                      </div>
                      {rec?.cleared && (
                        <span className="text-[10px] font-semibold text-[#f8d77a] tabular-nums whitespace-nowrap">
                          {formatTime(rec.bestTime)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Difficulty Tiers & Optional Garden Oaths */}
            <div className="w-full max-w-4xl flex flex-wrap items-center justify-center gap-2">
              <div className="flex items-center gap-1 rounded-full bg-[#0c1d16]/75 border border-white/20 p-0.5">
                {DIFFICULTY_ORDER.map((tierId) => {
                  const tier = DIFFICULTY_TIERS[tierId];
                  const active = (save.difficulty ?? 'warden') === tierId;
                  return (
                    <button
                      key={tierId}
                      type="button"
                      title={tier.description[lang]}
                      onClick={() => {
                        updateSave((prev) => ({ ...prev, difficulty: tierId as DifficultyTierId }));
                        engineRef.current?.setDifficulty(tierId as DifficultyTierId);
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#f4d16c] text-[#221905]'
                          : 'text-[#d3e6d6] hover:text-white'
                      }`}
                    >
                      {tier.name[lang]}
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] font-bold text-[#f3dfa2]">
                {UI_STRINGS.challengesTitle[lang]}:
              </span>
              {CHALLENGE_DEFS.map((ch) => {
                const on = save.challenges[ch.id];
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => toggleChallenge(ch.id)}
                    title={ch.desc[lang]}
                    className={`min-h-[30px] px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                      on
                        ? 'bg-[#b85a2e] text-[#fff8e6] border-[#ffc478]'
                        : 'bg-[#0e1f18]/70 text-[#cfe2cc] border-white/20 hover:border-white/50'
                    }`}
                  >
                    {ch.name[lang]}
                  </button>
                );
              })}
              {(save.totalSigils ?? 0) > 0 && (
                <span className="text-[11px] font-bold text-[#ffe27a] tabular-nums">
                  ★ {save.totalSigils}
                </span>
              )}
            </div>

            {/* Launch Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => engineRef.current?.startStage(snap.stageIndex, 'campaign')}
                className="min-h-[48px] flex items-center gap-2.5 px-9 rounded-full bg-gradient-to-b from-[#6fd17d] to-[#2e8e57] text-white font-bold text-base border-2 border-[#b7f5be] shadow-[0_10px_28px_rgba(20,90,48,0.55)] hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                {UI_STRINGS.startGame[lang]}
                {activeChallengesCount > 0 && (
                  <span className="text-xs px-1.5 py-0.5 rounded-full bg-black/25 tabular-nums">
                    +{activeChallengesCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.startStage(snap.stageIndex, 'endless')}
                className="min-h-[48px] flex items-center gap-2 px-6 rounded-full bg-[#1a3327]/90 text-[#e8f7e4] font-bold text-sm border-2 border-[#7edda2]/60 hover:bg-[#234736] shadow-lg cursor-pointer"
              >
                <InfinityIcon className="w-4 h-4 text-[#80f5b5]" />
                {UI_STRINGS.endlessMode[lang]}
                {save.bestEndlessWave > 0 && (
                  <span className="text-xs text-[#ffd978] tabular-nums">
                    W{save.bestEndlessWave}
                  </span>
                )}
              </button>
            </div>

            <div className="w-full max-w-3xl grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs text-[#d6e7d0] bg-[#0e1f18]/65 backdrop-blur-sm rounded-2xl border border-white/15 px-5 py-3 text-start">
              {UI_STRINGS.rules.map((r, i) => (
                <div key={i} className="leading-snug">
                  · {r[lang]}
                </div>
              ))}
            </div>
          </div>

          <div className="text-center text-[11px] text-[#bfd2bc]/85">
            {UI_STRINGS.howToPlay[lang]} · {save.achievements.length}/{ACHIEVEMENTS.length}{' '}
            {UI_STRINGS.achievementsTab[lang]}
          </div>
        </div>
      )}

      {/* ==================== SETTINGS & ACCESSIBILITY MODAL ==================== */}
      {settingsOpen && (
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-[#08130e]/70 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl bg-[#eef3e8]/97 border-2 border-white/80 shadow-2xl p-5 text-[#1a3324]">
            <div className="flex items-center justify-between pb-3 border-b border-[#1a3324]/12">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Settings className="w-5 h-5" />
                {UI_STRINGS.settings[lang]}
              </h2>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label={UI_STRINGS.close[lang]}
                className="p-1.5 rounded-full hover:bg-[#1a3324]/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-3.5 text-sm">
              <label className="flex flex-col gap-1">
                <div className="flex justify-between font-semibold">
                  <span>{UI_STRINGS.masterVolume[lang]}</span>
                  <span className="tabular-nums">{Math.round(save.settings.masterVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={save.settings.masterVolume}
                  onChange={(e) => setAudioField('masterVolume', parseFloat(e.target.value))}
                  className="accent-[#2e8e57] h-2 cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between font-semibold">
                  <span>{UI_STRINGS.musicVolume[lang]}</span>
                  <span className="tabular-nums">{Math.round(save.settings.musicVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={save.settings.musicVolume}
                  onChange={(e) => setAudioField('musicVolume', parseFloat(e.target.value))}
                  className="accent-[#2e8e57] h-2 cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between font-semibold">
                  <span>{UI_STRINGS.sfxVolume[lang]}</span>
                  <span className="tabular-nums">{Math.round(save.settings.sfxVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={save.settings.sfxVolume}
                  onChange={(e) => setAudioField('sfxVolume', parseFloat(e.target.value))}
                  className="accent-[#2e8e57] h-2 cursor-pointer"
                />
              </label>

              <div className="h-px bg-[#1a3324]/12 my-1" />

              <label className="flex items-center justify-between gap-2 cursor-pointer min-h-[40px]">
                <span className="font-semibold">{UI_STRINGS.reducedMotion[lang]}</span>
                <input
                  type="checkbox"
                  checked={save.settings.reducedMotion}
                  onChange={(e) => setAudioField('reducedMotion', e.target.checked)}
                  className="w-5 h-5 accent-[#2e8e57] cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-2 cursor-pointer min-h-[40px]">
                <span className="font-semibold">{UI_STRINGS.screenShake[lang]}</span>
                <input
                  type="checkbox"
                  checked={save.settings.screenShake}
                  onChange={(e) => setAudioField('screenShake', e.target.checked)}
                  className="w-5 h-5 accent-[#2e8e57] cursor-pointer"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* ==================== CODEX / ALMANAC & ACHIEVEMENTS MODAL ==================== */}
      {codexOpen && (
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          className="absolute inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#08130e]/70 backdrop-blur-sm"
        >
          <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-3xl bg-[#eef3e8]/97 border-2 border-white/80 shadow-2xl text-[#1a3324] overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-[#1a3324]/12 flex-wrap">
              <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold">{UI_STRINGS.codex[lang]}</h2>
                <div className="flex items-center gap-1 bg-[#1a3324]/10 p-0.5 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setCodexTab('guardians')}
                    className={`px-2.5 py-1 text-xs font-bold rounded-md cursor-pointer ${
                      codexTab === 'guardians'
                        ? 'bg-white text-[#173021] shadow-sm'
                        : 'text-[#395744]'
                    }`}
                  >
                    {UI_STRINGS.guardiansTab[lang]} ({DEFENDER_ORDER.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCodexTab('enemies')}
                    className={`px-2.5 py-1 text-xs font-bold rounded-md cursor-pointer ${
                      codexTab === 'enemies'
                        ? 'bg-white text-[#173021] shadow-sm'
                        : 'text-[#395744]'
                    }`}
                  >
                    {UI_STRINGS.enemiesTab[lang]} ({ENEMY_ORDER.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCodexTab('synergies')}
                    className={`px-2.5 py-1 text-xs font-bold rounded-md cursor-pointer ${
                      codexTab === 'synergies'
                        ? 'bg-white text-[#173021] shadow-sm'
                        : 'text-[#395744]'
                    }`}
                  >
                    {lang === 'fa' ? 'هم‌افزایی‌ها' : 'Combos'} ({SYNERGY_ORDER.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCodexTab('achievements')}
                    className={`px-2.5 py-1 text-xs font-bold rounded-md cursor-pointer ${
                      codexTab === 'achievements'
                        ? 'bg-white text-[#173021] shadow-sm'
                        : 'text-[#395744]'
                    }`}
                  >
                    {UI_STRINGS.achievementsTab[lang]} ({save.achievements.length}/{ACHIEVEMENTS.length})
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCodexOpen(false)}
                aria-label={UI_STRINGS.close[lang]}
                className="p-1.5 rounded-full hover:bg-[#1a3324]/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
              {codexTab === 'guardians'
                ? DEFENDER_ORDER.map((id) => {
                    const def = DEFENDERS[id];
                    const mastery = save.mastery[id] ?? 0;
                    return (
                      <div
                        key={id}
                        className="flex gap-3 p-3 rounded-2xl bg-white/85 border border-[#1a3324]/10 shadow-sm"
                      >
                        <div className="w-16 h-16 shrink-0 rounded-xl bg-[#1a3324]/8 flex items-center justify-center">
                          <img
                            src={resolveAsset(def.sprite)}
                            alt={def.name[lang]}
                            className="w-14 h-14 object-contain"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-sm truncate">{def.name[lang]}</span>
                            <span className="text-xs font-bold text-[#0c697d] tabular-nums">
                              {UI_STRINGS.costLabel[lang]}: {def.cost}
                            </span>
                          </div>
                          <div className="text-[11px] font-semibold text-[#3c5947]">
                            {def.roleShort[lang]} · VIT {def.maxHp}
                            {def.armorPierce > 0 &&
                              ` · ${UI_STRINGS.pierceLabel[lang]} ${Math.round(
                                def.armorPierce * 100
                              )}%`}
                            {def.splashRadius > 0 &&
                              ` · ${UI_STRINGS.splashLabel[lang]} ${def.splashRadius}`}
                          </div>
                          <p className="mt-1 text-[11px] leading-snug text-[#354f3e]">
                            {def.description[lang]}
                          </p>
                          <div className="mt-1 text-[10px] font-bold text-[#1e6a48] tabular-nums">
                            {UI_STRINGS.masteryLabel[lang]}: {mastery}
                          </div>
                        </div>
                      </div>
                    );
                  })
                : codexTab === 'synergies'
                ? SYNERGY_ORDER.map((sid) => {
                    const syn = SYNERGIES[sid];
                    return (
                      <div
                        key={sid}
                        className="p-3 rounded-2xl bg-white/85 border border-[#1a3324]/12 shadow-sm text-start"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm text-[#173222]">{syn.name[lang]}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#1a3324]/10 text-[#1d5438]">
                            {syn.plants.map((p) => DEFENDERS[p].name[lang]).join(' + ')}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#334f3d]">{syn.trigger[lang]}</p>
                        <p className="mt-0.5 text-[11px] font-semibold text-[#136942]">{syn.effect[lang]}</p>
                        <p className="mt-0.5 text-[10px] text-[#7a4b38]">{syn.weakness[lang]}</p>
                      </div>
                    );
                  })
                : codexTab === 'enemies'
                ? ENEMY_ORDER.map((id) => {
                    const en = ENEMIES[id];
                    return (
                      <div
                        key={id}
                        className="flex gap-3 p-3 rounded-2xl bg-white/85 border border-[#1a3324]/10 shadow-sm"
                      >
                        <div className="w-16 h-16 shrink-0 rounded-xl bg-[#271b30]/10 flex items-center justify-center">
                          <img
                            src={resolveAsset(en.sprite)}
                            alt={en.name[lang]}
                            className="w-14 h-14 object-contain"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-sm truncate">{en.name[lang]}</span>
                            <span className="text-xs font-bold text-[#7c3752] tabular-nums">
                              HP {en.maxHp}
                            </span>
                          </div>
                          <div className="text-[11px] font-semibold text-[#4f3e59] tabular-nums">
                            {UI_STRINGS.armorLabel[lang]} {Math.round(en.armor * 100)}% ·{' '}
                            {UI_STRINGS.speedLabel[lang]} {en.speed} ·{' '}
                            {UI_STRINGS.rewardLabel[lang]} +{en.reward}
                          </div>
                          <p className="mt-1 text-[11px] leading-snug text-[#3d3145]">
                            {UI_STRINGS.enemyNotes[id][lang]}
                          </p>
                        </div>
                      </div>
                    );
                  })
                : ACHIEVEMENTS.map((ach) => {
                    const unlocked = save.achievements.includes(ach.id);
                    return (
                      <div
                        key={ach.id}
                        className={`flex items-center gap-3 p-3 rounded-2xl border shadow-sm ${
                          unlocked
                            ? 'bg-[#fff9e4] border-[#e8bf4c]'
                            : 'bg-white/60 border-[#1a3324]/10 opacity-65'
                        }`}
                      >
                        <div
                          className={`w-12 h-12 shrink-0 rounded-xl flex items-center justify-center ${
                            unlocked
                              ? 'bg-[#f4c94e]/35 text-[#8a5e07]'
                              : 'bg-[#1a3324]/10 text-[#4c6154]'
                          }`}
                        >
                          <AchievementIcon icon={ach.icon} className="w-6 h-6" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-sm">{ach.title[lang]}</div>
                          <div className="text-[11px] text-[#3c5645]">{ach.description[lang]}</div>
                        </div>
                      </div>
                    );
                  })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== PAUSED / END STATE MODALS ==================== */}
      {(snap.phase === 'PAUSED' ||
        snap.phase === 'STAGE_CLEAR' ||
        snap.phase === 'CAMPAIGN_VICTORY' ||
        snap.phase === 'GAME_OVER') && (
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-[#0b1812]/58 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl bg-[#eef3e8]/97 border-2 border-white/80 shadow-2xl p-6 text-center text-[#1a3324]">
            <h2 className="text-2xl font-bold">
              {snap.phase === 'PAUSED'
                ? UI_STRINGS.pause[lang]
                : snap.phase === 'STAGE_CLEAR'
                ? UI_STRINGS.stageClear[lang]
                : snap.phase === 'CAMPAIGN_VICTORY'
                ? UI_STRINGS.campaignVictory[lang]
                : UI_STRINGS.gameOver[lang]}
            </h2>
            <p className="mt-1 text-sm text-[#425e4c]">
              {snap.stageName[lang]}
              {snap.mode === 'endless' && ` · Endless W${snap.waveIndex + 1}`}
            </p>

            {(snap.phase === 'STAGE_CLEAR' || snap.phase === 'CAMPAIGN_VICTORY') && (
              <div className="mt-3 flex items-center justify-center gap-1.5">
                {Array.from({ length: snap.maxHearts }).map((_, idx) => (
                  <Star
                    key={idx}
                    className={`w-7 h-7 ${
                      idx < snap.hearts
                        ? 'text-[#eab533] fill-[#f7cc54] drop-shadow'
                        : 'text-[#1a3324]/18'
                    }`}
                  />
                ))}
              </div>
            )}

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-[#1f3928]/8 p-3">
              <div>
                <div className="text-[11px] text-[#466150]">{UI_STRINGS.defeated[lang]}</div>
                <div className="text-lg font-bold tabular-nums">{snap.enemiesDefeated}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#466150]">{UI_STRINGS.dewCollected[lang]}</div>
                <div className="text-lg font-bold tabular-nums text-[#0d788f]">
                  {snap.dewCollected}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#466150]">{UI_STRINGS.timeElapsed[lang]}</div>
                <div className="text-lg font-bold tabular-nums">{formatTime(snap.simTime)}</div>
              </div>
            </div>

            <div className="mt-2 flex items-center justify-center gap-3 text-[11px] font-semibold text-[#3c5746] tabular-nums">
              <span>Steam: {snap.steamCombos}</span>
              <span>{lang === 'fa' ? 'هم‌افزایی' : 'Combos'}: {snap.totalSynergies}</span>
              <span>Grounded: {snap.groundedScouts}</span>
              <span>Interrupts: {snap.interrupts}</span>
            </div>

            {snap.runSummary && snap.phase !== 'PAUSED' && (
              <div className="mt-3 text-start rounded-2xl bg-[#1a3324]/6 border border-[#1a3324]/12 p-3 space-y-2 max-h-48 overflow-y-auto">
                <div className="flex flex-wrap gap-1.5 justify-between text-[11px] font-bold text-[#203c2a]">
                  <span>
                    {lang === 'fa' ? 'نشت دشمن' : 'Leaked'}: {snap.runSummary.enemiesLeaked}
                  </span>
                  <span>
                    {lang === 'fa' ? 'مدافع از دست‌رفته' : 'Lost'}: {snap.runSummary.defendersLost}
                  </span>
                  <span>
                    {lang === 'fa' ? 'آسیب کل' : 'Total DMG'}: {snap.runSummary.totalDamageDealt}
                  </span>
                </div>
                {snap.runSummary.objectives.length > 0 && (
                  <div className="space-y-0.5">
                    {snap.runSummary.objectives.map((o) => (
                      <div key={o.id} className="text-[11px] flex items-center justify-between gap-2">
                        <span className={o.completed ? 'text-[#146c3e] font-semibold' : 'text-[#5b695e]'}>
                          {o.completed ? '✓' : '○'} {o.title[lang]}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {snap.runSummary.strengths[0] && (
                  <div className="text-[10.5px] text-[#176139] font-medium">
                    + {snap.runSummary.strengths[0][lang]}
                  </div>
                )}
                {snap.runSummary.weaknesses[0] && (
                  <div className="text-[10.5px] text-[#85402b] font-medium">
                    ! {snap.runSummary.weaknesses[0][lang]}
                  </div>
                )}
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {snap.phase === 'PAUSED' && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.togglePause()}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-5 rounded-full bg-[#2f8c58] text-white font-semibold text-sm hover:brightness-105 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {UI_STRINGS.resume[lang]}
                </button>
              )}

              {snap.phase === 'STAGE_CLEAR' && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.nextStage()}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-5 rounded-full bg-[#2f8c58] text-white font-semibold text-sm hover:brightness-105 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {UI_STRINGS.nextStage[lang]}
                </button>
              )}

              <button
                type="button"
                onClick={() => engineRef.current?.startStage(snap.stageIndex, snap.mode)}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-5 rounded-full bg-[#dfe8d8] text-[#1d3828] font-semibold text-sm border border-[#1d3828]/15 hover:bg-white cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                {UI_STRINGS.playAgain[lang]}
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.goToTitle()}
                className="min-h-[44px] px-5 rounded-full bg-transparent text-[#2d4a38] font-semibold text-sm border border-[#1d3828]/25 hover:bg-[#dfe8d8] cursor-pointer whitespace-nowrap"
              >
                {UI_STRINGS.backToMenu[lang]}
              </button>
            </div>

            {!isStandalone && (
              <div className="mt-4 pt-3 border-t border-[#1a3324]/10">
                <a
                  href="/green-defense-standalone.html"
                  download="green-defense-standalone.html"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1f5e3e] hover:underline"
                >
                  <Download className="w-3.5 h-3.5" />
                  {UI_STRINGS.downloadHtml[lang]}
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
