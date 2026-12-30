import {
  calculateAgeLocalized,
  fmt,
  formatDateLocalized,
  formatDaysRemainingLocalized,
  formatDurationLocalized,
  getTranslations,
  isValidLanguage,
  translateVaccine,
  type Translations,
} from '../i18n';
import type { AppLanguage, TifliDB } from '../types/tifli';
import {
  daysUntilDate,
  formatTimeHM,
  getVaccineExpectedDate,
  isSameDay,
  todayISO,
} from './dateUtils';
import { detectLanguageFromText } from './speechHelper';

export interface BabyAssistantSnapshot {
  name: string;
  age: string;
  gender: string;
  weight: string;
  height: string;
  headCm: string;
  feedsToday: string;
  sleepToday: string;
  diapersToday: string;
  nextVaccine: string;
  medicine: string;
  latestFever: string;
  allergies: string;
  mealsToday: string;
  upcomingAppointment: string;
}

export interface AssistantSource {
  url: string;
  title?: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: 'data' | 'gemini';
  sources?: AssistantSource[];
  lang?: AppLanguage;
  isError?: boolean;
  timestamp: string;
}

export interface AskAssistantResult {
  answer: string;
  source: 'data' | 'gemini';
  detectedLang: AppLanguage;
  sources?: AssistantSource[];
}

export function buildBabyAssistantData(
  db: TifliDB,
  lang: AppLanguage,
  t: Translations
): BabyAssistantSnapshot {
  const today = todayISO();
  const age = calculateAgeLocalized(db.baby.birthDate, lang).label;

  // Latest growth record
  const sortedGrowth = [...db.growth].sort((a, b) => b.date.localeCompare(a.date));
  const latestGrowth = sortedGrowth[0];
  const weight = latestGrowth ? `${latestGrowth.weightKg} ${t.common.kg}` : t.common.unspecified;
  const height = latestGrowth?.heightCm ? `${latestGrowth.heightCm} ${t.common.cm}` : t.common.unspecified;
  const headCm = latestGrowth?.headCm ? `${latestGrowth.headCm} ${t.common.cm}` : t.common.unspecified;

  // Feeds today
  const todayFeeds = db.feeds
    .filter((f) => isSameDay(f.time, today))
    .sort((a, b) => b.time.localeCompare(a.time));
  const lastFeed = todayFeeds[0];
  let feedsToday = `${todayFeeds.length}/8`;
  if (lastFeed) {
    const amountPart = lastFeed.amountMl
      ? `${lastFeed.amountMl}${t.common.ml}`
      : lastFeed.durationMin
        ? `${lastFeed.durationMin}${t.common.minShort}`
        : '';
    const timePart = formatTimeHM(lastFeed.time);
    const detail = [amountPart, timePart].filter(Boolean).join(' · ');
    if (detail) {
      feedsToday = `${todayFeeds.length}/8 — ${detail}`;
    }
  }

  // Sleep today
  const todaySleeps = db.sleeps.filter((s) => isSameDay(s.startAt, today) || (s.endAt && isSameDay(s.endAt, today)));
  const totalSleepMin = todaySleeps.reduce((sum, s) => {
    const start = new Date(s.startAt).getTime();
    const end = s.endAt ? new Date(s.endAt).getTime() : Date.now();
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return sum;
    return sum + Math.round((end - start) / 60000);
  }, 0);
  const sleepToday = formatDurationLocalized(totalSleepMin, lang);

  // Diapers today
  const todayDiapers = db.diapers.filter((d) => isSameDay(d.time, today));
  const wetCount = todayDiapers.filter((d) => d.type === 'wet' || d.type === 'both').length;
  const poopCount = todayDiapers.filter((d) => d.type === 'poop' || d.type === 'both').length;
  const diapersToday = `${todayDiapers.length}/${db.diaperStock.dailyTarget} (${t.diapers.wetBtn}: ${wetCount}, ${t.diapers.poopBtn}: ${poopCount})`;

  // Next pending vaccine
  const nextVac = db.vaccines
    .filter((v) => !v.done)
    .map((v) => {
      const expectedDate = getVaccineExpectedDate(db.baby.birthDate, v);
      const diff = daysUntilDate(expectedDate);
      return { v, diff };
    })
    .sort((a, b) => a.diff - b.diff)[0];
  let nextVaccine = t.common.none;
  if (nextVac) {
    const tv = translateVaccine(nextVac.v, t);
    nextVaccine = `${tv.stageLabel} - ${tv.name} - ${formatDaysRemainingLocalized(nextVac.diff, lang)}`;
  }

  // Active medicines
  const activeMeds = db.medicines.filter((m) => m.active);
  const medicine =
    activeMeds.length > 0
      ? activeMeds
          .map((m) => {
            const givenToday = m.lastGivenAt ? isSameDay(m.lastGivenAt, today) : false;
            return `${m.name} - ${givenToday ? t.assistant.medGiven : t.assistant.medPending}`;
          })
          .join(' | ')
      : t.common.none;

  // Latest fever
  const latestFeverRec = [...db.fevers].sort((a, b) => b.dateTime.localeCompare(a.dateTime))[0];
  const latestFever = latestFeverRec
    ? `${latestFeverRec.tempC}°C (${formatDateLocalized(latestFeverRec.dateTime, lang)} ${formatTimeHM(latestFeverRec.dateTime)})`
    : t.common.none;

  // Allergies
  const allergies = db.baby.allergies?.trim() || t.print.noAllergies;

  // Meals today
  const todayMeals = db.meals.filter((m) => m.date === today);
  const mealsToday =
    todayMeals.length > 0
      ? todayMeals.map((m) => m.food).join(', ')
      : t.common.none;

  // Upcoming appointment
  const nextAppt = [...db.appointments]
    .filter((a) => daysUntilDate(a.date) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const upcomingAppointment = nextAppt
    ? `${formatDateLocalized(nextAppt.date, lang)} ${nextAppt.time} (${nextAppt.reason})`
    : t.common.none;

  return {
    name: db.baby.name,
    age,
    gender: db.baby.gender === 'girl' ? t.common.girl : t.common.boy,
    weight,
    height,
    headCm,
    feedsToday,
    sleepToday,
    diapersToday,
    nextVaccine,
    medicine,
    latestFever,
    allergies,
    mealsToday,
    upcomingAppointment,
  };
}

// If the question mentions any symptom, advice, or "why" question, send directly to Gemini
// so medical safety warnings and nuanced guidance are always given properly.
const MEDICAL_OR_OPEN_KEYWORDS = [
  'سخون', 'حرار', 'مريض', 'طبيب', 'علاش', 'كيفاش', 'واش عادي', 'واش مزيان', 'تنفس', 'كيتنفس',
  'كيتقيأ', 'تقيا', 'رد', 'إسهال', 'كيبكي', 'بكاء', 'دم', 'حساس', 'طفح', 'حمراء', 'وجع', 'كيعض',
  'اسعاف', 'مستعجل', 'خطير', 'نصيحة', 'شنو ندير', 'دوا ديال', 'جرعة', 'ممنوع',
  'fièvre', 'fievre', 'température', 'malade', 'médecin', 'medecin', 'urgence', 'urgent',
  'respire', 'respiration', 'vomit', 'diarrhée', 'diarrhee', 'sang', 'allerg', 'normal',
  'pourquoi', 'comment', 'conseil', 'dose', 'pleure', 'toux', 'rhume', 'éruption',
  'fever', 'temperature', 'sick', 'ill', 'doctor', 'hospital', 'emergency', 'urgent',
  'breath', 'vomit', 'diarrhea', 'blood', 'rash', 'allerg', 'normal', 'why', 'how',
  'advice', 'should i', 'dose', 'cry', 'cough', 'cold', 'pain',
  'fiebre', 'enfermo', 'médico', 'medico', 'urgencia', 'respir', 'vómit', 'diarrea',
  'sangre', 'alerg', 'por qué', 'porque', 'consejo', 'llora', 'tos',
  'koorts', 'ziek', 'dokter', 'arts', 'spoed', 'adem', 'overgev', 'diarree', 'bloed', 'waarom',
  'fieber', 'krank', 'arzt', 'notfall', 'atm', 'erbrech', 'durchfall', 'blut', 'warum',
  'febbre', 'malato', 'medico', 'emergenza', 'respir', 'vomit', 'diarrea', 'sangue', 'perché',
  'ⴰⵟⴱⵉⴱ', 'ⵜⴰⵡⵍⴰ',
];

function includesAny(text: string, keywords: string[]): boolean {
  return keywords.some((kw) => text.includes(kw));
}

export function tryLocalBabyAnswer(
  question: string,
  babyData: BabyAssistantSnapshot,
  t: Translations
): string | null {
  const q = question.toLowerCase().trim();
  if (!q) return null;

  // Never short-circuit medical symptoms or open-ended advice questions
  if (includesAny(q, MEDICAL_OR_OPEN_KEYWORDS)) {
    return null;
  }

  // Feeding
  if (
    includesAny(q, [
      'رضع', 'رضعة', 'الرضاعة', 'حليب', 'بيبرون',
      'biberon', 'tétée', 'tetee', 'allait', 'lait',
      'feeding', 'feed', 'bottle', 'milk',
      'toma', 'biberón', 'leche',
      'voeding', 'fles',
      'fütter', 'fläsch', 'milch',
      'poppata', 'latte',
      'ⴰⵖⵓ', 'ⵜⵉⵙⵉ',
    ])
  ) {
    return fmt(t.assistant.localFeedReply, { name: babyData.name, value: babyData.feedsToday });
  }

  // Weight / height
  if (
    includesAny(q, [
      'وزن', 'كيلو', 'كلغ', 'طول', 'شحال فيه',
      'poids', 'taille', 'kilo',
      'weight', 'height', 'weigh',
      'peso', 'altura',
      'gewicht', 'lengte',
      'größe', 'groesse',
      'altezza',
      'ⵜⴰⵥⴰⵢⵜ',
    ])
  ) {
    return fmt(t.assistant.localGrowthReply, {
      name: babyData.name,
      weight: babyData.weight,
      height: babyData.height,
      age: babyData.age,
    });
  }

  // Vaccine
  if (
    includesAny(q, [
      'تلقيح', 'تلاقيح', 'جلبة',
      'vaccin', 'vaccine', 'vacuna', 'vaccinatie', 'impf', 'vaccino',
      'ⵜⴰⴳⵣⵣⴰⵢⵜ',
    ])
  ) {
    return fmt(t.assistant.localVaccineReply, { value: babyData.nextVaccine });
  }

  // Sleep
  if (
    includesAny(q, [
      'نعاس', 'نعس', 'فاق', 'راقد',
      'sommeil', 'dormi', 'dort',
      'sleep', 'slept', 'nap',
      'sueño', 'sueno', 'duerme',
      'slaap', 'slapen',
      'schlaf',
      'sonno', 'dormit',
      'ⵉⴹⵙ',
    ])
  ) {
    return fmt(t.assistant.localSleepReply, { name: babyData.name, value: babyData.sleepToday });
  }

  // Diapers
  if (
    includesAny(q, [
      'حفاظة', 'حفاظات', 'ليكوش', 'لي كوش', 'كوش', 'براز', 'بلل',
      'couche', 'pipi', 'caca',
      'diaper', 'nappy', 'poop', 'wet',
      'pañal', 'panal',
      'luier',
      'windel',
      'pannolino',
    ])
  ) {
    return fmt(t.assistant.localDiaperReply, { name: babyData.name, value: babyData.diapersToday });
  }

  // Medicine
  if (
    includesAny(q, [
      'دوا', 'دواء', 'فيتامين', 'ميديكامون',
      'médicament', 'medicament', 'vitamine',
      'medicine', 'medication', 'vitamin',
      'medicina', 'vitamina',
      'medicijn',
      'medikament',
      'medicinale',
      'ⴰⵙⴰⴼⴰⵔ',
    ])
  ) {
    return fmt(t.assistant.localMedicineReply, { value: babyData.medicine });
  }

  return null;
}

export async function askBabyAssistant(
  question: string,
  userLang: AppLanguage,
  db: TifliDB,
  history: AssistantMessage[]
): Promise<AskAssistantResult> {
  // 0. Automatically detect the language the parent spoke/typed
  const detectedLang = detectLanguageFromText(question, userLang);
  const replyT = getTranslations(detectedLang);
  const liveBabyData = buildBabyAssistantData(db, detectedLang, replyT);

  // 1. Fast instant answer from live Firebase-synced baby data when question matches direct tracked stats
  const local = tryLocalBabyAnswer(question, liveBabyData, replyT);
  if (local) {
    return { answer: local, source: 'data', detectedLang };
  }

  // 2. Otherwise call server-side Gemini endpoint with full live baby context + Google Search grounding
  const compactHistory = history
    .filter((m) => !m.isError)
    .slice(-6)
    .map((m) => ({ role: m.role, text: m.text }));

  const res = await fetch('/api/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question,
      userLang: detectedLang,
      babyData: liveBabyData,
      history: compactHistory,
    }),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    answer?: string;
    error?: string;
    message?: string;
    detectedLang?: string;
    sources?: AssistantSource[];
  };

  if (!res.ok || !payload.answer) {
    if (payload.error === 'GEMINI_API_KEY_MISSING' || payload.error === 'API_KEY_ERROR') {
      throw new Error(replyT.assistant.errApiKey);
    }
    if (payload.error === 'RATE_LIMITED') {
      throw new Error(replyT.assistant.errRateLimit);
    }
    throw new Error(replyT.assistant.errGeneric);
  }

  const finalLang = isValidLanguage(payload.detectedLang) ? payload.detectedLang : detectedLang;
  return {
    answer: payload.answer,
    source: 'gemini',
    detectedLang: finalLang,
    sources: Array.isArray(payload.sources) ? payload.sources : undefined,
  };
}
