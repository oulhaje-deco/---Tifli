import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ExternalLink,
  Globe,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { fmt, getTranslations, isValidLanguage, LANGUAGE_OPTIONS } from '../i18n';
import { useTifli } from '../store/tifliStore';
import type { AppLanguage } from '../types/tifli';
import {
  askBabyAssistant,
  buildBabyAssistantData,
  type AssistantMessage,
} from '../utils/babyAssistantData';
import { formatTimeHM, generateId } from '../utils/dateUtils';
import {
  getSpeechRecognitionCtor,
  isSpeechSynthesisSupported,
  loadVoices,
  SPEECH_RECOGNITION_LANGS,
  speakText,
  stopSpeaking,
  type SpeechRecognitionInstance,
} from '../utils/speechHelper';

interface AssistantDrawerProps {
  open: boolean;
  onClose: () => void;
}

const SILENCE_AUTO_SEND_MS = 2000;
const AI_LANG_STORAGE_KEY = 'tifli_ai_lang';
const AI_VOICE_LANG_STORAGE_KEY = 'tifli_ai_voice_lang';

type AiVoiceLang = 'ar' | 'fr';

function loadSavedAiLang(fallback: AppLanguage): AppLanguage {
  try {
    const saved = localStorage.getItem(AI_LANG_STORAGE_KEY);
    if (saved && isValidLanguage(saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function loadSavedVoiceLang(): AiVoiceLang {
  try {
    const saved = localStorage.getItem(AI_VOICE_LANG_STORAGE_KEY);
    if (saved === 'fr' || saved === 'ar') return saved;
  } catch {
    // ignore storage errors
  }
  return 'ar';
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read audio file'));
    reader.readAsDataURL(file);
  });
}

export const AssistantDrawer: React.FC<AssistantDrawerProps> = ({ open, onClose }) => {
  const { db, language } = useTifli();
  const [aiLang, setAiLang] = useState<AppLanguage>(() => loadSavedAiLang(language));
  const [langMenuOpen, setLangMenuOpen] = useState(false);

  const aiT = useMemo(() => getTranslations(aiLang), [aiLang]);

  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);

  // Voice output (TTS)
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voiceLang, setVoiceLang] = useState<AiVoiceLang>(() => loadSavedVoiceLang());
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  // Voice input (STT)
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const transcriptRef = useRef('');
  const autoSubmittedRef = useRef(false);

  const messagesRef = useRef<AssistantMessage[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const speechSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);

  useEffect(() => {
    if (!isSpeechSynthesisSupported()) return;
    loadVoices();
    window.speechSynthesis.onvoiceschanged = () => {
      loadVoices();
    };
  }, []);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const handleSelectVoiceLang = (next: AiVoiceLang) => {
    setVoiceLang(next);
    stopSpeaking();
    setSpeakingId(null);
    try {
      localStorage.setItem(AI_VOICE_LANG_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const handleSelectAiLang = (next: AppLanguage) => {
    setAiLang(next);
    setLangMenuOpen(false);
    try {
      localStorage.setItem(AI_LANG_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const babyData = useMemo(
    () => buildBabyAssistantData(db, aiLang, aiT),
    [db, aiLang, aiT]
  );

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const stopMic = useCallback(() => {
    clearSilenceTimer();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore browser quirks
      }
      recognitionRef.current = null;
    }
    setListening(false);
  }, [clearSilenceTimer]);

  const playReplyVoice = useCallback((id: string, text: string, lang: AppLanguage) => {
    if (!isSpeechSynthesisSupported()) return;
    // Any Arabic text strictly plays in ar-SA; English stays en-US; otherwise follow user's saved voice choice
    const targetLang: AppLanguage = /[\u0600-\u06FF]/.test(text)
      ? 'ar'
      : lang === 'en'
        ? 'en'
        : voiceLang;
    speakText(text, targetLang, {
      onStart: () => setSpeakingId(id),
      onEnd: () => setSpeakingId((curr) => (curr === id ? null : curr)),
    });
  }, [voiceLang]);

  const silenceAll = useCallback(() => {
    stopSpeaking();
    setSpeakingId(null);
  }, []);

  const handleClose = useCallback(() => {
    stopMic();
    silenceAll();
    setLangMenuOpen(false);
    onClose();
  }, [onClose, silenceAll, stopMic]);

  // Body scroll lock and cleanup on close/unmount
  useEffect(() => {
    if (!open) {
      stopMic();
      silenceAll();
      setLangMenuOpen(false);
      return;
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = window.setTimeout(() => inputRef.current?.focus(), 180);
    return () => {
      document.body.style.overflow = prev;
      window.clearTimeout(timer);
      stopMic();
      silenceAll();
    };
  }, [open, silenceAll, stopMic]);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, listening, uploadingAudio, open]);

  const sendQuestion = useCallback(
    async (rawText: string) => {
      const question = rawText.trim();
      if (!question || loading) return;

      stopMic();
      silenceAll();
      setMicError(null);

      const userMsg: AssistantMessage = {
        id: generateId('u'),
        role: 'user',
        text: question,
        timestamp: new Date().toISOString(),
      };

      const prevHistory = messagesRef.current;
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
      transcriptRef.current = '';
      setLoading(true);

      try {
        const result = await askBabyAssistant(question, aiLang, db, prevHistory);
        const replyMsg: AssistantMessage = {
          id: generateId('a'),
          role: 'assistant',
          text: result.answer,
          source: result.source,
          sources: result.sources,
          lang: result.detectedLang,
          timestamp: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, replyMsg]);

        if (voiceEnabled) {
          playReplyVoice(replyMsg.id, result.answer, result.detectedLang);
        }
      } catch (err) {
        const errorText = err instanceof Error ? err.message : aiT.assistant.errGeneric;
        const errMsg: AssistantMessage = {
          id: generateId('e'),
          role: 'assistant',
          text: errorText,
          isError: true,
          timestamp: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, errMsg]);
      } finally {
        setLoading(false);
      }
    },
    [aiLang, aiT.assistant.errGeneric, db, loading, playReplyVoice, silenceAll, stopMic, voiceEnabled]
  );

  const toggleMic = async () => {
    setMicError(null);
    silenceAll();

    if (listening) {
      const captured = transcriptRef.current.trim();
      stopMic();
      if (captured) {
        void sendQuestion(captured);
      }
      return;
    }

    const SpeechCtor = getSpeechRecognitionCtor();
    if (!SpeechCtor) {
      setMicError(aiT.assistant.micNotSupported);
      return;
    }

    // Request explicit microphone permission first so denied state shows clear browser instructions
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      } catch (err) {
        const name = (err as { name?: string })?.name || '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setMicError(aiT.assistant.micPermissionDenied);
        } else {
          setMicError(aiT.assistant.micError);
        }
        return;
      }
    }

    try {
      const recognition = new SpeechCtor();
      recognition.lang = SPEECH_RECOGNITION_LANGS[aiLang] || 'ar-MA';
      recognition.continuous = false;
      recognition.interimResults = true;
      transcriptRef.current = '';
      autoSubmittedRef.current = false;

      recognition.onresult = (event) => {
        let combined = '';
        for (let i = 0; i < event.results.length; i += 1) {
          const piece = event.results[i]?.[0]?.transcript || '';
          combined += `${piece} `;
        }
        const cleaned = combined.trim();
        if (!cleaned) return;
        transcriptRef.current = cleaned;
        setInput(cleaned);

        // Reset the 2-second silence auto-send timer every time speech updates
        clearSilenceTimer();
        silenceTimerRef.current = window.setTimeout(() => {
          if (!autoSubmittedRef.current && transcriptRef.current.trim()) {
            autoSubmittedRef.current = true;
            const finalText = transcriptRef.current.trim();
            stopMic();
            void sendQuestion(finalText);
          }
        }, SILENCE_AUTO_SEND_MS);
      };

      recognition.onerror = (ev) => {
        stopMic();
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          setMicError(aiT.assistant.micPermissionDenied);
          return;
        }
        if (ev.error === 'no-speech' || ev.error === 'aborted') {
          return;
        }
        setMicError(aiT.assistant.micError);
      };

      recognition.onend = () => {
        clearSilenceTimer();
        recognitionRef.current = null;
        setListening(false);
        const finalText = transcriptRef.current.trim();
        if (!autoSubmittedRef.current && finalText) {
          autoSubmittedRef.current = true;
          void sendQuestion(finalText);
        }
      };

      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      stopMic();
      setMicError(aiT.assistant.micError);
    }
  };

  const handleAudioFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setMicError(aiT.assistant.audioTooLarge);
      return;
    }

    setMicError(null);
    setUploadingAudio(true);
    try {
      const base64 = await fileToBase64(file);
      const res = await fetch('/api/transcribe-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType: file.type || 'audio/mp3',
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
      if (!res.ok || !data.text) {
        setMicError(aiT.assistant.audioUploadError);
        return;
      }
      setInput(data.text);
      void sendQuestion(data.text);
    } catch {
      setMicError(aiT.assistant.audioUploadError);
    } finally {
      setUploadingAudio(false);
    }
  };

  if (!open) return null;

  const quickQuestions = [
    aiT.assistant.quickFeed,
    aiT.assistant.quickMedicine,
    aiT.assistant.quickMeals,
    aiT.assistant.quickVaccine,
  ];

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const currentLangOption = LANGUAGE_OPTIONS.find((l) => l.code === aiLang) || LANGUAGE_OPTIONS[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-xs no-print"
      role="dialog"
      aria-modal="true"
      aria-label={aiT.assistant.title}
    >
      <div className="fixed inset-0" onClick={handleClose} aria-hidden="true" />
      <div className="relative z-10 w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col h-[88vh] sm:h-[80vh] max-h-[780px] overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-white shrink-0 relative">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#EBF8FB] text-[#0E7490] flex items-center justify-center shrink-0 text-xl">
              <span role="img" aria-hidden="true">🤖</span>
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">{aiT.assistant.title}</h2>
              <p className="text-xs text-slate-500 truncate">
                {loading
                  ? aiT.assistant.thinking
                  : fmt(aiT.assistant.subtitle, { name: babyData.name })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {/* Language Switcher inside AI chat saved in localStorage: tifli_ai_lang */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setLangMenuOpen((v) => !v)}
                className="min-h-[38px] px-2 rounded-full bg-[#F4F7F9] hover:bg-[#EBF8FB] text-slate-700 text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer"
                aria-label={aiT.selectLanguage}
                title={aiT.selectLanguage}
              >
                <Globe className="w-3.5 h-3.5 text-[#0E7490]" />
                <span>{currentLangOption.flag}</span>
              </button>
              {langMenuOpen && (
                <div className="absolute end-0 top-11 z-20 w-48 rounded-2xl bg-white border border-slate-200 shadow-xl py-1.5 max-h-64 overflow-y-auto">
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => handleSelectAiLang(opt.code)}
                      className={`w-full px-3.5 py-2 text-start text-xs font-bold flex items-center justify-between gap-2 hover:bg-[#EBF8FB] cursor-pointer ${
                        opt.code === aiLang ? 'text-[#0E7490] bg-[#EBF8FB]/60' : 'text-slate-700'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span>{opt.flag}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Voice auto-reply toggle (🔊 / 🔇) */}
            {isSpeechSynthesisSupported() && (
              <button
                type="button"
                onClick={() => {
                  if (voiceEnabled) {
                    silenceAll();
                    setVoiceEnabled(false);
                  } else {
                    setVoiceEnabled(true);
                  }
                }}
                className={`min-h-[38px] min-w-[38px] rounded-full flex items-center justify-center transition cursor-pointer ${
                  voiceEnabled
                    ? 'bg-[#EFFBEE] text-[#15803D] hover:bg-[#A8E6A3]/40'
                    : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                }`}
                aria-label={voiceEnabled ? aiT.assistant.voiceOn : aiT.assistant.voiceOff}
                title={voiceEnabled ? aiT.assistant.voiceOn : aiT.assistant.voiceOff}
              >
                {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
            )}

            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  silenceAll();
                  setMessages([]);
                }}
                className="min-h-[38px] min-w-[38px] rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 transition cursor-pointer"
                aria-label={aiT.assistant.clearChat}
                title={aiT.assistant.clearChat}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              className="min-h-[38px] min-w-[38px] rounded-full flex items-center justify-center text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              aria-label={aiT.common.close}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Live Baby Snapshot Strip */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#F4F7F9] border-b border-slate-100 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 shrink-0">
          <span className="font-bold text-slate-800">{babyData.name}</span>
          <span>{babyData.age}</span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="tabular-nums font-semibold text-[#0E7490]">{babyData.weight}</span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="tabular-nums font-semibold text-[#15803D]">{babyData.feedsToday}</span>
        </div>

        {/* Voice Language Selector saved in localStorage: tifli_ai_voice_lang */}
        {isSpeechSynthesisSupported() && (
          <div className="px-4 sm:px-5 py-2 bg-white border-b border-slate-100 flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleSelectVoiceLang('ar')}
              aria-pressed={voiceLang === 'ar'}
              className={`min-h-[34px] px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                voiceLang === 'ar'
                  ? 'bg-[#0E7490] text-white shadow-xs'
                  : 'bg-[#F4F7F9] border border-slate-200 text-slate-700 hover:bg-[#EBF8FB]'
              }`}
            >
              صوت عربي 🇲🇦
            </button>
            <button
              type="button"
              onClick={() => handleSelectVoiceLang('fr')}
              aria-pressed={voiceLang === 'fr'}
              className={`min-h-[34px] px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                voiceLang === 'fr'
                  ? 'bg-[#0E7490] text-white shadow-xs'
                  : 'bg-[#F4F7F9] border border-slate-200 text-slate-700 hover:bg-[#EBF8FB]'
              }`}
            >
              صوت فرنسي 🇫🇷
            </button>
          </div>
        )}

        {/* Active Speaking Stop Bar */}
        {speakingId && (
          <div className="px-4 sm:px-5 py-2 bg-[#EFFBEE] border-b border-[#A8E6A3]/60 flex items-center justify-between gap-2 shrink-0">
            <span className="text-xs font-bold text-[#15803D] flex items-center gap-2">
              <Volume2 className="w-4 h-4 animate-pulse" />
              <span>{aiT.assistant.voiceOn}</span>
            </span>
            <button
              type="button"
              onClick={silenceAll}
              className="min-h-[32px] px-3 rounded-xl bg-white border border-[#A8E6A3] text-[#15803D] text-xs font-bold cursor-pointer hover:bg-[#EFFBEE]"
            >
              {aiT.assistant.stopSpeaking}
            </button>
          </div>
        )}

        {/* Messages Thread (WhatsApp-like bubbles in Tifli palette) */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3 bg-[#F4F7F9]/75">
          {messages.length === 0 ? (
            <div className="space-y-4 pt-1">
              <div className="rounded-2xl bg-amber-50/90 border border-amber-200/80 p-3.5 flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <p className="text-xs font-medium text-amber-950 leading-relaxed">
                  {aiT.assistant.safetyNote}
                </p>
              </div>

              {/* 4 Ready-Made Quick Examples */}
              <div className="flex flex-col gap-2.5">
                {quickQuestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendQuestion(q)}
                    className="text-start rounded-2xl bg-white border border-slate-200/80 hover:border-[#7ED6E8] hover:bg-[#EBF8FB]/50 px-4 py-3 text-sm font-bold text-slate-800 transition cursor-pointer shadow-xs flex items-center justify-between gap-2"
                  >
                    <span>{q}</span>
                    <Sparkles className="w-4 h-4 text-[#0E7490] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isThisSpeaking = speakingId === msg.id;
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                      isUser
                        ? 'bg-[#0E7490] text-white font-medium rounded-ee-md'
                        : msg.isError
                          ? 'bg-rose-50 border border-rose-200 text-rose-900 font-medium'
                          : 'bg-white border border-slate-200/80 text-slate-900 shadow-xs rounded-es-md'
                    }`}
                  >
                    <p>{msg.text}</p>

                    {/* Grounded web citations when Gemini uses Search */}
                    {!isUser && !msg.isError && msg.sources && msg.sources.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-slate-100 space-y-1">
                        <p className="text-[11px] font-bold text-slate-500">{aiT.assistant.sourcesLabel}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.sources.map((src) => (
                            <a
                              key={src.url}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0E7490] bg-[#EBF8FB] px-2 py-1 rounded-lg hover:underline max-w-full truncate"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              <span className="truncate">{src.title || new URL(src.url).hostname}</span>
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Source + replay/stop + timestamp */}
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      {!isUser && !msg.isError ? (
                        <span
                          className={`text-[10px] font-semibold ${
                            msg.source === 'data' ? 'text-[#15803D]' : 'text-[#0E7490]'
                          }`}
                        >
                          {(() => {
                            const msgT = getTranslations(msg.lang || aiLang);
                            return msg.source === 'data'
                              ? fmt(msgT.assistant.sourceData, { name: babyData.name })
                              : msgT.assistant.sourceGemini;
                          })()}
                        </span>
                      ) : (
                        <span />
                      )}

                      <div className="flex items-center gap-2">
                        {!isUser && !msg.isError && isSpeechSynthesisSupported() && (
                          <button
                            type="button"
                            onClick={() => {
                              if (isThisSpeaking) {
                                silenceAll();
                              } else {
                                playReplyVoice(msg.id, msg.text, msg.lang || aiLang);
                              }
                            }}
                            className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg transition cursor-pointer ${
                              isThisSpeaking
                                ? 'bg-[#EFFBEE] text-[#15803D]'
                                : 'bg-slate-100 text-slate-600 hover:bg-[#EBF8FB] hover:text-[#0E7490]'
                            }`}
                            aria-label={isThisSpeaking ? aiT.assistant.stopSpeaking : aiT.assistant.speakMessage}
                          >
                            {isThisSpeaking ? (
                              <>
                                <VolumeX className="w-3 h-3" />
                                <span>{aiT.assistant.stopSpeaking}</span>
                              </>
                            ) : (
                              <>
                                <RotateCcw className="w-3 h-3" />
                                <span>{aiT.assistant.speakMessage}</span>
                              </>
                            )}
                          </button>
                        )}
                        <span className={`text-[10px] tabular-nums ${isUser ? 'text-white/75' : 'text-slate-400'}`}>
                          {formatTimeHM(msg.timestamp)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {(loading || uploadingAudio) && (
            <div className="flex justify-start">
              <div className="rounded-2xl bg-white border border-slate-200/80 px-4 py-2.5 flex items-center gap-2 text-xs font-semibold text-slate-600 shadow-xs">
                <Loader2 className="w-4 h-4 animate-spin text-[#0E7490]" />
                <span>{uploadingAudio ? aiT.assistant.transcribingAudio : aiT.assistant.thinking}</span>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Listening / Mic Status Bar */}
        {(listening || micError) && (
          <div
            className={`px-4 py-2 text-xs font-bold border-t flex items-center justify-between gap-2 shrink-0 ${
              micError
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            <span className="flex items-center gap-2 leading-relaxed">
              {listening && <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse shrink-0" />}
              <span>{micError || aiT.assistant.micListening}</span>
            </span>
            {micError && (
              <button
                type="button"
                onClick={() => setMicError(null)}
                className="text-rose-700 font-bold cursor-pointer shrink-0"
                aria-label={aiT.common.close}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Quick Examples Strip inside active conversation */}
        {messages.length > 0 && !listening && (
          <div className="px-4 pt-2 bg-white border-t border-slate-100 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
            {quickQuestions.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => void sendQuestion(q)}
                className="whitespace-nowrap text-xs font-bold px-3 py-1.5 rounded-xl bg-[#F4F7F9] border border-slate-200/80 text-slate-700 hover:border-[#7ED6E8] hover:text-[#0E7490] disabled:opacity-50 transition cursor-pointer shrink-0"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        {/* Input Form: Mic 🎤 (or Upload Audio fallback) + Keyboard + Send */}
        <form
          onSubmit={onSubmit}
          className="px-3.5 sm:px-4 py-3 bg-white border-t border-slate-100 flex items-center gap-2 shrink-0 pb-safe"
        >
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={handleAudioFileUpload}
          />

          {speechSupported ? (
            <button
              type="button"
              onClick={() => void toggleMic()}
              disabled={loading || uploadingAudio}
              aria-label={listening ? aiT.assistant.stopSpeaking : aiT.assistant.micStart}
              title={listening ? aiT.assistant.micListening : aiT.assistant.micStart}
              className={`min-h-[46px] min-w-[46px] rounded-2xl flex items-center justify-center transition cursor-pointer shrink-0 disabled:opacity-45 ${
                listening
                  ? 'bg-rose-600 text-white animate-pulse shadow-md'
                  : 'bg-[#EFFBEE] text-[#15803D] border border-[#A8E6A3] hover:bg-[#A8E6A3]/40'
              }`}
            >
              {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => audioInputRef.current?.click()}
              disabled={loading || uploadingAudio}
              aria-label={aiT.assistant.uploadAudioBtn}
              title={aiT.assistant.uploadAudioBtn}
              className="min-h-[46px] px-3 rounded-2xl bg-[#EFFBEE] text-[#15803D] border border-[#A8E6A3] hover:bg-[#A8E6A3]/40 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 disabled:opacity-45"
            >
              <Upload className="w-4 h-4" />
              <span className="hidden sm:inline">{aiT.assistant.uploadAudioBtn}</span>
            </button>
          )}

          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={aiT.assistant.placeholder}
            maxLength={1000}
            className="flex-1 min-h-[46px] rounded-2xl bg-[#F4F7F9] border border-slate-200 px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0E7490] focus:ring-2 focus:ring-[#7ED6E8]/40 transition"
          />

          <button
            type="submit"
            disabled={!input.trim() || loading || uploadingAudio}
            aria-label={aiT.assistant.send}
            className="min-h-[46px] min-w-[46px] px-4 rounded-2xl bg-[#0E7490] text-white font-bold text-sm flex items-center justify-center gap-1.5 hover:bg-[#0C637A] disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">{aiT.assistant.send}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
