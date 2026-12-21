import type {
  AchievementId,
  AudioSettings,
  ChallengeModifiers,
  DefenderId,
  SaveDataV2,
  StageRecord,
} from './types';

const SAVE_KEY_V2 = 'green_defense_save_v2';
const LEGACY_KEY_V1 = 'green_defense_records_v1';

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  soundEnabled: true,
  musicEnabled: true,
  sfxEnabled: true,
  masterVolume: 0.85,
  musicVolume: 0.65,
  sfxVolume: 0.9,
  reducedMotion: false,
  screenShake: true,
};

export const DEFAULT_CHALLENGES: ChallengeModifiers = {
  swiftSwarm: false,
  thickCarapace: false,
  leanHarvest: false,
};

export function createDefaultSave(): SaveDataV2 {
  return {
    version: 2,
    records: {},
    achievements: [],
    mastery: {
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
    settings: { ...DEFAULT_AUDIO_SETTINGS },
    challenges: { ...DEFAULT_CHALLENGES },
    tutorialCompleted: false,
    bestEndlessWave: 0,
    difficulty: 'warden',
    totalSigils: 0,
    completedObjectives: {},
    gardenCollection: [],
  };
}

function clamp01(val: unknown, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val)
    ? Math.max(0, Math.min(1, val))
    : fallback;
}

function sanitizeRecords(raw: unknown): Record<string, StageRecord> {
  const out: Record<string, StageRecord> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!v || typeof v !== 'object') continue;
    const rec = v as Partial<StageRecord>;
    if (rec.cleared) {
      out[k] = {
        cleared: true,
        bestHearts:
          typeof rec.bestHearts === 'number' && Number.isFinite(rec.bestHearts)
            ? Math.max(1, Math.min(3, Math.floor(rec.bestHearts)))
            : 1,
        bestTime:
          typeof rec.bestTime === 'number' && Number.isFinite(rec.bestTime) && rec.bestTime >= 0
            ? rec.bestTime
            : 0,
        bestEndlessWave:
          typeof rec.bestEndlessWave === 'number' && Number.isFinite(rec.bestEndlessWave)
            ? Math.max(0, Math.floor(rec.bestEndlessWave))
            : undefined,
      };
    }
  }
  return out;
}

function safeNonNegInt(val: unknown): number {
  const num = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(num) && num >= 0 ? Math.floor(num) : 0;
}

function sanitizeCompletedObjectives(raw: unknown): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(v)) continue;
    const clean = Array.from(new Set(v.filter((item): item is string => typeof item === 'string' && item.length > 0)));
    if (clean.length > 0) out[k] = clean;
  }
  return out;
}

export function loadSaveData(): SaveDataV2 {
  const def = createDefaultSave();
  try {
    const rawV2 = localStorage.getItem(SAVE_KEY_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<SaveDataV2>;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        if (typeof parsed.version === 'number' && parsed.version > 2) {
          return def;
        }
        const s = (parsed.settings && typeof parsed.settings === 'object' && !Array.isArray(parsed.settings) ? parsed.settings : {}) as Partial<AudioSettings>;
        const c = (parsed.challenges && typeof parsed.challenges === 'object' && !Array.isArray(parsed.challenges) ? parsed.challenges : {}) as Partial<ChallengeModifiers>;
        const m = (parsed.mastery && typeof parsed.mastery === 'object' && !Array.isArray(parsed.mastery) ? parsed.mastery : {}) as Partial<Record<DefenderId, number>>;
        const ach = Array.isArray(parsed.achievements)
          ? (parsed.achievements.filter((a) => typeof a === 'string') as AchievementId[])
          : [];
        return {
          version: 2,
          records: sanitizeRecords(parsed.records),
          achievements: Array.from(new Set(ach)),
          mastery: {
            dewbell: safeNonNegInt(m.dewbell),
            thornlance: safeNonNegInt(m.thornlance),
            embercup: safeNonNegInt(m.embercup),
            barkshield: safeNonNegInt(m.barkshield),
            mosskeeper: safeNonNegInt(m.mosskeeper),
            bloomweaver: safeNonNegInt(m.bloomweaver),
            snaptrap: safeNonNegInt(m.snaptrap),
            voltfern: safeNonNegInt(m.voltfern),
            sunspire: safeNonNegInt(m.sunspire),
            willowward: safeNonNegInt(m.willowward),
          },
          settings: {
            soundEnabled: typeof s.soundEnabled === 'boolean' ? s.soundEnabled : def.settings.soundEnabled,
            musicEnabled: typeof s.musicEnabled === 'boolean' ? s.musicEnabled : def.settings.musicEnabled,
            sfxEnabled: typeof s.sfxEnabled === 'boolean' ? s.sfxEnabled : def.settings.sfxEnabled,
            masterVolume: clamp01(s.masterVolume, def.settings.masterVolume),
            musicVolume: clamp01(s.musicVolume, def.settings.musicVolume),
            sfxVolume: clamp01(s.sfxVolume, def.settings.sfxVolume),
            reducedMotion: typeof s.reducedMotion === 'boolean' ? s.reducedMotion : false,
            screenShake: typeof s.screenShake === 'boolean' ? s.screenShake : true,
          },
          challenges: {
            swiftSwarm: Boolean(c.swiftSwarm),
            thickCarapace: Boolean(c.thickCarapace),
            leanHarvest: Boolean(c.leanHarvest),
          },
          tutorialCompleted: Boolean(parsed.tutorialCompleted),
          bestEndlessWave: safeNonNegInt(parsed.bestEndlessWave),
          difficulty:
            parsed.difficulty === 'sprout' || parsed.difficulty === 'apex'
              ? parsed.difficulty
              : 'warden',
          totalSigils: safeNonNegInt(parsed.totalSigils),
          completedObjectives: sanitizeCompletedObjectives(parsed.completedObjectives),
          gardenCollection: Array.isArray(parsed.gardenCollection)
            ? Array.from(
                new Set(
                  parsed.gardenCollection.filter(
                    (item): item is string => typeof item === 'string' && item.length > 0 && item.length <= 48
                  )
                )
              )
            : [],
        };
      }
    }

    // Automatic safe migration from v1 stage records
    const legacy = localStorage.getItem(LEGACY_KEY_V1);
    if (legacy) {
      def.records = sanitizeRecords(JSON.parse(legacy));
      persistSaveData(def);
    }
  } catch {
    // Corrupted JSON or unavailable storage -> safely recover defaults
  }
  return def;
}

export function persistSaveData(data: SaveDataV2): void {
  try {
    localStorage.setItem(SAVE_KEY_V2, JSON.stringify(data));
  } catch {
    // Keep playing even when storage quota is unavailable
  }
}
