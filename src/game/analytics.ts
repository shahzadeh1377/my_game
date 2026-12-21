import type { DefenderId, LocalizedText } from './types';
import type { SynergyId } from './synergies';
import type { StageObjectiveProgress } from './objectives';

export interface RunSummaryReport {
  won: boolean;
  stageId: string;
  difficulty: string;
  elapsedSeconds: number;
  enemiesDefeated: number;
  enemiesLeaked: number;
  defendersLost: number;
  dewCollected: number;
  totalDamageDealt: number;
  totalSynergies: number;
  synergyBreakdown: Partial<Record<SynergyId, number>>;
  plantStats: Array<{
    id: DefenderId;
    count: number;
    kills: number;
    damage: number;
  }>;
  topPlantId: DefenderId | null;
  biomeActivations: number;
  objectives: StageObjectiveProgress[];
  strengths: LocalizedText[];
  weaknesses: LocalizedText[];
  worldEventsTriggered?: number;
  worldEventsClaimed?: number;
  livingWorldDewBonus?: number;
  combatMomentsCount?: number;
}

export function buildRunDiagnostics(report: Omit<RunSummaryReport, 'strengths' | 'weaknesses'>): {
  strengths: LocalizedText[];
  weaknesses: LocalizedText[];
} {
  const strengths: LocalizedText[] = [];
  const weaknesses: LocalizedText[] = [];

  if (report.enemiesLeaked === 0 && report.won) {
    strengths.push({
      fa: 'دفاع بی‌نقص بدون حتی یک نشت دشمن.',
      en: 'Flawless line — zero leaked enemies.',
    });
  } else if (report.enemiesLeaked > 0) {
    weaknesses.push({
      fa: `${report.enemiesLeaked} دشمن از خطوط عبور کردند؛ جناح‌های کم‌تراکم را تقویت کنید.`,
      en: `${report.enemiesLeaked} enemies breached; reinforce quieter flank lanes.`,
    });
  }

  if (report.totalSynergies >= 3) {
    strengths.push({
      fa: `هماهنگی عالی با ${report.totalSynergies} هم‌افزایی گیاهی فعال.`,
      en: `Strong botanical pairing (${report.totalSynergies} combos triggered).`,
    });
  } else {
    weaknesses.push({
      fa: 'ترکیب گیاهان کم بود؛ خزه‌بان + جام اخگر/سرخس‌رعد آسیب را بسیار بالاتر می‌برد.',
      en: 'Low combo count; pair Mosskeeper with Embercup or Voltfern.',
    });
  }

  const distinctPlants = report.plantStats.length;
  if (distinctPlants >= 4) {
    strengths.push({
      fa: `تنوع تاکتیکی بالا (${distinctPlants} نوع مدافع مختلف).`,
      en: `Balanced roster (${distinctPlants} distinct defenders deployed).`,
    });
  } else if (distinctPlants <= 2 && report.totalDamageDealt > 0) {
    weaknesses.push({
      fa: 'وابستگی زیاد به ۱-۲ گیاه؛ در موج‌های سخت‌تر ضدزره یا کنترل‌کننده اضافه کنید.',
      en: 'Heavy reliance on 1-2 plant types; mix in control or armor pierce.',
    });
  }

  if (report.defendersLost >= 2) {
    weaknesses.push({
      fa: `${report.defendersLost} مدافع از بین رفتند؛ سپرپوست یا بیدپناه جلوی خط فشار کمک می‌کند.`,
      en: `${report.defendersLost} defenders fell; anchor contested lanes with Barkshield/Willowward.`,
    });
  } else if (report.won && report.defendersLost === 0) {
    strengths.push({
      fa: 'هیچ گیاهی در نبرد از دست نرفت!',
      en: 'Zero defenders lost across the entire run!',
    });
  }

  if (strengths.length === 0) {
    strengths.push({
      fa: `${report.enemiesDefeated} دشمن نابود و ${report.dewCollected} شبنم جمع‌آوری شد.`,
      en: `Defeated ${report.enemiesDefeated} enemies and gathered ${report.dewCollected} Dewlight.`,
    });
  }

  return { strengths: strengths.slice(0, 3), weaknesses: weaknesses.slice(0, 3) };
}
