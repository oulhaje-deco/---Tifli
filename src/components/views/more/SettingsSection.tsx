import React, { useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { useTifli } from '../../../store/tifliStore';
import { ParentRole } from '../../../types/tifli';
import { fmt } from '../../../i18n';
import { FieldLabel, inputClass, PhotoUploader, PWAInstallButton } from '../../common/UI';
import { FamilySyncCard } from './FamilySyncCard';

export const SettingsSection: React.FC = () => {
  const { db, t, updateDB, exportJSON, importJSON, resetAllData, showToast } = useTifli();
  const fileRef = useRef<HTMLInputElement>(null);

  const [babyName, setBabyName] = useState(db.baby.name);
  const [birthDate, setBirthDate] = useState(db.baby.birthDate);
  const [gender, setGender] = useState<'boy' | 'girl'>(db.baby.gender);
  const [dailyTarget, setDailyTarget] = useState(String(db.diaperStock.dailyTarget));
  const [diaperLow, setDiaperLow] = useState(String(db.diaperStock.lowThreshold));
  const [milkBrand, setMilkBrand] = useState(db.milkStock.brandName);
  const [parentName, setParentName] = useState(db.activeParent.name);
  const [confirmReset, setConfirmReset] = useState<'none' | 'empty' | 'samples'>('none');

  const switchRole = (role: ParentRole) => {
    const label = role === 'mama' ? t.common.mama : t.common.baba;
    updateDB((prev) => ({
      ...prev,
      activeParent: { role, name: label },
    }));
    setParentName(label);
    showToast(
      fmt(t.settings.switchedToast, { who: `${label} ${role === 'mama' ? '❤️' : '💙'}` })
    );
  };

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateDB((prev) => ({
      ...prev,
      activeParent: {
        ...prev.activeParent,
        name:
          parentName.trim() ||
          (prev.activeParent.role === 'mama' ? t.common.mama : t.common.baba),
      },
      baby: {
        ...prev.baby,
        name: babyName.trim() || prev.baby.name,
        birthDate,
        gender,
      },
      diaperStock: {
        ...prev.diaperStock,
        dailyTarget: Math.max(1, parseInt(dailyTarget, 10) || 8),
        lowThreshold: Math.max(1, parseInt(diaperLow, 10) || 10),
      },
      milkStock: {
        ...prev.milkStock,
        brandName: milkBrand.trim(),
      },
    }));
    showToast(t.settings.settingsSaved);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importJSON(text);
    if (!res.ok && res.error) showToast(res.error);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <FamilySyncCard />

      {/* Active Parent Switch */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-3">
        <h2 className="text-lg font-bold text-slate-900">{t.settings.switchAccountTitle}</h2>
        <p className="text-xs text-slate-500">{t.settings.switchAccountDesc}</p>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => switchRole('mama')}
            className={`min-h-[54px] rounded-2xl font-bold text-base border-2 transition cursor-pointer ${
              db.activeParent.role === 'mama'
                ? 'bg-[#EBF8FB] border-[#0E7490] text-[#0E7490]'
                : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            {t.common.mama} ❤️
          </button>
          <button
            type="button"
            onClick={() => switchRole('baba')}
            className={`min-h-[54px] rounded-2xl font-bold text-base border-2 transition cursor-pointer ${
              db.activeParent.role === 'baba'
                ? 'bg-[#EBF8FB] border-[#0E7490] text-[#0E7490]'
                : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            {t.common.baba} 💙
          </button>
        </div>
      </section>

      {/* Baby Profile */}
      <form onSubmit={saveProfile} className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-4">
        <h2 className="text-lg font-bold text-slate-900">{t.settings.profileTitle}</h2>
        <PhotoUploader
          value={db.baby.photo}
          circular
          label={t.settings.uploadBabyPhoto}
          onChange={(photo) =>
            updateDB((prev) => ({ ...prev, baby: { ...prev.baby, photo } }))
          }
        />
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <FieldLabel>{t.settings.babyName}</FieldLabel>
            <input type="text" required value={babyName} onChange={(e) => setBabyName(e.target.value)} className={inputClass} />
          </div>
          <div>
            <FieldLabel>{t.settings.birthDate}</FieldLabel>
            <input type="date" required value={birthDate} onChange={(e) => setBirthDate(e.target.value)} className={inputClass} />
          </div>
          <div>
            <FieldLabel>{t.common.gender}</FieldLabel>
            <select value={gender} onChange={(e) => setGender(e.target.value as 'boy' | 'girl')} className={inputClass}>
              <option value="boy">{t.common.boy}</option>
              <option value="girl">{t.common.girl}</option>
            </select>
          </div>
          <div>
            <FieldLabel>{t.settings.displayName}</FieldLabel>
            <input type="text" value={parentName} onChange={(e) => setParentName(e.target.value)} className={inputClass} />
          </div>
          <div>
            <FieldLabel>{t.settings.dailyDiaperTarget}</FieldLabel>
            <input type="number" min={1} max={20} value={dailyTarget} onChange={(e) => setDailyTarget(e.target.value)} className={`${inputClass} tabular-nums`} />
          </div>
          <div>
            <FieldLabel>{t.settings.diaperLowThreshold}</FieldLabel>
            <input type="number" min={1} max={50} value={diaperLow} onChange={(e) => setDiaperLow(e.target.value)} className={`${inputClass} tabular-nums`} />
          </div>
          <div className="sm:col-span-2">
            <FieldLabel>{t.settings.milkBrand}</FieldLabel>
            <input type="text" value={milkBrand} onChange={(e) => setMilkBrand(e.target.value)} className={inputClass} placeholder={t.settings.milkBrandPlaceholder} />
          </div>
        </div>
        <button type="submit" className="w-full min-h-[48px] rounded-2xl bg-[#0E7490] text-white font-bold cursor-pointer">
          {t.settings.saveSettings}
        </button>
      </form>

      {/* Offline Install & Backup */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-3">
        <h2 className="text-lg font-bold text-slate-900">{t.settings.offlineBackupTitle}</h2>
        <p className="text-xs text-slate-500">{t.settings.offlineBackupDesc}</p>

        <PWAInstallButton />

        <div className="grid sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={exportJSON}
            className="min-h-[48px] rounded-2xl bg-[#EBF8FB] text-[#0E7490] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{t.settings.exportBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="min-h-[48px] rounded-2xl bg-[#EFFBEE] text-[#15803D] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>{t.settings.importBtn}</span>
          </button>
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={handleImport} />
        </div>
      </section>

      {/* Reset */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-3">
        <h2 className="text-lg font-bold text-slate-900">{t.settings.resetTitle}</h2>
        {confirmReset === 'none' ? (
          <div className="grid sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setConfirmReset('empty')}
              className="min-h-[46px] rounded-2xl bg-rose-50 text-rose-700 font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{t.settings.resetEmptyBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset('samples')}
              className="min-h-[46px] rounded-2xl bg-slate-100 text-slate-700 font-bold text-sm cursor-pointer"
            >
              {t.settings.resetSamplesBtn}
            </button>
          </div>
        ) : (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 space-y-3">
            <p className="text-sm font-bold text-rose-900">
              {confirmReset === 'empty'
                ? t.settings.confirmEmptyText
                : t.settings.confirmSamplesText}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  resetAllData(confirmReset === 'samples');
                  setConfirmReset('none');
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-rose-600 text-white font-bold text-sm cursor-pointer"
              >
                {t.settings.yesConfirm}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset('none')}
                className="flex-1 min-h-[44px] rounded-xl bg-white text-slate-700 font-bold text-sm border border-slate-200 cursor-pointer"
              >
                {t.common.cancel}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
