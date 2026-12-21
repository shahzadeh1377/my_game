import type { LocalizedText } from './types';

export type StageObjectiveId =
  | 'keep_all_hearts'
  | 'no_lost_plants'
  | 'trigger_synergies'
  | 'reserve_dewlight'
  | 'master_biome'
  | 'clear_under_time';

export interface StageObjectiveProgress {
  id: StageObjectiveId;
  title: LocalizedText;
  target: number;
  current: number;
  completed: boolean;
  failed: boolean;
}

export interface ObjectiveStatsInput {
  hearts: number;
  maxHearts: number;
  lostDefenders: number;
  totalSynergies: number;
  dewlight: number;
  biomeActivations: number;
  elapsedSimTime: number;
}

export function createStageObjectives(stageId: string, maxHearts = 3): StageObjectiveProgress[] {
  const byStage: Record<string, Array<{ id: StageObjectiveId; target: number }>> = {
    courtyard: [
      { id: 'keep_all_hearts', target: maxHearts },
      { id: 'reserve_dewlight', target: 150 },
    ],
    glasswater: [
      { id: 'no_lost_plants', target: 0 },
      { id: 'trigger_synergies', target: 3 },
    ],
    emberroot: [
      { id: 'keep_all_hearts', target: maxHearts },
      { id: 'master_biome', target: 2 },
    ],
    moonveil: [
      { id: 'trigger_synergies', target: 4 },
      { id: 'clear_under_time', target: 220 },
    ],
    sunken: [
      { id: 'no_lost_plants', target: 0 },
      { id: 'trigger_synergies', target: 5 },
    ],
    ashen: [
      { id: 'keep_all_hearts', target: maxHearts },
      { id: 'trigger_synergies', target: 6 },
    ],
  };

  const titles: Record<StageObjectiveId, LocalizedText> = {
    keep_all_hearts: { fa: 'حفظ تمام ۳ قلب دانه', en: 'Keep all 3 Seed Hearts' },
    no_lost_plants: { fa: 'بدون از دست دادن مدافع', en: 'Lose zero defenders' },
    trigger_synergies: { fa: 'فعال‌سازی هم‌افزایی گیاهی', en: 'Trigger Botanical Synergies' },
    reserve_dewlight: { fa: 'ذخیرهٔ حداقل ۱۵۰ شبنم در پایان', en: 'Hold 150+ Dewlight at clear' },
    master_biome: { fa: 'عبور از ۲ چرخه محیطی جهان', en: 'Survive 2+ Biome cycles' },
    clear_under_time: { fa: 'پاک‌سازی در کمتر از ۲۲۰ ثانیه', en: 'Clear under 220s' },
  };

  const defs = byStage[stageId] ?? byStage.courtyard;
  return defs.map((d) => ({
    id: d.id,
    title: titles[d.id],
    target: d.target,
    current: d.id === 'keep_all_hearts' ? maxHearts : 0,
    completed: d.id === 'keep_all_hearts' || d.id === 'no_lost_plants',
    failed: false,
  }));
}

export function evaluateStageObjectives(
  objectives: StageObjectiveProgress[],
  stats: ObjectiveStatsInput
): StageObjectiveProgress[] {
  return objectives.map((obj) => {
    if (obj.id === 'keep_all_hearts') {
      const ok = stats.hearts >= stats.maxHearts;
      return { ...obj, current: stats.hearts, completed: ok, failed: !ok };
    }
    if (obj.id === 'no_lost_plants') {
      const ok = stats.lostDefenders === 0;
      return { ...obj, current: stats.lostDefenders, completed: ok, failed: !ok };
    }
    if (obj.id === 'trigger_synergies') {
      return {
        ...obj,
        current: stats.totalSynergies,
        completed: stats.totalSynergies >= obj.target,
        failed: false,
      };
    }
    if (obj.id === 'reserve_dewlight') {
      return {
        ...obj,
        current: Math.floor(stats.dewlight),
        completed: stats.dewlight >= obj.target,
        failed: false,
      };
    }
    if (obj.id === 'master_biome') {
      return {
        ...obj,
        current: stats.biomeActivations,
        completed: stats.biomeActivations >= obj.target,
        failed: false,
      };
    }
    // clear_under_time
    const within = stats.elapsedSimTime <= obj.target;
    return {
      ...obj,
      current: Math.floor(stats.elapsedSimTime),
      completed: within,
      failed: !within,
    };
  });
}
