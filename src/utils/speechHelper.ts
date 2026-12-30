import type { AppLanguage } from '../types/tifli';

export const SPEECH_RECOGNITION_LANGS: Record<AppLanguage, string> = {
  ar: 'ar-MA',
  fr: 'fr-FR',
  en: 'en-US',
  es: 'es-ES',
  tzm: 'fr-FR', // Best widely supported browser ASR fallback for Moroccan Tamazight speakers
  nl: 'nl-NL',
  de: 'de-DE',
  it: 'it-IT',
};

const TTS_VOICE_CANDIDATES: Record<AppLanguage, string[]> = {
  ar: ['ar-SA', 'ar-MA', 'ar-DZ', 'ar-TN', 'ar-EG', 'ar'],
  fr: ['fr-FR', 'fr-MA', 'fr-CA', 'fr'],
  en: ['en-US', 'en-GB', 'en'],
  es: ['es-ES', 'es-MX', 'es'],
  tzm: ['ar-SA', 'ar-MA', 'ar', 'fr-FR'],
  nl: ['nl-NL', 'nl-BE', 'nl'],
  de: ['de-DE', 'de-AT', 'de'],
  it: ['it-IT', 'it'],
};

const TTS_EXACT_LANGS: Record<AppLanguage, string> = {
  ar: 'ar-SA',
  fr: 'fr-FR',
  en: 'en-US',
  es: 'es-ES',
  tzm: 'ar-SA',
  nl: 'nl-NL',
  de: 'de-DE',
  it: 'it-IT',
};

let cachedVoices: SpeechSynthesisVoice[] = [];
let activeSpeechToken = 0;
let currentUtteranceRef: SpeechSynthesisUtterance | null = null;
let keepAliveTimer: number | null = null;

function clearKeepAlive(): void {
  if (keepAliveTimer !== null && typeof window !== 'undefined') {
    window.clearInterval(keepAliveTimer);
    keepAliveTimer = null;
  }
}

export function loadVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSynthesisSupported()) return [];
  try {
    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      cachedVoices = voices;
    }
    return cachedVoices;
  } catch {
    return cachedVoices;
  }
}

// Preload voices immediately and whenever the browser finishes loading them
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    loadVoices();
  };
}

function waitForVoices(timeoutMs = 500): Promise<SpeechSynthesisVoice[]> {
  const existing = loadVoices();
  if (existing.length > 0 || !isSpeechSynthesisSupported()) {
    return Promise.resolve(existing);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve(loadVoices());
    };
    const timer = window.setTimeout(finish, timeoutMs);
    const prevHandler = window.speechSynthesis.onvoiceschanged;
    window.speechSynthesis.onvoiceschanged = (ev) => {
      if (typeof prevHandler === 'function') {
        try {
          prevHandler.call(window.speechSynthesis, ev);
        } catch {
          // ignore
        }
      }
      window.clearTimeout(timer);
      finish();
    };
  });
}

const LANG_KEYWORDS: Array<{ lang: AppLanguage; words: string[] }> = [
  {
    lang: 'fr',
    words: [
      'bonjour', 'salut', 'merci', 'bébé', 'bebe', 'biberon', 'combien', 'poids', 'taille',
      'vaccin', 'médicament', 'medicament', 'couche', 'sommeil', 'dormi', 'fièvre', 'fievre',
      'manger', 'est-ce', 'comment', 'pourquoi', 'aujourd', 'pris', 'donner', 'médecin',
      'mon ', 'ma ', 'son ', 'sa ', 'aujourd\'hui', 'quel ', 'quelle ', 'quoi',
    ],
  },
  {
    lang: 'es',
    words: [
      'hola', 'gracias', 'bebé', 'bebe', 'cuánto', 'cuanto', 'peso', 'altura', 'vacuna',
      'medicina', 'pañal', 'sueño', 'dormido', 'fiebre', 'comer', 'médico', 'por qué',
      'qué ', 'cómo ', 'hoy', 'tomó', 'toma', 'darle', 'niño', 'hija', 'hijo',
    ],
  },
  {
    lang: 'nl',
    words: [
      'hallo', 'bedankt', 'hoeveel', 'gewicht', 'lengte', 'vaccin', 'vaccinatie', 'medicijn',
      'luier', 'slaap', 'geslapen', 'koorts', 'eten', 'dokter', 'arts', 'vandaag', 'waarom',
      'wanneer', 'mijn ', 'voeding', 'heeft ', 'gekregen', 'gegeven',
    ],
  },
  {
    lang: 'de',
    words: [
      'hallo', 'danke', 'wie viel', 'wieviel', 'gewicht', 'größe', 'impfung', 'medikament',
      'medizin', 'windel', 'schlaf', 'geschlafen', 'fieber', 'essen', 'arzt', 'heute',
      'warum', 'wann', 'mein ', 'meine ', 'getrunken', 'bekommen', 'soll ich', 'baby ',
    ],
  },
  {
    lang: 'it',
    words: [
      'ciao', 'grazie', 'quanto', 'peso', 'altezza', 'vaccino', 'medicina', 'medicinale',
      'pannolino', 'sonno', 'dormito', 'febbre', 'mangiare', 'medico', 'oggi', 'perché',
      'quando', 'mio ', 'mia ', 'poppata', 'preso', 'dargli', 'bambino', 'neonato',
    ],
  },
  {
    lang: 'en',
    words: [
      'hello', 'hi ', 'thanks', 'how much', 'how many', 'weight', 'height', 'vaccine',
      'medicine', 'diaper', 'sleep', 'slept', 'fever', 'eat', 'food', 'doctor', 'today',
      'why', 'when', 'what should', 'did baby', 'my baby', 'feeding', 'bottle', 'normal',
    ],
  },
  {
    lang: 'tzm',
    words: [
      'azul', 'tanmirt', 'mchhal', 'manect', 'adttas', 'amellal', 'imensi', 'atbib',
      'tawla', 'asafar', 'tagzzayt', 'tasaytt', 'ids',
    ],
  },
];

export function detectLanguageFromText(text: string, fallback: AppLanguage = 'ar'): AppLanguage {
  const raw = text.trim();
  if (!raw) return fallback;

  // Tifinagh script -> Tamazight
  if (/[\u2D30-\u2D7F]/.test(raw)) {
    return 'tzm';
  }

  // Arabic script -> Darija / Arabic
  if (/[\u0600-\u06FF]/.test(raw)) {
    return 'ar';
  }

  const lower = ` ${raw.toLowerCase()} `;
  // Strong French diacritic/contraction signal
  if (/[œçàâêîôûèéëïü]/.test(lower) && (lower.includes("d'") || lower.includes("l'") || lower.includes("qu'"))) {
    return 'fr';
  }

  let bestLang: AppLanguage = fallback;
  let bestScore = 0;

  for (const entry of LANG_KEYWORDS) {
    let score = 0;
    for (const word of entry.words) {
      if (lower.includes(word)) {
        score += word.length >= 6 ? 2 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestLang = entry.lang;
    }
  }

  return bestScore > 0 ? bestLang : fallback;
}

const DARIJA_NUM_0_20: Record<number, string> = {
  0: 'صفر',
  1: 'واحد',
  2: 'جوج',
  3: 'تلاتة',
  4: 'ربعة',
  5: 'خمسة',
  6: 'ستة',
  7: 'سبعة',
  8: 'تمنية',
  9: 'تسع',
  10: 'عشرة',
  11: 'حداشر',
  12: 'طناشر',
  13: 'تلطاشر',
  14: 'ربعطاشر',
  15: 'خمسطاشر',
  16: 'سطاشر',
  17: 'سبعطاشر',
  18: 'تمنطاشر',
  19: 'تسعطاشر',
  20: 'عشرين',
};

function convertArabicTextForSpeech(text: string): string {
  let out = text;

  // Handle common vaccine pattern smoothly:
  // "التلقيح الجاي: 9 أشهر - تلقيح 9 شهور (RR1) - باقي 18 يوم"
  // -> "التلقيح الجاي هو تلقيح تسع شهور، باقي ليه تمنطاشر يوم"
  out = out.replace(
    /التلقيح\s+الجاي\s*[:：]\s*\d+\s*(?:أشهر|شهور|شهر)\s*[-–—]\s*(تلقيح\s+\d+\s*(?:أشهر|شهور|شهر))[^-–—]*[-–—]\s*باقي\s+(\d+)\s*يوم/gi,
    'التلقيح الجاي هو $1، باقي ليه $2 يوم'
  );

  // Strip parenthetical Latin/medical codes like (RR1), (RR2), (BCG), (DTC), (HBV)
  out = out.replace(/\([A-Za-z0-9\s/+_-]{1,16}\)/g, ' ');

  // Remove standalone medical abbreviations that confuse Arabic TTS
  out = out.replace(/(?<![A-Za-zÀ-ÿ])(?:RR1|RR2|BCG|DTC|HBV|VPI|Hib|Rota|Pneumo)(?![A-Za-zÀ-ÿ])/gi, ' ');

  // Convert fraction like "2/8" into spoken Darija "2 من 8"
  out = out.replace(/(\d+)\s*\/\s*(\d+)/g, '$1 من $2');

  // Convert standalone 150مل -> 150 مليلتر and units to smooth Arabic words
  out = out.replace(/(\d+)\s*مل/g, '$1 مليلتر');
  out = out.replace(/(\d+)\s*كلغ/g, '$1 كيلو');
  out = out.replace(/(\d+)\s*سم/g, '$1 سنتيم');

  // Convert integers 0..20 (when not decimals like 8.7) to natural spoken Darija words
  out = out.replace(/(?<![.\d])(\d{1,2})(?![.\d])/g, (match, numStr: string) => {
    const n = Number(numStr);
    if (Object.prototype.hasOwnProperty.call(DARIJA_NUM_0_20, n)) {
      return DARIJA_NUM_0_20[n];
    }
    return match;
  });

  // Replace decimal point with "فاصلة" for natural reading of weights like 8.7 -> 8 فاصلة 7
  out = out.replace(/(\d+)\.(\d+)/g, '$1 فاصلة $2');

  // Replace markdown/structural separators with smooth pauses
  out = out
    .replace(/\s*[-–—|·•]+\s*/g, '، ')
    .replace(/\s*[:：]\s*/g, '، ');

  return out;
}

export function stripEmojisForSpeech(text: string, lang: AppLanguage = 'ar'): string {
  let clean = text
    // Strip all emojis, pictographs, variation selectors, keycaps
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, ' ')
    // Strip markdown stars, hashes, underscores, backticks, brackets
    .replace(/[*#_`~<>[\]]+/g, ' ');

  if (lang === 'ar' || /[\u0600-\u06FF]/.test(clean)) {
    clean = convertArabicTextForSpeech(clean);
  } else {
    // For non-Arabic speech, still strip codes like (RR1) and clean dashes
    clean = clean.replace(/\([A-Z]{2,}[0-9]*\)/g, ' ');
  }

  return clean
    .replace(/[،,]{2,}/g, '، ')
    .replace(/\s+([،.,!؟?])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[،,.\s]+|[،,\s]+$/g, '')
    .trim();
}

function splitIntoSpeechChunks(text: string, maxLen = 140): string[] {
  const normalized = text.trim();
  if (!normalized) return [];
  if (normalized.length <= maxLen) return [normalized];

  // Split by sentence/clause boundaries first
  const parts = normalized.split(/(?<=[.!؟?،,])\s+/).filter(Boolean);
  const chunks: string[] = [];
  let current = '';

  for (const part of parts) {
    if (!current) {
      current = part;
    } else if (current.length + 1 + part.length <= maxLen) {
      current = `${current} ${part}`;
    } else {
      chunks.push(current);
      current = part;
    }
  }
  if (current) chunks.push(current);

  // If any single chunk is still too long, split safely on spaces
  const finalChunks: string[] = [];
  for (const chunk of chunks) {
    if (chunk.length <= maxLen) {
      finalChunks.push(chunk);
      continue;
    }
    const words = chunk.split(/\s+/);
    let buf = '';
    for (const word of words) {
      if (!buf) {
        buf = word;
      } else if (buf.length + 1 + word.length <= maxLen) {
        buf = `${buf} ${word}`;
      } else {
        finalChunks.push(buf);
        buf = word;
      }
    }
    if (buf) finalChunks.push(buf);
  }

  return finalChunks;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

export interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

export function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function findArabicVoice(voices?: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const list = voices && voices.length > 0 ? voices : loadVoices();
  if (!list.length) return null;

  return (
    list.find((v) => v.lang.startsWith('ar')) ||
    list.find((v) => v.lang === 'ar-SA') ||
    list.find((v) => v.lang === 'ar-MA') ||
    list.find((v) => v.name.includes('Arabic')) ||
    list.find((v) => v.name.includes('Majed')) ||
    list.find((v) => v.name.includes('Naay')) ||
    null
  );
}

function pickBestVoice(lang: AppLanguage, voices?: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const list = voices && voices.length > 0 ? voices : loadVoices();
  if (!list.length) return null;

  if (lang === 'ar' || lang === 'tzm') {
    return findArabicVoice(list);
  }

  const candidates = TTS_VOICE_CANDIDATES[lang] || TTS_VOICE_CANDIDATES.en;
  for (const tag of candidates) {
    const exact = list.find((v) => v.lang.toLowerCase() === tag.toLowerCase());
    if (exact) return exact;
  }
  for (const tag of candidates) {
    const prefix = tag.split('-')[0].toLowerCase();
    const partial = list.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (partial) return partial;
  }
  return null;
}

export function resolveSpeechLang(text: string, preferredLang: AppLanguage): AppLanguage {
  // STRICT RULE: Any text containing Arabic script MUST use Arabic (ar-SA), NEVER fr-FR or en-US
  if (/[\u0600-\u06FF]/.test(text)) {
    return 'ar';
  }
  if (preferredLang === 'fr') return 'fr';
  if (preferredLang === 'en') return 'en';
  if (preferredLang === 'ar') return 'ar';
  return detectLanguageFromText(text, preferredLang);
}

export function stopSpeaking(): void {
  activeSpeechToken += 1;
  clearKeepAlive();
  currentUtteranceRef = null;
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore browser quirks
  }
}

export function speakText(
  text: string,
  lang: AppLanguage,
  callbacks?: {
    onStart?: () => void;
    onEnd?: () => void;
  }
): boolean {
  if (!isSpeechSynthesisSupported()) {
    callbacks?.onEnd?.();
    return false;
  }

  const effectiveLang = resolveSpeechLang(text, lang);
  const clean = stripEmojisForSpeech(text, effectiveLang);
  if (!clean) {
    callbacks?.onEnd?.();
    return false;
  }

  // Cancel any old speech before starting
  stopSpeaking();
  const token = activeSpeechToken;

  const startSpeaking = (voices: SpeechSynthesisVoice[]) => {
    if (token !== activeSpeechToken) return;

    const chunks = splitIntoSpeechChunks(clean, 140);
    if (chunks.length === 0) {
      callbacks?.onEnd?.();
      return;
    }

    const isArabic = effectiveLang === 'ar' || effectiveLang === 'tzm';
    const selectedVoice = isArabic
      ? findArabicVoice(voices)
      : pickBestVoice(effectiveLang, voices);
    const targetLangTag = isArabic
      ? 'ar-SA' // NEVER fr-FR, NEVER en-US
      : (TTS_EXACT_LANGS[effectiveLang] || 'en-US');

    let index = 0;
    let startedNotified = false;

    const finishAll = () => {
      if (token !== activeSpeechToken) return;
      clearKeepAlive();
      currentUtteranceRef = null;
      callbacks?.onEnd?.();
    };

    const speakNext = () => {
      if (token !== activeSpeechToken) return;
      if (index >= chunks.length) {
        finishAll();
        return;
      }

      const chunkText = chunks[index];
      index += 1;

      const utterance = new SpeechSynthesisUtterance(chunkText);
      utterance.lang = targetLangTag;
      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }
      utterance.rate = isArabic ? 0.9 : 1.0;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;

      // Retain strong reference so Chromium doesn't GC mid-utterance
      currentUtteranceRef = utterance;

      utterance.onstart = () => {
        if (token !== activeSpeechToken) return;
        if (!startedNotified) {
          startedNotified = true;
          callbacks?.onStart?.();
        }
      };

      utterance.onend = () => {
        if (token !== activeSpeechToken) return;
        speakNext();
      };

      utterance.onerror = () => {
        if (token !== activeSpeechToken) return;
        // Try continuing with next chunk unless cancelled
        if (index < chunks.length) {
          speakNext();
        } else {
          finishAll();
        }
      };

      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        finishAll();
      }
    };

    // Chrome workaround: keep speechSynthesis alive on longer answers so it never cuts off
    clearKeepAlive();
    keepAliveTimer = window.setInterval(() => {
      if (token !== activeSpeechToken) {
        clearKeepAlive();
        return;
      }
      try {
        if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
          window.speechSynthesis.pause();
          window.speechSynthesis.resume();
        }
      } catch {
        // ignore browser quirks
      }
    }, 10000);

    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
    speakNext();
  };

  const immediateVoices = loadVoices();
  if (immediateVoices.length > 0) {
    startSpeaking(immediateVoices);
  } else {
    void waitForVoices(600).then((loaded) => startSpeaking(loaded));
  }

  return true;
}
