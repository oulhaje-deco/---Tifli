import { AppLanguage, VaccineEntry } from '../types/tifli';
import { LANGUAGE_OPTIONS, Translations } from './dictTypes';
import { ar } from './locales/ar';
import { de } from './locales/de';
import { en } from './locales/en';
import { es } from './locales/es';
import { fr } from './locales/fr';
import { it } from './locales/it';
import { nl } from './locales/nl';
import { tzm } from './locales/tzm';

export { LANGUAGE_OPTIONS };
export type { Translations };

const DICTS: Record<AppLanguage, Translations> = {
  ar,
  fr,
  en,
  es,
  tzm,
  nl,
  de,
  it,
};

export function isValidLanguage(code: unknown): code is AppLanguage {
  return (
    code === 'ar' ||
    code === 'fr' ||
    code === 'en' ||
    code === 'es' ||
    code === 'tzm' ||
    code === 'nl' ||
    code === 'de' ||
    code === 'it'
  );
}

export function getTranslations(lang: AppLanguage = 'ar'): Translations {
  return DICTS[lang] || ar;
}

export function getLanguageDir(lang: AppLanguage = 'ar'): 'rtl' | 'ltr' {
  return lang === 'ar' ? 'rtl' : 'ltr';
}

export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) =>
    key in vars ? String(vars[key]) : `{${key}}`
  );
}

export function translateVaccine(v: VaccineEntry, t: Translations): {
  stageLabel: string;
  name: string;
  details: string;
} {
  return (
    t.health.vaccinesMap[v.id] || {
      stageLabel: v.stageLabel,
      name: v.name,
      details: v.details,
    }
  );
}

export function translateToothLabel(id: string, fallback: string, t: Translations): string {
  return t.milestones.teethLabels[id] || fallback;
}

export function translateMilestoneLabel(key: string, fallback: string, t: Translations): string {
  return t.milestones.defaultMilestones[key] || fallback;
}

export function formatDateLocalized(dateStr: string, lang: AppLanguage = 'ar'): string {
  if (!dateStr) return '';
  const d = dateStr.length === 10 ? new Date(`${dateStr}T12:00:00`) : new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  const t = getTranslations(lang);
  return `${d.getDate()} ${t.common.months[d.getMonth()]} ${d.getFullYear()}`;
}

export function calculateAgeLocalized(
  birthDateStr: string,
  lang: AppLanguage = 'ar',
  refDate?: Date | string
): {
  years: number;
  months: number;
  days: number;
  totalMonths: number;
  totalDays: number;
  label: string;
} {
  const t = getTranslations(lang);
  if (!birthDateStr) {
    return { years: 0, months: 0, days: 0, totalMonths: 0, totalDays: 0, label: t.common.unspecified };
  }
  const birth = new Date(`${birthDateStr}T00:00:00`);
  const ref = refDate
    ? typeof refDate === 'string'
      ? new Date(refDate.length === 10 ? `${refDate}T12:00:00` : refDate)
      : refDate
    : new Date();

  if (Number.isNaN(birth.getTime()) || ref < birth) {
    return { years: 0, months: 0, days: 0, totalMonths: 0, totalDays: 0, label: t.common.newborn };
  }

  let years = ref.getFullYear() - birth.getFullYear();
  let months = ref.getMonth() - birth.getMonth();
  let days = ref.getDate() - birth.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonth = new Date(ref.getFullYear(), ref.getMonth(), 0);
    days += prevMonth.getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const totalDays = Math.floor((ref.getTime() - birth.getTime()) / (1000 * 60 * 60 * 24));
  const totalMonths = Number((totalDays / 30.4375).toFixed(1));

  const parts: string[] = [];
  if (years > 0) {
    parts.push(
      years === 1
        ? t.common.yearOne
        : years === 2
          ? t.common.yearTwo
          : fmt(t.common.yearsMany, { n: years })
    );
  }
  if (months > 0) {
    parts.push(
      months === 1
        ? t.common.monthOne
        : months === 2
          ? t.common.monthTwo
          : fmt(t.common.monthsMany, { n: months })
    );
  }
  if (days > 0 || parts.length === 0) {
    parts.push(
      days === 1
        ? t.common.dayOne
        : days === 2
          ? t.common.dayTwo
          : days <= 10
            ? fmt(t.common.daysFew, { n: days })
            : fmt(t.common.daysMany, { n: days })
    );
  }

  return {
    years,
    months,
    days,
    totalMonths,
    totalDays,
    label: parts.join(t.common.andJoiner),
  };
}

export function formatDaysRemainingLocalized(days: number, lang: AppLanguage = 'ar'): string {
  const t = getTranslations(lang);
  if (days === 0) return t.common.today;
  if (days === 1) return t.common.tomorrow;
  if (days === 2) return t.common.inTwoDays;
  if (days > 2) return fmt(t.common.inDays, { n: days });
  const abs = Math.abs(days);
  if (abs === 1) return t.common.yesterday;
  if (abs === 2) return t.common.twoDaysAgo;
  return fmt(t.common.agoDays, { n: abs });
}

export function formatDurationLocalized(totalMinutes: number, lang: AppLanguage = 'ar'): string {
  const t = getTranslations(lang);
  const mins = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} ${t.common.minShort}`;
  if (m === 0) return `${h} ${t.common.hourShort}`;
  return `${h} ${t.common.hourShort} ${m} ${t.common.minShort}`;
}

export function formatTimeAgoLocalized(iso: string, lang: AppLanguage = 'ar'): string {
  const t = getTranslations(lang);
  const diffMin = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diffMin < 1) return t.common.now;
  if (diffMin < 60) return fmt(t.common.agoMin, { n: diffMin });
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  if (h < 24) {
    return m > 0
      ? fmt(t.common.agoHoursMin, { h, m })
      : fmt(t.common.agoHours, { n: h });
  }
  const d = Math.floor(h / 24);
  return d === 1 ? t.common.yesterday : fmt(t.common.agoDays, { n: d });
}
