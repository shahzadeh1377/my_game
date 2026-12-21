import type { LocalizedText } from './types';

export type DifficultyTierId = 'sprout' | 'warden' | 'apex';

export interface DifficultyTierDef {
  id: DifficultyTierId;
  name: LocalizedText;
  description: LocalizedText;
  enemyHpMult: number;
  enemySpeedMult: number;
  startingDewMult: number;
  threatBudgetMult: number;
  biomeHazardMult: number;
  bossTempoMult: number;
  aiAggressionMult: number;
  rewardSigilBonus: number;
  accent: string;
}

export const DIFFICULTY_ORDER: DifficultyTierId[] = ['sprout', 'warden', 'apex'];

export const DIFFICULTY_TIERS: Record<DifficultyTierId, DifficultyTierDef> = {
  sprout: {
    id: 'sprout',
    name: { fa: 'جوانه (آرام)', en: 'Sprout' },
    description: {
      fa: 'شروع بخشنده‌تر برای شناخت جهان‌ها و هم‌افزایی گیاهان.',
      en: 'Forgiving pacing to learn worlds and botanical combos.',
    },
    enemyHpMult: 0.86,
    enemySpeedMult: 0.9,
    startingDewMult: 1.15,
    threatBudgetMult: 0.72,
    biomeHazardMult: 0.72,
    bossTempoMult: 0.85,
    aiAggressionMult: 0.75,
    rewardSigilBonus: 0,
    accent: '#7ce8a6',
  },
  warden: {
    id: 'warden',
    name: { fa: 'نگهبان (متعادل)', en: 'Warden' },
    description: {
      fa: 'تعادل استاندارد با مدیر موج هوشمند و رفتار تاکتیکی کامل.',
      en: 'Intended tactical balance with full director & AI pressure.',
    },
    enemyHpMult: 1.0,
    enemySpeedMult: 1.0,
    startingDewMult: 1.0,
    threatBudgetMult: 1.0,
    biomeHazardMult: 1.0,
    bossTempoMult: 1.0,
    aiAggressionMult: 1.0,
    rewardSigilBonus: 1,
    accent: '#ffd866',
  },
  apex: {
    id: 'apex',
    name: { fa: 'اوج (چالش‌برانگیز)', en: 'Apex' },
    description: {
      fa: 'ترکیب دشمنان سخت‌تر، فوران‌های شدیدتر و باس‌های سریع‌تر.',
      en: 'Sharper wave compositions, stronger biome hazards & faster bosses.',
    },
    enemyHpMult: 1.16,
    enemySpeedMult: 1.08,
    startingDewMult: 0.92,
    threatBudgetMult: 1.28,
    biomeHazardMult: 1.28,
    bossTempoMult: 1.18,
    aiAggressionMult: 1.25,
    rewardSigilBonus: 2,
    accent: '#ff8a73',
  },
};

/**
 * Deterministic seeded PRNG (Mulberry32) so wave schedules, tests, and replays
 * can be reproduced reliably without relying on uncontrolled Math.random().
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashRunSeed(stageId: string, difficulty: DifficultyTierId, runIndex: number): number {
  const raw = `${stageId}:${difficulty}:${runIndex}`;
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
