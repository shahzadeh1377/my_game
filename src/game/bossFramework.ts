import type { EnemyId, LocalizedText } from './types';

export interface BossPhaseDef {
  phase: 1 | 2 | 3;
  hpThreshold: number; // trigger when hpRatio <= threshold
  label: LocalizedText;
  behaviorShift: LocalizedText;
  speedMult: number;
  attackIntervalMult: number;
  armorValue: number;
  escortIds: EnemyId[];
  biomeHazardLaneShift: boolean; // boss triggers/nudges world hazard on phase transition
  bannerColor: string;
}

export interface BossEncounterDef {
  id: EnemyId;
  title: LocalizedText;
  subtitle: LocalizedText;
  weaknessHint: LocalizedText;
  introBanner: LocalizedText;
  phases: [BossPhaseDef, BossPhaseDef, BossPhaseDef];
}

export const BOSS_ENCOUNTERS: Partial<Record<EnemyId, BossEncounterDef>> = {
  rootmaw: {
    id: 'rootmaw',
    title: { fa: 'ریشه‌بلع باستانی', en: 'Rootmaw, Ancient Devourer' },
    subtitle: { fa: 'ارباب ریشه و زره چوبین', en: 'Lord of Ancient Bark' },
    weaknessHint: {
      fa: 'پرتو متمرکز برج‌آفتاب و نیزه‌خار در فاز ۳ (زره ترک‌خورده) بیشترین آسیب را می‌زنند.',
      en: 'Sunspire beams & Thornlance shred P3 cracked bark.',
    },
    introBanner: {
      fa: 'غرش ریشه — ریشه‌بلع وارد میدان شد!',
      en: 'THE EARTH SHAKES — ROOTMAW EMERGES!',
    },
    phases: [
      {
        phase: 1,
        hpThreshold: 1,
        label: { fa: 'فاز ۱ · سنگر ریشه‌ای', en: 'P1 · Root Bastion' },
        behaviorShift: { fa: 'پیشروی سنگین با زره ۲۵٪', en: 'Heavy march with 25% bark armor' },
        speedMult: 1.0,
        attackIntervalMult: 1.0,
        armorValue: 0.25,
        escortIds: [],
        biomeHazardLaneShift: false,
        bannerColor: '#a6ff78',
      },
      {
        phase: 2,
        hpThreshold: 0.66,
        label: { fa: 'فاز ۲ · خشم ریشه و احضار', en: 'P2 · Root Fury' },
        behaviorShift: { fa: 'سرعت بیشتر + احضار ۲ مهاجم در مسیرهای مجاور', en: '+20% pace + spawns flank Greylings' },
        speedMult: 1.2,
        attackIntervalMult: 0.9,
        armorValue: 0.22,
        escortIds: ['greyling', 'greyling'],
        biomeHazardLaneShift: true,
        bannerColor: '#ff9842',
      },
      {
        phase: 3,
        hpThreshold: 0.33,
        label: { fa: 'فاز ۳ · زره ترک‌خورده', en: 'P3 · Cracked Core' },
        behaviorShift: { fa: 'زره به ۱۲٪ می‌افتد اما ضربات سریع‌تر و سنگین‌تر می‌شوند', en: 'Armor drops to 12%; faster sweeping slams' },
        speedMult: 1.28,
        attackIntervalMult: 0.76,
        armorValue: 0.12,
        escortIds: [],
        biomeHazardLaneShift: true,
        bannerColor: '#fff199',
      },
    ],
  },
  vesperion: {
    id: 'vesperion',
    title: { fa: 'وسپریون، شبح شب‌تاب', en: 'Vesperion, Moonveil Regent' },
    subtitle: { fa: 'ارباب مه و جادوی سکوت', en: 'Archon of Lunar Mist' },
    weaknessHint: {
      fa: 'سرخس‌رعد و برج‌آفتاب در مه ماهتابی +۲۰٪ قدرتمندترند.',
      en: 'Voltfern & Sunspire surge inside lunar mist.',
    },
    introBanner: {
      fa: 'پرده شب فرود آمد — وسپریون بیدار شد!',
      en: 'MOONVEIL FALLS — VESPERION AWAKENS!',
    },
    phases: [
      {
        phase: 1,
        hpThreshold: 1,
        label: { fa: 'فاز ۱ · نگهبان ماهتاب', en: 'P1 · Lunar Sentinel' },
        behaviorShift: { fa: 'زره ۳۰٪ همراه با هاله محافظ مه', en: '30% armor shielded by lunar haze' },
        speedMult: 1.0,
        attackIntervalMult: 1.0,
        armorValue: 0.3,
        escortIds: [],
        biomeHazardLaneShift: false,
        bannerColor: '#88e0ff',
      },
      {
        phase: 2,
        hpThreshold: 0.66,
        label: { fa: 'فاز ۲ · طوفان بال‌های شب', en: 'P2 · Dusk Swarm' },
        behaviorShift: { fa: 'احضار سکوت‌کلاه/بادروان برای فشار هم‌زمان', en: 'Calls Sporehex & Galewisp escorts' },
        speedMult: 1.22,
        attackIntervalMult: 0.88,
        armorValue: 0.24,
        escortIds: ['sporehex', 'galewisp'],
        biomeHazardLaneShift: true,
        bannerColor: '#7cf5ff',
      },
      {
        phase: 3,
        hpThreshold: 0.33,
        label: { fa: 'فاز ۳ · فروپاشی نقاب ماه', en: 'P3 · Veil Shattered' },
        behaviorShift: { fa: 'زره به ۱۰٪ کاهش می‌یابد؛ آسیب‌پذیری کامل برابر نور', en: 'Armor cracks to 10%; exposed to solar fire' },
        speedMult: 1.32,
        attackIntervalMult: 0.75,
        armorValue: 0.1,
        escortIds: [],
        biomeHazardLaneShift: true,
        bannerColor: '#e6c2ff',
      },
    ],
  },
  pyrecolossus: {
    id: 'pyrecolossus',
    title: { fa: 'غول اخگر، تیتان خاکستر', en: 'Pyrecolossus, Ash Titan' },
    subtitle: { fa: 'پادشاه گدازه و خاکستر', en: 'Sovereign of the Ashen Bloom' },
    weaknessHint: {
      fa: 'از گره‌های ریشه و ترکیب رگبار یخ + آذرخش بهره ببرید؛ در فاز ۳ سپرش می‌شکند.',
      en: 'Claim Ashen root nodes & stack slow + lightning combos.',
    },
    introBanner: {
      fa: 'آتشفشان خروشید — غول اخگر وارد شد!',
      en: 'THE CALDERA ROARS — PYRECOLOSSUS RISES!',
    },
    phases: [
      {
        phase: 1,
        hpThreshold: 1,
        label: { fa: 'فاز ۱ · پوسته سنگ‌گداز', en: 'P1 · Obsidian Shell' },
        behaviorShift: { fa: 'زره ۳۵٪ و گام‌های لرزاننده زمین', en: '35% armor & earth-shaking stomps' },
        speedMult: 1.0,
        attackIntervalMult: 1.0,
        armorValue: 0.35,
        escortIds: [],
        biomeHazardLaneShift: false,
        bannerColor: '#ff9640',
      },
      {
        phase: 2,
        hpThreshold: 0.66,
        label: { fa: 'فاز ۲ · یورش خاکستر', en: 'P2 · Cinder Stampede' },
        behaviorShift: { fa: 'احضار دو جرقه اخگر و فعال‌سازی نبض خاکستر', en: 'Summons volatile Cinderimps & ash surge' },
        speedMult: 1.24,
        attackIntervalMult: 0.86,
        armorValue: 0.28,
        escortIds: ['cinderimp', 'cinderimp'],
        biomeHazardLaneShift: true,
        bannerColor: '#ffd566',
      },
      {
        phase: 3,
        hpThreshold: 0.33,
        label: { fa: 'فاز ۳ · هسته برهنه', en: 'P3 · Molten Core Exposed' },
        behaviorShift: { fa: 'زره ۱۴٪ اما سرعت حمله بسیار بالا!', en: 'Armor melts to 14%; rapid magma slams!' },
        speedMult: 1.35,
        attackIntervalMult: 0.72,
        armorValue: 0.14,
        escortIds: [],
        biomeHazardLaneShift: true,
        bannerColor: '#fffaad',
      },
    ],
  },
};
