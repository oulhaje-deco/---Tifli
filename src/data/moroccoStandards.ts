import { VaccineEntry } from '../types/tifli';

/**
 * Official Moroccan Ministry of Health National Immunization Schedule
 * جدول التلقيحات الرسمي في المغرب
 */
export function buildMoroccoVaccineSchedule(): VaccineEntry[] {
  return [
    {
      id: 'vac-birth',
      stageLabel: 'الولادة',
      ageWeeks: 0,
      name: 'BCG + HBV (الولادة)',
      details: 'تلقيح ضد السل والتهاب الكبد B',
      done: false,
    },
    {
      id: 'vac-6w',
      stageLabel: '6 أسابيع',
      ageWeeks: 6,
      name: 'الجرعة 1 (شهر ونصف)',
      details: 'DTC + Polio + Hib + HBV + Pneumo + Rota',
      done: false,
    },
    {
      id: 'vac-10w',
      stageLabel: '10 أسابيع',
      ageWeeks: 10,
      name: 'الجرعة 2 (شهرين ونصف)',
      details: 'DTC + Polio + Hib + HBV + Pneumo + Rota',
      done: false,
    },
    {
      id: 'vac-14w',
      stageLabel: '14 أسبوع',
      ageWeeks: 14,
      name: 'الجرعة 3 (3 شهور ونصف)',
      details: 'DTC + Polio + Hib + HBV + Pneumo + VPI',
      done: false,
    },
    {
      id: 'vac-9m',
      stageLabel: '9 أشهر',
      ageMonths: 9,
      name: 'تلقيح 9 شهور (RR1)',
      details: 'ضد بوحمرون (الحصبة) والحميراء + فيتامين A',
      done: false,
    },
    {
      id: 'vac-18m',
      stageLabel: '18 شهر',
      ageMonths: 18,
      name: 'تذكير 18 شهر (RR2)',
      details: 'تذكير DTC + Polio + الجرعة الثانية بوحمرون',
      done: false,
    },
    {
      id: 'vac-5y',
      stageLabel: '5 سنوات',
      ageMonths: 60,
      name: 'تذكير 5 سنين',
      details: 'تذكير ما قبل المدرسة: DTC + Polio',
      done: false,
    },
  ];
}

export interface GrowthRefPoint {
  month: number;
  weightBoy: number;
  weightGirl: number;
  heightBoy: number;
  heightGirl: number;
  headBoy: number;
  headGirl: number;
}

/**
 * WHO / Morocco Ministry of Health reference medians (months 0 to 60)
 */
export const MOROCCO_GROWTH_REF: GrowthRefPoint[] = [
  { month: 0, weightBoy: 3.3, weightGirl: 3.2, heightBoy: 49.9, heightGirl: 49.1, headBoy: 34.5, headGirl: 33.9 },
  { month: 1, weightBoy: 4.5, weightGirl: 4.2, heightBoy: 54.7, heightGirl: 53.7, headBoy: 37.3, headGirl: 36.5 },
  { month: 2, weightBoy: 5.6, weightGirl: 5.1, heightBoy: 58.4, heightGirl: 57.1, headBoy: 39.1, headGirl: 38.3 },
  { month: 3, weightBoy: 6.4, weightGirl: 5.8, heightBoy: 61.4, heightGirl: 59.8, headBoy: 40.5, headGirl: 39.5 },
  { month: 4, weightBoy: 7.0, weightGirl: 6.4, heightBoy: 63.9, heightGirl: 62.1, headBoy: 41.6, headGirl: 40.6 },
  { month: 6, weightBoy: 7.9, weightGirl: 7.3, heightBoy: 67.6, heightGirl: 65.7, headBoy: 43.3, headGirl: 42.2 },
  { month: 8, weightBoy: 8.6, weightGirl: 7.9, heightBoy: 70.6, heightGirl: 68.7, headBoy: 44.5, headGirl: 43.4 },
  { month: 9, weightBoy: 8.9, weightGirl: 8.2, heightBoy: 72.0, heightGirl: 70.1, headBoy: 45.0, headGirl: 43.8 },
  { month: 12, weightBoy: 9.6, weightGirl: 8.9, heightBoy: 75.7, heightGirl: 74.0, headBoy: 46.1, headGirl: 44.9 },
  { month: 15, weightBoy: 10.3, weightGirl: 9.6, heightBoy: 79.1, heightGirl: 77.5, headBoy: 46.8, headGirl: 45.6 },
  { month: 18, weightBoy: 10.9, weightGirl: 10.2, heightBoy: 82.3, heightGirl: 80.7, headBoy: 47.4, headGirl: 46.2 },
  { month: 24, weightBoy: 12.2, weightGirl: 11.5, heightBoy: 87.8, heightGirl: 86.4, headBoy: 48.3, headGirl: 47.2 },
  { month: 36, weightBoy: 14.3, weightGirl: 13.9, heightBoy: 96.1, heightGirl: 95.1, headBoy: 49.5, headGirl: 48.5 },
  { month: 48, weightBoy: 16.3, weightGirl: 16.1, heightBoy: 103.3, heightGirl: 102.7, headBoy: 50.2, headGirl: 49.3 },
  { month: 60, weightBoy: 18.3, weightGirl: 18.2, heightBoy: 110.0, heightGirl: 109.4, headBoy: 50.7, headGirl: 49.9 },
];

export function interpolateRef(month: number, gender: 'boy' | 'girl') {
  const clamped = Math.max(0, Math.min(60, month));
  let lower = MOROCCO_GROWTH_REF[0];
  let upper = MOROCCO_GROWTH_REF[MOROCCO_GROWTH_REF.length - 1];
  for (let i = 0; i < MOROCCO_GROWTH_REF.length - 1; i++) {
    const cur = MOROCCO_GROWTH_REF[i];
    const nxt = MOROCCO_GROWTH_REF[i + 1];
    if (clamped >= cur.month && clamped <= nxt.month) {
      lower = cur;
      upper = nxt;
      break;
    }
  }
  const span = upper.month - lower.month || 1;
  const ratio = (clamped - lower.month) / span;
  const wL = gender === 'boy' ? lower.weightBoy : lower.weightGirl;
  const wU = gender === 'boy' ? upper.weightBoy : upper.weightGirl;
  const hL = gender === 'boy' ? lower.heightBoy : lower.heightGirl;
  const hU = gender === 'boy' ? upper.heightBoy : upper.heightGirl;
  const hdL = gender === 'boy' ? lower.headBoy : lower.headGirl;
  const hdU = gender === 'boy' ? upper.headBoy : upper.headGirl;
  return {
    weight: Number((wL + (wU - wL) * ratio).toFixed(2)),
    height: Number((hL + (hU - hL) * ratio).toFixed(1)),
    head: Number((hdL + (hdU - hdL) * ratio).toFixed(1)),
  };
}

export function compareWithMoroccoAverage(
  actual: number,
  expected: number,
  tolerancePercent = 0.08
): { label: string; tone: 'average' | 'below' | 'above' } {
  const ratio = (actual - expected) / (expected || 1);
  if (Math.abs(ratio) <= tolerancePercent) {
    return { label: 'متوسط', tone: 'average' };
  }
  if (ratio < -tolerancePercent) {
    return { label: 'أقل من المتوسط', tone: 'below' };
  }
  return { label: 'أكثر من المتوسط', tone: 'above' };
}

export interface ToothDefinition {
  id: string;
  arch: 'upper' | 'lower';
  label: string;
  typicalMonths: string;
  cx: number;
  cy: number;
}

/**
 * 20 primary (baby) teeth arranged in an ergonomic SVG smile map
 */
export const BABY_TEETH: ToothDefinition[] = [
  // Upper arch (from right to left in viewer coordinates)
  { id: 'u-m2-r', arch: 'upper', label: 'ضرسة خلفية يمين (فوق)', typicalMonths: '25-33 شهر', cx: 48, cy: 112 },
  { id: 'u-m1-r', arch: 'upper', label: 'ضرسة أولى يمين (فوق)', typicalMonths: '13-19 شهر', cx: 64, cy: 84 },
  { id: 'u-c-r', arch: 'upper', label: 'ناب يمين (فوق)', typicalMonths: '16-22 شهر', cx: 88, cy: 61 },
  { id: 'u-li-r', arch: 'upper', label: 'سنينة جانبية يمين (فوق)', typicalMonths: '9-13 شهر', cx: 116, cy: 46 },
  { id: 'u-ci-r', arch: 'upper', label: 'سنينة وسطى يمين (فوق)', typicalMonths: '8-12 شهر', cx: 146, cy: 38 },
  { id: 'u-ci-l', arch: 'upper', label: 'سنينة وسطى يسار (فوق)', typicalMonths: '8-12 شهر', cx: 174, cy: 38 },
  { id: 'u-li-l', arch: 'upper', label: 'سنينة جانبية يسار (فوق)', typicalMonths: '9-13 شهر', cx: 204, cy: 46 },
  { id: 'u-c-l', arch: 'upper', label: 'ناب يسار (فوق)', typicalMonths: '16-22 شهر', cx: 232, cy: 61 },
  { id: 'u-m1-l', arch: 'upper', label: 'ضرسة أولى يسار (فوق)', typicalMonths: '13-19 شهر', cx: 256, cy: 84 },
  { id: 'u-m2-l', arch: 'upper', label: 'ضرسة خلفية يسار (فوق)', typicalMonths: '25-33 شهر', cx: 272, cy: 112 },

  // Lower arch
  { id: 'l-m2-r', arch: 'lower', label: 'ضرسة خلفية يمين (تحت)', typicalMonths: '23-31 شهر', cx: 48, cy: 158 },
  { id: 'l-m1-r', arch: 'lower', label: 'ضرسة أولى يمين (تحت)', typicalMonths: '14-18 شهر', cx: 64, cy: 186 },
  { id: 'l-c-r', arch: 'lower', label: 'ناب يمين (تحت)', typicalMonths: '17-23 شهر', cx: 88, cy: 209 },
  { id: 'l-li-r', arch: 'lower', label: 'سنينة جانبية يمين (تحت)', typicalMonths: '10-16 شهر', cx: 116, cy: 224 },
  { id: 'l-ci-r', arch: 'lower', label: 'سنينة وسطى يمين (تحت)', typicalMonths: '6-10 شهر', cx: 146, cy: 232 },
  { id: 'l-ci-l', arch: 'lower', label: 'سنينة وسطى يسار (تحت)', typicalMonths: '6-10 شهر', cx: 174, cy: 232 },
  { id: 'l-li-l', arch: 'lower', label: 'سنينة جانبية يسار (تحت)', typicalMonths: '10-16 شهر', cx: 204, cy: 224 },
  { id: 'l-c-l', arch: 'lower', label: 'ناب يسار (تحت)', typicalMonths: '17-23 شهر', cx: 232, cy: 209 },
  { id: 'l-m1-l', arch: 'lower', label: 'ضرسة أولى يسار (تحت)', typicalMonths: '14-18 شهر', cx: 256, cy: 186 },
  { id: 'l-m2-l', arch: 'lower', label: 'ضرسة خلفية يسار (تحت)', typicalMonths: '23-31 شهر', cx: 272, cy: 158 },
];

export const DEFAULT_MILESTONES = [
  { key: 'sat', label: 'قلس (جلس بوحدو)' },
  { key: 'crawled', label: 'حبا' },
  { key: 'stood', label: 'وقف' },
  { key: 'walked', label: 'مشا' },
  { key: 'said_mama', label: 'قال ماما' },
  { key: 'said_baba', label: 'قال بابا' },
];
