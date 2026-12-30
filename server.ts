import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';

const ALLOWED_LANGS = new Set(['ar', 'fr', 'en', 'es', 'tzm', 'nl', 'de', 'it']);

const LANG_NAMES: Record<string, string> = {
  ar: 'Moroccan Darija (الدارجة المغربية البسيطة) written in Arabic script',
  fr: 'French (Français)',
  en: 'English',
  es: 'Spanish (Español)',
  tzm: 'Tamazight (ⵜⴰⵎⴰⵣⵉⵖⵜ / Tarifit or Central Atlas Tamazight)',
  nl: 'Dutch (Nederlands)',
  de: 'German (Deutsch)',
  it: 'Italian (Italiano)',
};

const URGENT_PHRASES: Record<string, string> = {
  ar: 'سير للطبيب دابا.',
  fr: 'Allez voir un médecin maintenant.',
  en: 'See a doctor right now.',
  es: 'Ve al médico ahora mismo.',
  tzm: 'Ddu ɣer uṭbib imira.',
  nl: 'Ga nu meteen naar een dokter.',
  de: 'Geh sofort zum Arzt.',
  it: 'Vai subito dal medico.',
};

interface AskRequestBody {
  question?: unknown;
  userLang?: unknown;
  babyData?: unknown;
  history?: unknown;
}

interface HistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface CitationSource {
  url: string;
  title?: string;
}

function detectServerLang(text: string, fallback: string): string {
  const raw = text.trim();
  if (/[\u0600-\u06FF]/.test(raw)) return 'ar';
  if (/[\u2D30-\u2D7F]/.test(raw)) return 'tzm';
  const lower = ` ${raw.toLowerCase()} `;
  if (/(?<![A-Za-zÀ-ÿ])(bonjour|salut|comment|est-ce que|est-ce|merci|bébé|bebe|combien|poids|vaccin|médicament|medicament|fièvre|fievre|manger|dormi|dormir|couche|biberon|quel|quelle|pourquoi)(?![A-Za-zÀ-ÿ])/.test(lower)) return 'fr';
  if (/(?<![A-Za-zÀ-ÿ])(hola|como|cómo|gracias|cuánto|cuanto|peso|vacuna|medicina|fiebre|comer|pañal|panal|sueño|sueno|dormir)(?![A-Za-zÀ-ÿ])/.test(lower)) return 'es';
  if (/(?<![A-Za-zÀ-ÿ])(hallo|bedankt|hoeveel|gewicht|vaccinatie|medicijn|luier|koorts|slaap|eten)(?![A-Za-zÀ-ÿ])/.test(lower)) return 'nl';
  if (/(?<![A-Za-zÀ-ÿ])(wie viel|impfung|medikament|windel|fieber|schlaf|arzt|essen|hallo|danke)(?![A-Za-zÀ-ÿ])/.test(lower)) return 'de';
  if (/(?<![A-Za-zÀ-ÿ])(ciao|grazie|quanto|vaccino|pannolino|febbre|sonno|mangiare|medico)(?![A-Za-zÀ-ÿ])/.test(lower)) return 'it';
  if (/(?<![A-Za-zÀ-ÿ])(what|how|is|hello|hi|thanks|how much|how many|weight|vaccine|medicine|diaper|fever|sleep|eat|doctor)(?![A-Za-zÀ-ÿ])/.test(lower)) return 'en';
  return fallback;
}

let cachedAudioAi: GoogleGenAI | null = null;
let cachedAudioKey: string | null = null;

function getGenAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getAudioGenAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (cachedAudioAi && cachedAudioKey === apiKey) {
    return cachedAudioAi;
  }
  // Audio transcription requires v1beta
  cachedAudioAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  cachedAudioKey = apiKey;
  return cachedAudioAi;
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeBabyData(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const allowedKeys = [
    'name',
    'age',
    'gender',
    'weight',
    'height',
    'headCm',
    'feedsToday',
    'sleepToday',
    'diapersToday',
    'nextVaccine',
    'medicine',
    'latestFever',
    'allergies',
    'mealsToday',
    'upcomingAppointment',
  ];
  const clean: Record<string, string> = {};
  const record = raw as Record<string, unknown>;
  for (const key of allowedKeys) {
    const val = record[key];
    if (typeof val === 'string' && val.trim()) {
      clean[key] = val.trim().slice(0, 240);
    }
  }
  return clean;
}

function buildAbsoluteLanguageRule(userLang: string): string {
  const label =
    userLang === 'ar'
      ? 'Arabic Moroccan Darija (الدارجة المغربية)'
      : LANG_NAMES[userLang] || 'Arabic Moroccan Darija (الدارجة المغربية)';
  return [
    `IGNORE browser language, IGNORE system language. ONLY use user's question language. Apply on desktop AND mobile.`,
    `ABSOLUTE RULE: Answer ONLY in ${label}. ZERO words in any other language.`,
    userLang === 'ar'
      ? `The user asked in Arabic/Darija, so reply 100% in Arabic/Darija even if Chrome or the system is in French. DO NOT use French words like médicament, vaccin, biberon, température. Use ONLY: دوا، تلقيح، رضعة، حرارة. If you use ONE French word, the answer is WRONG.`
      : `The user asked in ${label}, so reply 100% in ${label} with zero Arabic or other-language words.`,
  ].join(' ');
}

const DARIJA_REPLACEMENTS: Array<[RegExp, string]> = [
  [/(?<![A-Za-zÀ-ÿ])pas\s+encore\s+donn[ée]e?s?(?![A-Za-zÀ-ÿ])/gi, 'باقي ما تعطاش'],
  [/(?<![A-Za-zÀ-ÿ])d[ée]j[àa]\s+donn[ée]e?s?(?![A-Za-zÀ-ÿ])/gi, 'تعطى'],
  [/(?<![A-Za-zÀ-ÿ])non\s+donn[ée]e?s?(?![A-Za-zÀ-ÿ])/gi, 'باقي ما تعطاش'],
  [/(?<![A-Za-zÀ-ÿ])pas\s+donn[ée]e?s?(?![A-Za-zÀ-ÿ])/gi, 'باقي ما تعطاش'],
  [/(?<![A-Za-zÀ-ÿ])not\s+(?:yet\s+)?given(?:\s+yet)?(?![A-Za-zÀ-ÿ])/gi, 'باقي ما تعطاش'],
  [/(?<![A-Za-zÀ-ÿ])already\s+given(?![A-Za-zÀ-ÿ])/gi, 'تعطى'],
  [/(?<![A-Za-zÀ-ÿ])en\s+retard(?![A-Za-zÀ-ÿ])/gi, 'فات الوقت'],
  [/(?<![A-Za-zÀ-ÿ])aujourd['’]hui(?![A-Za-zÀ-ÿ])/gi, 'اليوم'],
  [/(?<![A-Za-zÀ-ÿ])demain(?![A-Za-zÀ-ÿ])/gi, 'غدا'],
  [/(?<![A-Za-zÀ-ÿ])hier(?![A-Za-zÀ-ÿ])/gi, 'البارح'],
  [/(?<![A-Za-zÀ-ÿ])bonjour(?![A-Za-zÀ-ÿ])/gi, 'السلام عليكم'],
  [/(?<![A-Za-zÀ-ÿ])bonsoir(?![A-Za-zÀ-ÿ])/gi, 'مساء الخير'],
  [/(?<![A-Za-zÀ-ÿ])merci(?:\s+beaucoup)?(?![A-Za-zÀ-ÿ])/gi, 'شكرا'],
  [/(?<![A-Za-zÀ-ÿ])m[ée]dicaments?(?![A-Za-zÀ-ÿ])/gi, 'دوا'],
  [/(?<![A-Za-zÀ-ÿ])medications?(?![A-Za-zÀ-ÿ])/gi, 'دوا'],
  [/(?<![A-Za-zÀ-ÿ])medicines?(?![A-Za-zÀ-ÿ])/gi, 'دوا'],
  [/(?<![A-Za-zÀ-ÿ])vitamines?(?![A-Za-zÀ-ÿ])/gi, 'فيتامين'],
  [/(?<![A-Za-zÀ-ÿ])vitamins?(?![A-Za-zÀ-ÿ])/gi, 'فيتامين'],
  [/(?<![A-Za-zÀ-ÿ])donn[ée]e?s?(?![A-Za-zÀ-ÿ])/gi, 'تعطى'],
  [/(?<![A-Za-zÀ-ÿ])donner(?![A-Za-zÀ-ÿ])/gi, 'تعطي'],
  [/(?<![A-Za-zÀ-ÿ])given(?![A-Za-zÀ-ÿ])/gi, 'تعطى'],
  [/(?<![A-Za-zÀ-ÿ])biberons?(?![A-Za-zÀ-ÿ])/gi, 'رضعة'],
  [/(?<![A-Za-zÀ-ÿ])t[ée]t[ée]es?(?![A-Za-zÀ-ÿ])/gi, 'رضعة'],
  [/(?<![A-Za-zÀ-ÿ])feedings?(?![A-Za-zÀ-ÿ])/gi, 'رضعة'],
  [/(?<![A-Za-zÀ-ÿ])feeds?(?![A-Za-zÀ-ÿ])/gi, 'رضعات'],
  [/(?<![A-Za-zÀ-ÿ])bottles?(?![A-Za-zÀ-ÿ])/gi, 'رضعة'],
  [/(?<![A-Za-zÀ-ÿ])lait(?![A-Za-zÀ-ÿ])/gi, 'حليب'],
  [/(?<![A-Za-zÀ-ÿ])milk(?![A-Za-zÀ-ÿ])/gi, 'حليب'],
  [/(?<![A-Za-zÀ-ÿ])vaccinations?(?![A-Za-zÀ-ÿ])/gi, 'تلقيح'],
  [/(?<![A-Za-zÀ-ÿ])vaccins?(?![A-Za-zÀ-ÿ])/gi, 'تلقيح'],
  [/(?<![A-Za-zÀ-ÿ])vaccines?(?![A-Za-zÀ-ÿ])/gi, 'تلقيح'],
  [/(?<![A-Za-zÀ-ÿ])poids(?![A-Za-zÀ-ÿ])/gi, 'وزن'],
  [/(?<![A-Za-zÀ-ÿ])weight(?![A-Za-zÀ-ÿ])/gi, 'وزن'],
  [/(?<![A-Za-zÀ-ÿ])taille(?![A-Za-zÀ-ÿ])/gi, 'طول'],
  [/(?<![A-Za-zÀ-ÿ])height(?![A-Za-zÀ-ÿ])/gi, 'طول'],
  [/(?<![A-Za-zÀ-ÿ])sommeil(?![A-Za-zÀ-ÿ])/gi, 'نعاس'],
  [/(?<![A-Za-zÀ-ÿ])dormir(?![A-Za-zÀ-ÿ])/gi, 'نعاس'],
  [/(?<![A-Za-zÀ-ÿ])dormi(?![A-Za-zÀ-ÿ])/gi, 'نعس'],
  [/(?<![A-Za-zÀ-ÿ])sleep(?![A-Za-zÀ-ÿ])/gi, 'نعاس'],
  [/(?<![A-Za-zÀ-ÿ])couches?(?![A-Za-zÀ-ÿ])/gi, 'حفاظة'],
  [/(?<![A-Za-zÀ-ÿ])diapers?(?![A-Za-zÀ-ÿ])/gi, 'حفاظة'],
  [/(?<![A-Za-zÀ-ÿ])fi[èe]vres?(?![A-Za-zÀ-ÿ])/gi, 'السخانة'],
  [/(?<![A-Za-zÀ-ÿ])fever(?![A-Za-zÀ-ÿ])/gi, 'السخانة'],
  [/(?<![A-Za-zÀ-ÿ])temp[ée]rature(?![A-Za-zÀ-ÿ])/gi, 'حرارة'],
  [/(?<![A-Za-zÀ-ÿ])temperature(?![A-Za-zÀ-ÿ])/gi, 'حرارة'],
  [/(?<![A-Za-zÀ-ÿ])m[ée]decins?(?![A-Za-zÀ-ÿ])/gi, 'طبيب'],
  [/(?<![A-Za-zÀ-ÿ])p[ée]diatres?(?![A-Za-zÀ-ÿ])/gi, 'طبيب'],
  [/(?<![A-Za-zÀ-ÿ])doctors?(?![A-Za-zÀ-ÿ])/gi, 'طبيب'],
  [/(?<![A-Za-zÀ-ÿ])urgences?(?![A-Za-zÀ-ÿ])/gi, 'مستعجل'],
  [/(?<![A-Za-zÀ-ÿ])urgent(?![A-Za-zÀ-ÿ])/gi, 'مستعجل'],
  [/(?<![A-Za-zÀ-ÿ])emergency(?![A-Za-zÀ-ÿ])/gi, 'مستعجل'],
  [/(?<![A-Za-zÀ-ÿ])manger(?![A-Za-zÀ-ÿ])/gi, 'ماكلة'],
  [/(?<![A-Za-zÀ-ÿ])repas(?![A-Za-zÀ-ÿ])/gi, 'ماكلة'],
  [/(?<![A-Za-zÀ-ÿ])meals?(?![A-Za-zÀ-ÿ])/gi, 'وجبات'],
  [/(?<![A-Za-zÀ-ÿ])pur[ée]es?(?![A-Za-zÀ-ÿ])/gi, 'بوري'],
  [/(?<![A-Za-zÀ-ÿ])allergies?(?![A-Za-zÀ-ÿ])/gi, 'حساسية'],
  [/(?<![A-Za-zÀ-ÿ])allergy(?![A-Za-zÀ-ÿ])/gi, 'حساسية'],
  [/(?<![A-Za-zÀ-ÿ])dans(?![A-Za-zÀ-ÿ])/gi, 'من بعد'],
  [/(?<![A-Za-zÀ-ÿ])mois(?![A-Za-zÀ-ÿ])/gi, 'شهور'],
  [/(?<![A-Za-zÀ-ÿ])months?(?![A-Za-zÀ-ÿ])/gi, 'شهور'],
  [/(?<![A-Za-zÀ-ÿ])jours?(?![A-Za-zÀ-ÿ])/gi, 'أيام'],
  [/(?<![A-Za-zÀ-ÿ])days?(?![A-Za-zÀ-ÿ])/gi, 'أيام'],
  [/(?<![A-Za-zÀ-ÿ])heures?(?![A-Za-zÀ-ÿ])/gi, 'ساعات'],
  [/(?<![A-Za-zÀ-ÿ])hours?(?![A-Za-zÀ-ÿ])/gi, 'ساعات'],
  [/(?<![A-Za-zÀ-ÿ])minutes?(?![A-Za-zÀ-ÿ])/gi, 'دقائق'],
  [/(?<![A-Za-zÀ-ÿ])semaines?(?![A-Za-zÀ-ÿ])/gi, 'أسابيع'],
  [/(?<![A-Za-zÀ-ÿ])weeks?(?![A-Za-zÀ-ÿ])/gi, 'أسابيع'],
  [/(?<![A-Za-zÀ-ÿ])b[ée]b[ée]s?(?![A-Za-zÀ-ÿ])/gi, 'طفل'],
  [/(?<![A-Za-zÀ-ÿ])enfants?(?![A-Za-zÀ-ÿ])/gi, 'طفل'],
  [/(?<![A-Za-zÀ-ÿ])baby(?![A-Za-zÀ-ÿ])/gi, 'طفل'],
  [/(\d)\s*ml(?![A-Za-zÀ-ÿ])/gi, '$1مل'],
  [/(?<![A-Za-zÀ-ÿ])ml(?![A-Za-zÀ-ÿ])/gi, 'مل'],
  [/(?<![A-Za-zÀ-ÿ])kg(?![A-Za-zÀ-ÿ])/gi, 'كلغ'],
  [/(?<![A-Za-zÀ-ÿ])cm(?![A-Za-zÀ-ÿ])/gi, 'سم'],
];

function sanitizeDarijaOutput(text: string): string {
  let out = text;
  for (const [pattern, replacement] of DARIJA_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  out = out
    .replace(/\s*\.\s*\./g, '.')
    .replace(/\s+([،.,!؟])/g, '$1')
    .replace(/([،.])\s*([،.])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return out;
}

function sanitizeHistory(raw: unknown, detectedLang: string): HistoryTurn[] {
  if (!Array.isArray(raw)) return [];
  const turns: HistoryTurn[] = [];
  for (const item of raw.slice(-6)) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Record<string, unknown>;
    const role = entry.role === 'assistant' ? 'assistant' : entry.role === 'user' ? 'user' : null;
    const text = sanitizeText(entry.text, 600);
    if (!role || !text) continue;

    // Prevent mismatched-language history from leaking into replies
    if (detectedLang === 'ar') {
      const hasArabic = /[\u0600-\u06FF]/.test(text);
      const hasMixedFrench = /(?<![A-Za-zÀ-ÿ])(médicament|medicament|pas encore|donné|biberon|vaccin|poids|sommeil|couche)(?![A-Za-zÀ-ÿ])/i.test(text);
      if (!hasArabic || hasMixedFrench) continue;
    } else if (/[\u0600-\u06FF]/.test(text)) {
      continue;
    }

    turns.push({ role, text });
  }
  return turns;
}

function buildSystemInstruction(userLang: string, babyData: Record<string, string>): string {
  const langName = LANG_NAMES[userLang] || LANG_NAMES.ar;
  const urgentPhrase = URGENT_PHRASES[userLang] || URGENT_PHRASES.ar;
  const absoluteRule = buildAbsoluteLanguageRule(userLang);

  const lines = [
    absoluteRule,
    `You are a warm, gentle, reassuring Moroccan pediatric helper inside the Tifli family baby tracker app.`,
    `Target language for this reply (based ONLY on the user's question): ${langName}.`,
    `Even if web search results, HTTP headers, or the user's computer/browser locale are in French or another language, IGNORE their language and write 100% in ${langName}.`,
    userLang === 'ar'
      ? [
          `Style rules for Moroccan Darija (الدارجة المغربية الفصحى النقية):`,
          `- Speak clean, warm, everyday home Moroccan Darija that any Moroccan mother understands immediately.`,
          `- Speak calmly and gently like a caring Moroccan doctor reassuring a mother, sentence by sentence.`,
          `- Use simple warm Moroccan words ONLY: ولدك، بنتك، التلقيح، الطبيب، الحليب، السخانة، الرضعة، الدوا.`,
          `- NEVER use stiff news-broadcast classical Arabic, NEVER use rough street slang, and NEVER insert French words.`,
          `- Keep sentences short with clear natural pauses (commas and periods) so the mother understands and feels comforted.`,
          `- Example of exact desired style: "دابا ولدك آدم عندو 7 شهور، خاصو ياخد التلقيح ديالو هاد الأسبوع، ما تخافيش، غير شوية ديال السخانة و غادي يدوز."`,
        ].join('\n')
      : `Speak calmly, warmly, and reassuringly in short clear sentences with natural pauses.`,
    `Always write complete, natural, full sentences (NEVER reply with bare numbers like "9 - 18"). Plain text only, NO markdown bullets, NO asterisks, NO code blocks, NO parenthetical codes like (RR1).`,
    `Keep answers concise and clear (2 to 4 short sentences max) and read the full details smoothly.`,
    `Use the child's real live data from Tifli/Firebase below whenever relevant instead of guessing:`,
    JSON.stringify(babyData),
    `Medical safety rules (CRITICAL):`,
    `- Never diagnose illnesses or prescribe prescription medication dosages.`,
    `- If the question mentions any serious or urgent symptom (high fever >= 39°C, any fever in a baby under 3 months, difficulty breathing, blue lips, seizures, extreme lethargy/unresponsiveness, blood in stool/vomit, severe dehydration, stiff neck, severe allergic swelling), start your response immediately with a clear urgent warning telling the parent to see a doctor right now (for example: "${urgentPhrase}") and advise emergency care.`,
    `- For general parenting, feeding, or nutrition questions not in the child's data, give practical age-appropriate guidance tailored to the child's age (${babyData.age || 'infant'}).`,
    `- Never claim you logged or modified any data in the app.`,
    absoluteRule,
  ];

  return lines.join('\n');
}

function getHttpStatusFromError(err: unknown): number {
  const message = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;
  if (typeof status === 'number' && status >= 400 && status < 600) return status;
  if (message.includes('timed out')) return 504;
  if (message.includes('API_KEY_INVALID') || message.includes('400')) return 400;
  if (message.includes('PERMISSION_DENIED') || message.includes('403')) return 403;
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) return 429;
  if (message.includes('NOT_FOUND') || message.includes('404')) return 404;
  return 500;
}

function isHardQuotaError(err: unknown): boolean {
  const message = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    message.includes('exceeded your current quota') ||
    message.includes('billing') ||
    message.includes('quota exceeded')
  );
}

function extractSources(steps: unknown): CitationSource[] {
  if (!Array.isArray(steps)) return [];
  const seen = new Set<string>();
  const sources: CitationSource[] = [];
  for (const step of steps) {
    if (!step || typeof step !== 'object' || (step as { type?: string }).type !== 'model_output') continue;
    const content = (step as { content?: unknown }).content;
    if (!Array.isArray(content)) continue;
    for (const block of content) {
      if (!block || typeof block !== 'object' || (block as { type?: string }).type !== 'text') continue;
      const annotations = (block as { annotations?: unknown }).annotations;
      if (!Array.isArray(annotations)) continue;
      for (const ann of annotations) {
        if (!ann || typeof ann !== 'object') continue;
        const a = ann as { type?: string; url?: string; title?: string };
        if (a.type === 'url_citation' && typeof a.url === 'string' && a.url.startsWith('https://') && !seen.has(a.url)) {
          seen.add(a.url);
          sources.push({ url: a.url, title: typeof a.title === 'string' ? a.title : undefined });
          if (sources.length >= 3) return sources;
        }
      }
    }
  }
  return sources;
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function callGeminiWithRetry(
  ai: GoogleGenAI,
  input: string,
  systemInstruction: string
): Promise<{ answer: string; sources: CitationSource[] }> {
  const maxAttempts = 3; // initial attempt + 2 retries
  let lastErr: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const interaction = await withTimeout(
        ai.interactions.create({
          model: MODEL_NAME,
          input,
          system_instruction: systemInstruction,
          tools: [{ type: 'google_search' }],
          generation_config: { thinking_level: 'low' },
          store: false,
        }),
        8000,
        'Gemini request'
      );

      const sources = extractSources(interaction.steps);
      const text = interaction.output_text?.trim();
      if (text) return { answer: text, sources };

      if (Array.isArray(interaction.steps)) {
        const joined = interaction.steps
          .filter((step) => step.type === 'model_output')
          .flatMap((step) => (Array.isArray(step.content) ? step.content : []))
          .filter((c): c is { type: 'text'; text: string } => c.type === 'text' && typeof c.text === 'string')
          .map((c) => c.text)
          .join('')
          .trim();
        if (joined) return { answer: joined, sources };
      }

      throw new Error('Empty response from model.');
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const status = getHttpStatusFromError(err);
      const hardQuota = isHardQuotaError(err);
      const timedOut = msg.includes('timed out');
      const retryable = !hardQuota && !timedOut && (status === 429 || status >= 500);
      if (!retryable || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error('Gemini request failed.');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/ask', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as AskRequestBody;
    const question = sanitizeText(body.question, 1000);
    if (!question) {
      res.status(400).json({ error: 'Question is required.' });
      return;
    }

    const rawLang = typeof body.userLang === 'string' ? body.userLang : 'ar';
    const baseLang = ALLOWED_LANGS.has(rawLang) ? rawLang : 'ar';
    // Strict rule: any Arabic character forces Darija ('ar') ONLY
    const detectedLang = /[\u0600-\u06FF]/.test(question) ? 'ar' : detectServerLang(question, baseLang);
    const babyData = sanitizeBabyData(body.babyData);
    const history = sanitizeHistory(body.history, detectedLang);

    const ai = getGenAIClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY_MISSING',
        message: 'Gemini API key is not configured on the server.',
      });
      return;
    }

    const systemInstruction = buildSystemInstruction(detectedLang, babyData);
    const historyText =
      history.length > 0
        ? `Previous context:\n${history
            .map((h) => `${h.role === 'user' ? 'Parent' : 'Assistant'}: ${h.text}`)
            .join('\n')}\n\n`
        : '';

    const absoluteRule = buildAbsoluteLanguageRule(detectedLang);
    const fullInput = `${absoluteRule}\n\n${historyText}Question: ${question}\n\n${absoluteRule}`;

    try {
      const { answer: rawAnswer, sources } = await callGeminiWithRetry(ai, fullInput, systemInstruction);
      const answer = detectedLang === 'ar' ? sanitizeDarijaOutput(rawAnswer) : rawAnswer;
      res.json({ answer, source: 'gemini', detectedLang, sources });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      const rawMessage = err instanceof Error ? err.message : 'Unexpected server error.';
      console.error('[api/ask]', status, rawMessage);
      res.status(status).json({
        error: status === 429 ? 'RATE_LIMITED' : status === 403 || status === 400 ? 'API_KEY_ERROR' : 'UPSTREAM_ERROR',
        message: rawMessage,
      });
    }
  });

  // Human TTS provider status (booleans only, never exposes keys)
  app.get('/api/tts/status', (_req: Request, res: Response) => {
    const hasElevenLabs = Boolean(process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_API_KEY.trim());
    const hasGoogleTts = Boolean(process.env.GOOGLE_TTS_API_KEY && process.env.GOOGLE_TTS_API_KEY.trim());
    const hasGeminiTts = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
    const activeProvider = hasElevenLabs
      ? 'elevenlabs'
      : hasGoogleTts
        ? 'google_wavenet'
        : hasGeminiTts
          ? 'gemini_tts'
          : 'none';
    res.json({ hasElevenLabs, hasGoogleTts, hasGeminiTts, activeProvider });
  });

  // Human-quality TTS proxy: ElevenLabs -> Google Cloud Wavenet -> Gemini 3.8 Flash Lite TTS
  app.post('/api/tts', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { text?: unknown; lang?: unknown };
    const text = sanitizeText(body.text, 1500);
    if (!text) {
      res.status(400).json({ error: 'TEXT_REQUIRED', message: 'Text is required for TTS.' });
      return;
    }

    const rawLang = typeof body.lang === 'string' ? body.lang : 'ar';
    const baseTtsLang = ALLOWED_LANGS.has(rawLang) ? rawLang : 'ar';
    const lang = /[\u0600-\u06FF]/.test(text)
      ? 'ar'
      : detectServerLang(text, baseTtsLang);

    // 1. ElevenLabs API (primary human voice — eleven_multilingual_v2, warm gentle Moroccan woman tone)
    const elevenKey = process.env.ELEVENLABS_API_KEY?.trim();
    if (elevenKey) {
      const voiceIdMap: Record<string, string> = {
        ar: process.env.ELEVENLABS_VOICE_AR?.trim() || 'EXAVITQu4vr4xnSDxMaL', // warm, gentle female multilingual voice
        fr: process.env.ELEVENLABS_VOICE_FR?.trim() || 'EXAVITQu4vr4xnSDxMaL',
        en: process.env.ELEVENLABS_VOICE_EN?.trim() || '21m00Tcm4TlvDq8ikWAM',
        es: process.env.ELEVENLABS_VOICE_ES?.trim() || 'EXAVITQu4vr4xnSDxMaL',
        nl: process.env.ELEVENLABS_VOICE_EN?.trim() || '21m00Tcm4TlvDq8ikWAM',
        de: process.env.ELEVENLABS_VOICE_EN?.trim() || '21m00Tcm4TlvDq8ikWAM',
        it: process.env.ELEVENLABS_VOICE_ES?.trim() || 'EXAVITQu4vr4xnSDxMaL',
        tzm: process.env.ELEVENLABS_VOICE_AR?.trim() || 'EXAVITQu4vr4xnSDxMaL',
      };
      const voiceId = voiceIdMap[lang] || voiceIdMap.ar;
      try {
        const elRes = await withTimeout(
          fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
            method: 'POST',
            headers: {
              'xi-api-key': elevenKey,
              'Content-Type': 'application/json',
              Accept: 'audio/mpeg',
            },
            body: JSON.stringify({
              text,
              model_id: 'eleven_multilingual_v2',
              voice_settings: {
                stability: 0.45,
                similarity_boost: 0.75,
                style: 0.30,
                speed: 0.95,
                use_speaker_boost: true,
              },
            }),
          }),
          12000,
          'ElevenLabs TTS'
        );
        if (elRes.ok) {
          const buf = Buffer.from(await elRes.arrayBuffer());
          res.json({
            audioBase64: buf.toString('base64'),
            mimeType: 'audio/mpeg',
            provider: 'elevenlabs',
            lang,
          });
          return;
        }
        console.error('[api/tts:elevenlabs]', elRes.status, await elRes.text().catch(() => ''));
      } catch (err) {
        console.error('[api/tts:elevenlabs]', err instanceof Error ? err.message : String(err));
      }
    }

    // 2. Google Cloud Text-to-Speech (Wavenet fallback)
    const googleTtsKey = process.env.GOOGLE_TTS_API_KEY?.trim();
    if (googleTtsKey) {
      const wavenetMap: Record<string, { languageCode: string; name: string }> = {
        ar: { languageCode: 'ar-XA', name: 'ar-XA-Wavenet-A' }, // warm female Arabic voice
        fr: { languageCode: 'fr-FR', name: 'fr-FR-Wavenet-A' },
        en: { languageCode: 'en-US', name: 'en-US-Wavenet-F' },
        es: { languageCode: 'es-ES', name: 'es-ES-Wavenet-A' },
        nl: { languageCode: 'nl-NL', name: 'nl-NL-Wavenet-A' },
        de: { languageCode: 'de-DE', name: 'de-DE-Wavenet-A' },
        it: { languageCode: 'it-IT', name: 'it-IT-Wavenet-A' },
        tzm: { languageCode: 'ar-XA', name: 'ar-XA-Wavenet-A' },
      };
      const voiceCfg = wavenetMap[lang] || wavenetMap.ar;
      try {
        const gRes = await withTimeout(
          fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(googleTtsKey)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              input: { text },
              voice: voiceCfg,
              audioConfig: { audioEncoding: 'MP3', speakingRate: lang === 'ar' ? 0.95 : 1.0 },
            }),
          }),
          12000,
          'Google Cloud TTS'
        );
        if (gRes.ok) {
          const gData = (await gRes.json()) as { audioContent?: string };
          if (gData.audioContent) {
            res.json({
              audioBase64: gData.audioContent,
              mimeType: 'audio/mp3',
              provider: 'google_wavenet',
              lang,
            });
            return;
          }
        }
        console.error('[api/tts:google_wavenet]', gRes.status, await gRes.text().catch(() => ''));
      } catch (err) {
        console.error('[api/tts:google_wavenet]', err instanceof Error ? err.message : String(err));
      }
    }

    // 3. Gemini 3.8 Flash Lite TTS (warm gentle female human voice via server-side GEMINI_API_KEY on v1beta)
    const audioAi = getAudioGenAIClient();
    if (audioAi) {
      const geminiLangMap: Record<string, { language: string; voice: string; style: string }> = {
        ar: {
          language: 'ar-SA',
          voice: 'Kore',
          style: 'Warm, gentle, affectionate Moroccan woman voice speaking clean home Moroccan Darija calmly and slowly (0.95x pace), like a caring doctor reassuring a mother with clear pauses between short sentences. ALWAYS speak in Arabic, NEVER in French.',
        },
        fr: {
          language: 'fr-FR',
          voice: 'Kore',
          style: 'Warm, clear natural French female voice, calm and reassuring',
        },
        en: {
          language: 'en-US',
          voice: 'Kore',
          style: 'Warm, clear natural English female voice, calm and reassuring',
        },
        es: {
          language: 'es-ES',
          voice: 'Kore',
          style: 'Warm, clear natural Spanish female voice, calm and reassuring',
        },
        nl: { language: 'nl-NL', voice: 'Kore', style: 'Warm, clear natural Dutch voice' },
        de: { language: 'de-DE', voice: 'Kore', style: 'Warm, clear natural German voice' },
        it: { language: 'it-IT', voice: 'Kore', style: 'Warm, clear natural Italian voice' },
        tzm: { language: 'ar-SA', voice: 'Kore', style: 'Warm, gentle, clear natural female voice' },
      };
      const cfg = geminiLangMap[lang] || geminiLangMap.ar;
      try {
        const interaction = await withTimeout(
          audioAi.interactions.create({
            model: 'gemini-3.8-flash-lite-tts',
            input: [
              {
                type: 'text',
                text,
                annotations: [{ type: 'speech_metadata', style: cfg.style }],
              },
            ],
            response_format: { type: 'audio' },
            generation_config: {
              speech_config: [{ language: cfg.language, voice: cfg.voice }],
            },
            store: false,
          }),
          6000,
          'Gemini TTS'
        );
        const audio = interaction.output_audio;
        if (audio?.data) {
          res.json({
            audioBase64: audio.data,
            mimeType: audio.mime_type || 'audio/wav',
            provider: 'gemini_tts',
            lang,
          });
          return;
        }
      } catch (err) {
        console.error('[api/tts:gemini]', err instanceof Error ? err.message : String(err));
      }
    }

    res.status(503).json({
      error: 'TTS_UNAVAILABLE',
      provider: null,
      message: 'Human voice TTS provider is unavailable right now.',
    });
  });

  app.post('/api/transcribe-audio', express.json({ limit: '12mb' }), async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { audioBase64?: unknown; mimeType?: unknown };
    const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const mimeType = typeof body.mimeType === 'string' && body.mimeType.startsWith('audio/')
      ? body.mimeType.trim()
      : 'audio/mp3';

    if (!audioBase64) {
      res.status(400).json({ error: 'AUDIO_REQUIRED', message: 'Audio file data is required.' });
      return;
    }

    const audioAi = getAudioGenAIClient();
    if (!audioAi) {
      res.status(503).json({
        error: 'GEMINI_API_KEY_MISSING',
        message: 'Gemini API key is not configured on the server.',
      });
      return;
    }

    try {
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          { type: 'audio', data: audioBase64, mime_type: mimeType },
          { type: 'text', text: 'Transcribe this audio accurately in the exact spoken language.' },
        ],
        store: false,
      });
      const text = interaction.output_text?.trim() || '';
      if (!text) {
        res.status(422).json({ error: 'EMPTY_TRANSCRIPT', message: 'Could not hear speech clearly.' });
        return;
      }
      res.json({ text });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      const rawMessage = err instanceof Error ? err.message : 'Audio transcription failed.';
      console.error('[api/transcribe-audio]', status, rawMessage);
      res.status(status).json({ error: 'TRANSCRIBE_ERROR', message: rawMessage });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('App build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Tifli server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
