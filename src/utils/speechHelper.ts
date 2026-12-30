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
  ar: ['ar-MA', 'ar-DZ', 'ar-TN', 'ar-SA', 'ar-EG', 'ar'],
  fr: ['fr-FR', 'fr-MA', 'fr-CA', 'fr'],
  en: ['en-US', 'en-GB', 'en'],
  es: ['es-ES', 'es-MX', 'es'],
  tzm: ['ar-MA', 'fr-FR', 'ar', 'fr'],
  nl: ['nl-NL', 'nl-BE', 'nl'],
  de: ['de-DE', 'de-AT', 'de'],
  it: ['it-IT', 'it'],
};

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

export function stripEmojisForSpeech(text: string): string {
  return text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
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

function pickBestVoice(lang: AppLanguage): SpeechSynthesisVoice | null {
  if (!isSpeechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const candidates = TTS_VOICE_CANDIDATES[lang] || TTS_VOICE_CANDIDATES.ar;
  for (const tag of candidates) {
    const exact = voices.find((v) => v.lang.toLowerCase() === tag.toLowerCase());
    if (exact) return exact;
  }
  for (const tag of candidates) {
    const prefix = tag.split('-')[0].toLowerCase();
    const partial = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (partial) return partial;
  }
  return null;
}

export function stopSpeaking(): void {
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
  const clean = stripEmojisForSpeech(text);
  if (!clean) {
    callbacks?.onEnd?.();
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    const voice = pickBestVoice(lang);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = SPEECH_RECOGNITION_LANGS[lang] || 'ar-MA';
    }
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.onstart = () => callbacks?.onStart?.();
    utterance.onend = () => callbacks?.onEnd?.();
    utterance.onerror = () => callbacks?.onEnd?.();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    callbacks?.onEnd?.();
    return false;
  }
}
