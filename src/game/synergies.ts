import type { DefenderId, LocalizedText } from './types';

export type SynergyId =
  | 'steam_burst'
  | 'conductive_storm'
  | 'rootbreaker_furnace'
  | 'prism_canopy'
  | 'aegis_sanctuary'
  | 'thorn_barrage'
  | 'gale_snare';

export interface SynergyDef {
  id: SynergyId;
  name: LocalizedText;
  plants: DefenderId[];
  trigger: LocalizedText;
  effect: LocalizedText;
  weakness: LocalizedText;
  color: string;
  bonusCap: number; // max multiplier bonus (prevents runaway stacking)
}

export const SYNERGY_ORDER: SynergyId[] = [
  'steam_burst',
  'conductive_storm',
  'rootbreaker_furnace',
  'prism_canopy',
  'aegis_sanctuary',
  'thorn_barrage',
  'gale_snare',
];

export const SYNERGIES: Record<SynergyId, SynergyDef> = {
  steam_burst: {
    id: 'steam_burst',
    name: { fa: 'انفجار بخار', en: 'Steam Burst' },
    plants: ['mosskeeper', 'embercup'],
    trigger: { fa: 'برخورد جام اخگر به دشمن کندشده توسط خزه‌بان', en: 'Embercup hits a Mosskeeper-slowed target' },
    effect: { fa: '+۳۵٪ آسیب انفجار بخار (سقف ۱.۳۵×)', en: '+35% AoE steam burst damage (capped 1.35×)' },
    weakness: { fa: 'در برابر دشمنان مقاوم به کندی مثل باس فاز ۱ کمتر فعال می‌شود', en: 'Less reliable vs slow-resistant targets' },
    color: '#ffe4a1',
    bonusCap: 1.35,
  },
  conductive_storm: {
    id: 'conductive_storm',
    name: { fa: 'طوفان رسانا', en: 'Conductive Storm' },
    plants: ['mosskeeper', 'voltfern'],
    trigger: { fa: 'آذرخش سرخس‌رعد روی دشمن خیس/کند یا هنگام سیلاب', en: 'Voltfern chains through slowed or flooded enemies' },
    effect: { fa: '+۱ جهش اضافه و +۲۲٪ آسیب شوک الکتریکی', en: '+1 chain bounce & +22% arc damage' },
    weakness: { fa: 'نیاز به تراکم دشمنان دارد؛ روی تک‌هدف بهینه نیست', en: 'Low value against isolated single threats' },
    color: '#6df6ff',
    bonusCap: 1.22,
  },
  rootbreaker_furnace: {
    id: 'rootbreaker_furnace',
    name: { fa: 'کوره ریشه‌شکن', en: 'Rootbreaker Furnace' },
    plants: ['snaptrap', 'embercup', 'sunspire'],
    trigger: { fa: 'برخورد جام اخگر یا برج‌آفتاب به هدف ریشه‌بندشده', en: 'Embercup/Sunspire strikes a Snaptrap-rooted enemy' },
    effect: { fa: '+۲۶٪ آسیب و شکافتن زره (+۲۰٪ نفوذ)', en: '+26% dmg & +20% armor pierce shred' },
    weakness: { fa: 'دشمنان پرنده و باس‌های مصون از ریشه‌بند اثر نمی‌گیرند', en: 'Flying or root-immune bosses bypass Snaptrap' },
    color: '#ff9c42',
    bonusCap: 1.26,
  },
  prism_canopy: {
    id: 'prism_canopy',
    name: { fa: 'تاج منشوری', en: 'Prism Canopy' },
    plants: ['bloomweaver', 'sunspire'],
    trigger: { fa: 'بافت‌گل همسایهٔ برج‌آفتاب روی همان هدف تمرکز کند', en: 'Bloomweaver adjacent to a focusing Sunspire' },
    effect: { fa: 'افزایش سریع‌تر شارژ پرتو (+۱ پشته اضافه، سقف ۶۰٪)', en: 'Faster solar ramp (+1 extra stack, capped +60%)' },
    weakness: { fa: 'با تغییر مداوم هدف، پشته‌های تمرکز ریست می‌شوند', en: 'Switching targets resets Sunspire stacks' },
    color: '#ff94da',
    bonusCap: 1.6,
  },
  aegis_sanctuary: {
    id: 'aegis_sanctuary',
    name: { fa: 'دژ سبز', en: 'Aegis Sanctuary' },
    plants: ['barkshield', 'willowward'],
    trigger: { fa: 'سپرپوست و بیدپناه هم‌زمان روی یک مدافع اثر داشته باشند', en: 'Barkshield & Willowward cover the same ally' },
    effect: { fa: 'کاهش آسیب مشترک با سقف منصفانه -۳۲٪ (بدون انباشت نامحدود)', en: 'Unified incoming damage cap at -32% DR' },
    weakness: { fa: 'آسیب تهاجمی مستقیم ندارد؛ در برابر ازدحام کند است', en: 'Zero direct DPS; relies on backline carries' },
    color: '#5ef0b8',
    bonusCap: 0.68, // incoming dmg multiplier floor
  },
  thorn_barrage: {
    id: 'thorn_barrage',
    name: { fa: 'رگبار خار', en: 'Thorn Barrage' },
    plants: ['thornlance', 'snaptrap'],
    trigger: { fa: 'نیزه‌خار روی دشمن ریشه‌بندشده توسط دندان‌تله شلیک کند', en: 'Thornlance fires at a Snaptrap-rooted target' },
    effect: { fa: '+۱۸٪ آسیب بحرانی و +۱۲٪ نفوذ به زره', en: '+18% crit bonus & +12% armor pierce' },
    weakness: { fa: 'فقط در خط مستقیم همان مسیر عمل می‌کند', en: 'Limited to straight single-lane fire' },
    color: '#9cff72',
    bonusCap: 1.18,
  },
  gale_snare: {
    id: 'gale_snare',
    name: { fa: 'دام طوفانی', en: 'Gale Snare' },
    plants: ['mosskeeper', 'thornlance', 'voltfern'],
    trigger: { fa: 'زمین‌گیر شدن دشمن پرنده و برخورد سریع در همان مسیر', en: 'Grounding a flyer hit by Thornlance or Voltfern' },
    effect: { fa: 'هدف زمین‌گیر شده +۱۸٪ آسیب بیشتر می‌بیند', en: 'Grounded scouts take +18% exposed damage' },
    weakness: { fa: 'نیازمند حضور دشمنان هوایی مثل لجن‌بال یا بادروان', en: 'Only triggers against aerial scouts' },
    color: '#7efce2',
    bonusCap: 1.18,
  },
};

/** Fair capped incoming-damage multiplier combining Barkshield + Willowward without multiplicative abuse. */
export function resolveDefensiveDamageMultiplier(
  protectedByBarkshield: boolean,
  hasWillowWard: boolean
): { mult: number; triggeredAegis: boolean } {
  if (protectedByBarkshield && hasWillowWard) {
    return { mult: SYNERGIES.aegis_sanctuary.bonusCap, triggeredAegis: true };
  }
  if (protectedByBarkshield) return { mult: 0.78, triggeredAegis: false };
  if (hasWillowWard) return { mult: 0.82, triggeredAegis: false };
  return { mult: 1.0, triggeredAegis: false };
}

/** Fair capped offensive synergy multiplier when a projectile strikes an enemy. */
export function resolveProjectileSynergy(
  kind: 'thorn' | 'ember' | 'spore' | 'bolt' | 'solar',
  targetSlowed: boolean,
  targetRooted: boolean,
  targetForcedGround: boolean,
  inFlood: boolean
): {
  dmgMult: number;
  pierceBonus: number;
  extraBounces: number;
  triggered: SynergyId[];
} {
  let dmgMult = 1;
  let pierceBonus = 0;
  let extraBounces = 0;
  const triggered: SynergyId[] = [];

  if (kind === 'ember' && targetSlowed) {
    dmgMult = Math.max(dmgMult, 1.35);
    triggered.push('steam_burst');
  }
  if ((kind === 'ember' || kind === 'solar') && targetRooted) {
    dmgMult = Math.min(1.48, dmgMult * 1.26);
    pierceBonus += 0.2;
    triggered.push('rootbreaker_furnace');
  }
  if (kind === 'bolt' && (targetSlowed || inFlood)) {
    dmgMult = Math.min(1.38, dmgMult * 1.22);
    extraBounces = 1;
    triggered.push('conductive_storm');
  }
  if (kind === 'thorn' && targetRooted) {
    dmgMult = Math.min(1.35, dmgMult * 1.18);
    pierceBonus += 0.12;
    triggered.push('thorn_barrage');
  }
  if ((kind === 'thorn' || kind === 'bolt') && targetForcedGround) {
    dmgMult = Math.min(1.4, dmgMult * 1.18);
    triggered.push('gale_snare');
  }

  return { dmgMult, pierceBonus, extraBounces, triggered };
}
