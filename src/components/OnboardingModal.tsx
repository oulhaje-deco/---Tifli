import React, { useState } from 'react';
import { fmt } from '../i18n';
import { createEmptyDB, createSeedDB, useTifli } from '../store/tifliStore';
import { ParentRole } from '../types/tifli';
import { LanguageSwitcher } from './common/LanguageSwitcher';
import { FieldLabel, inputClass } from './common/UI';

export const OnboardingModal: React.FC = () => {
  const { db, language, t, updateDB, showToast } = useTifli();
  const [role, setRole] = useState<ParentRole>('mama');
  const [parentName, setParentName] = useState('');
  const [babyName, setBabyName] = useState(db.baby.name || 'آدم');
  const [birthDate, setBirthDate] = useState(db.baby.birthDate);
  const [gender, setGender] = useState<'boy' | 'girl'>(db.baby.gender);
  const [useSamples, setUseSamples] = useState(true);

  if (db.onboarded) return null;

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = parentName.trim() || (role === 'mama' ? t.common.mama : t.common.baba);
    const parent = { role, name: finalName };
    updateDB(() =>
      useSamples
        ? createSeedDB({
            onboarded: true,
            parent,
            babyName: babyName.trim() || 'آدم',
            birthDate,
            gender,
            language,
          })
        : createEmptyDB(parent, babyName.trim() || t.appName, birthDate, gender, language)
    );
    showToast(fmt(t.onboarding.welcomeToast, { name: finalName }));
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#F4F7F9] overflow-y-auto flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-xl shadow-slate-200/70">
        <div className="flex justify-end mb-2">
          <LanguageSwitcher />
        </div>
        <div className="text-center mb-6">
          <img
            src="/pwa-192x192.png"
            alt={t.appName}
            className="w-16 h-16 rounded-2xl mx-auto mb-3 shadow-sm"
          />
          <h1 className="text-2xl font-bold text-slate-900">{t.onboarding.title}</h1>
          <p className="text-sm text-slate-500 mt-1">{t.onboarding.subtitle}</p>
        </div>

        <form onSubmit={handleStart} className="space-y-5">
          <div>
            <FieldLabel>{t.onboarding.whoEntering}</FieldLabel>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole('mama')}
                className={`min-h-[68px] rounded-2xl p-3 flex flex-col items-center justify-center gap-1 font-bold text-base border-2 transition cursor-pointer ${
                  role === 'mama'
                    ? 'bg-[#EBF8FB] border-[#0E7490] text-[#0E7490]'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>{t.onboarding.imMama}</span>
              </button>
              <button
                type="button"
                onClick={() => setRole('baba')}
                className={`min-h-[68px] rounded-2xl p-3 flex flex-col items-center justify-center gap-1 font-bold text-base border-2 transition cursor-pointer ${
                  role === 'baba'
                    ? 'bg-[#EBF8FB] border-[#0E7490] text-[#0E7490]'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>{t.onboarding.imBaba}</span>
              </button>
            </div>
          </div>

          <div>
            <FieldLabel>{t.onboarding.yourNameOptional}</FieldLabel>
            <input
              type="text"
              value={parentName}
              onChange={(e) => setParentName(e.target.value)}
              placeholder={role === 'mama' ? t.onboarding.mamaPlaceholder : t.onboarding.babaPlaceholder}
              className={inputClass}
            />
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-4">
            <div>
              <FieldLabel>{t.onboarding.babyName}</FieldLabel>
              <input
                type="text"
                required
                value={babyName}
                onChange={(e) => setBabyName(e.target.value)}
                placeholder={t.onboarding.babyNamePlaceholder}
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel>{t.onboarding.birthDate}</FieldLabel>
                <input
                  type="date"
                  required
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <FieldLabel>{t.common.gender}</FieldLabel>
                <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-2xl min-h-[46px]">
                  <button
                    type="button"
                    onClick={() => setGender('boy')}
                    className={`rounded-xl text-sm font-bold transition cursor-pointer ${
                      gender === 'boy' ? 'bg-white text-[#0E7490] shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {t.common.boy}
                  </button>
                  <button
                    type="button"
                    onClick={() => setGender('girl')}
                    className={`rounded-xl text-sm font-bold transition cursor-pointer ${
                      gender === 'girl' ? 'bg-white text-[#0E7490] shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {t.common.girl}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#EFFBEE] text-slate-800 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={useSamples}
              onChange={(e) => setUseSamples(e.target.checked)}
              className="mt-1 w-4 h-4 accent-[#15803D]"
            />
            <span className="text-xs leading-relaxed">
              <strong className="block text-sm text-[#15803D]">{t.onboarding.fillSamplesTitle}</strong>
              {t.onboarding.fillSamplesDesc}
            </span>
          </label>

          <button
            type="submit"
            className="w-full min-h-[52px] rounded-2xl bg-[#0E7490] text-white font-bold text-base shadow-sm hover:bg-[#0C637A] active:scale-[0.98] transition cursor-pointer"
          >
            {t.onboarding.startNow}
          </button>
        </form>
      </div>
    </div>
  );
};
