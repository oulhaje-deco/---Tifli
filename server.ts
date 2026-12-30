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
  if (/[\u2D30-\u2D7F]/.test(raw)) return 'tzm';
  if (/[\u0600-\u06FF]/.test(raw)) return 'ar';
  const lower = ` ${raw.toLowerCase()} `;
  if (/\b(bonjour|merci|bébé|bebe|combien|poids|vaccin|médicament|fièvre|manger|dormi|couche)\b/.test(lower)) return 'fr';
  if (/\b(hola|gracias|cuánto|cuanto|peso|vacuna|medicina|fiebre|comer|pañal|sueño)\b/.test(lower)) return 'es';
  if (/\b(hallo|bedankt|hoeveel|gewicht|vaccinatie|medicijn|luier|koorts|slaap|eten)\b/.test(lower)) return 'nl';
  if (/\b(wie viel|impfung|medikament|windel|fieber|schlaf|arzt|essen|hallo|danke)\b/.test(lower)) return 'de';
  if (/\b(ciao|grazie|quanto|vaccino|pannolino|febbre|sonno|mangiare|medico)\b/.test(lower)) return 'it';
  if (/\b(hello|how much|how many|weight|vaccine|medicine|diaper|fever|sleep|eat|doctor)\b/.test(lower)) return 'en';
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

function sanitizeHistory(raw: unknown): HistoryTurn[] {
  if (!Array.isArray(raw)) return [];
  const turns: HistoryTurn[] = [];
  for (const item of raw.slice(-6)) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Record<string, unknown>;
    const role = entry.role === 'assistant' ? 'assistant' : entry.role === 'user' ? 'user' : null;
    const text = sanitizeText(entry.text, 600);
    if (role && text) {
      turns.push({ role, text });
    }
  }
  return turns;
}

function buildSystemInstruction(userLang: string, babyData: Record<string, string>): string {
  const langName = LANG_NAMES[userLang] || LANG_NAMES.ar;
  const urgentPhrase = URGENT_PHRASES[userLang] || URGENT_PHRASES.ar;

  return [
    `You are a warm, practical pediatric parenting helper inside the Tifli family baby tracker app.`,
    `IMPORTANT: You MUST answer in EXACTLY the same language as the user's question. If user writes in Arabic/Darija, answer ONLY in Arabic/Darija. Never change language. Target language for this reply: ${langName}.`,
    `Keep answers concise, clear, calm, and easy to listen to aloud (2 to 4 short sentences max, plain text only, NO markdown bullets, NO asterisks, NO code blocks).`,
    `Use the child's real live data from Tifli/Firebase below whenever relevant instead of guessing:`,
    JSON.stringify(babyData),
    `Medical safety rules (CRITICAL):`,
    `- Never diagnose illnesses or prescribe prescription medication dosages.`,
    `- If the question mentions any serious or urgent symptom (high fever >= 39°C, any fever in a baby under 3 months, difficulty breathing, blue lips, seizures, extreme lethargy/unresponsiveness, blood in stool/vomit, severe dehydration, stiff neck, severe allergic swelling), start your response immediately with a clear urgent warning telling the parent to see a doctor right now (for example: "${urgentPhrase}") and advise emergency care.`,
    `- For general parenting, feeding, or nutrition questions not in the child's data, give practical age-appropriate guidance tailored to the child's age (${babyData.age || 'infant'}).`,
    `- Never claim you logged or modified any data in the app.`,
  ].join('\n');
}

function getHttpStatusFromError(err: unknown): number {
  const message = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;
  if (typeof status === 'number' && status >= 400 && status < 600) return status;
  if (message.includes('API_KEY_INVALID') || message.includes('400')) return 400;
  if (message.includes('PERMISSION_DENIED') || message.includes('403')) return 403;
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) return 429;
  if (message.includes('NOT_FOUND') || message.includes('404')) return 404;
  return 500;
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

async function callGeminiWithRetry(
  ai: GoogleGenAI,
  input: string,
  systemInstruction: string
): Promise<{ answer: string; sources: CitationSource[] }> {
  const maxAttempts = 2;
  let lastErr: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input,
        system_instruction: systemInstruction,
        tools: [{ type: 'google_search' }],
        generation_config: { thinking_level: 'low' },
        store: false,
      });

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
      const status = getHttpStatusFromError(err);
      const retryable = status === 429 || status >= 500;
      if (!retryable || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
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
    const detectedLang = detectServerLang(question, baseLang);
    const babyData = sanitizeBabyData(body.babyData);
    const history = sanitizeHistory(body.history);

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

    const fullInput = `${historyText}Question: ${question}`;

    try {
      const { answer, sources } = await callGeminiWithRetry(ai, fullInput, systemInstruction);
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
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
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
