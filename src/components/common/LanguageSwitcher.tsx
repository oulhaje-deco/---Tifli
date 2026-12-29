import React, { useEffect, useRef, useState } from 'react';
import { Check, Globe } from 'lucide-react';
import { LANGUAGE_OPTIONS } from '../../i18n';
import { useTifli } from '../../store/tifliStore';

export const LanguageSwitcher: React.FC = () => {
  const { language, setLanguage, t } = useTifli();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const currentOpt = LANGUAGE_OPTIONS.find((opt) => opt.code === language) || LANGUAGE_OPTIONS[0];

  return (
    <div ref={wrapperRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t.selectLanguage}
        aria-expanded={open}
        aria-haspopup="listbox"
        title={t.selectLanguage}
        className="min-h-[42px] px-2.5 rounded-2xl bg-[#EBF8FB] hover:bg-[#7ED6E8]/35 border border-[#7ED6E8]/70 text-[#0E7490] inline-flex items-center justify-center gap-1 text-sm font-bold transition cursor-pointer whitespace-nowrap shrink-0"
      >
        <Globe className="w-4 h-4 shrink-0" />
        <span className="text-xs leading-none" aria-hidden="true">
          {currentOpt.flag}
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t.selectLanguage}
          className="fixed sm:absolute top-16 sm:top-full sm:mt-2 inset-x-4 sm:inset-x-auto sm:end-0 z-50 sm:w-64 bg-white rounded-2xl shadow-xl border border-slate-200/80 py-2 overflow-hidden animate-sheet-up"
        >
          <p className="px-4 py-1.5 text-xs font-bold text-slate-400 border-b border-slate-100">
            {t.selectLanguage}
          </p>
          <div className="max-h-[70vh] overflow-y-auto py-1">
            {LANGUAGE_OPTIONS.map((opt) => {
              const selected = opt.code === language;
              return (
                <button
                  key={opt.code}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  dir={opt.dir}
                  onClick={() => {
                    setLanguage(opt.code);
                    setOpen(false);
                  }}
                  className={`w-full min-h-[44px] px-4 py-2 flex items-center justify-between gap-2 text-sm transition cursor-pointer ${
                    selected
                      ? 'bg-[#EBF8FB] text-[#0E7490] font-bold'
                      : 'text-slate-700 hover:bg-slate-50 font-medium'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 truncate">
                    <span className="text-base leading-none shrink-0" aria-hidden="true">
                      {opt.flag}
                    </span>
                    <span className="truncate">{opt.label}</span>
                  </span>
                  {selected && <Check className="w-4 h-4 text-[#15803D] shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
