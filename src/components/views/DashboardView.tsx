import React, { useMemo, useRef, useState } from 'react';
import {
  Baby,
  Camera,
  ChevronLeft,
  Droplets,
  Moon,
  Pill,
  Scale,
  ShieldCheck,
  Sun,
  Thermometer,
} from 'lucide-react';
import {
  calculateAgeLocalized,
  fmt,
  formatDateLocalized,
  formatDaysRemainingLocalized,
  formatDurationLocalized,
  formatTimeAgoLocalized,
  translateVaccine,
} from '../../i18n';
import { useTifli } from '../../store/tifliStore';
import { DiaperType, FeedType, MainTab } from '../../types/tifli';
import {
  daysUntilDate,
  fileToCompressedDataUrl,
  formatTimeHM,
  getVaccineExpectedDate,
  isSameDay,
  todayISO,
} from '../../utils/dateUtils';
import { AuthorStamp, BottomSheet, FieldLabel, inputClass } from '../common/UI';

export const DashboardView: React.FC<{
  onNavigate: (tab: MainTab, subTab?: string) => void;
}> = ({ onNavigate }) => {
  const { db, language, t, updateDB, makeMeta, showToast } = useTifli();
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const [quickFeedOpen, setQuickFeedOpen] = useState(false);
  const [feedType, setFeedType] = useState<FeedType>('formula');
  const [feedAmount, setFeedAmount] = useState('150');

  const [quickDiaperOpen, setQuickDiaperOpen] = useState(false);
  const [quickDiaperType, setQuickDiaperType] = useState<DiaperType>('wet');

  const [quickFeverOpen, setQuickFeverOpen] = useState(false);
  const [feverTemp, setFeverTemp] = useState('37.0');
  const [feverNote, setFeverNote] = useState('');

  const today = todayISO();
  const age = useMemo(() => calculateAgeLocalized(db.baby.birthDate, language), [db.baby.birthDate, language]);

  const latestGrowth = useMemo(
    () => [...db.growth].sort((a, b) => b.date.localeCompare(a.date))[0],
    [db.growth]
  );

  const nextVaccine = useMemo(() => {
    const pending = db.vaccines
      .filter((v) => !v.done)
      .map((v) => {
        const expected = getVaccineExpectedDate(db.baby.birthDate, v);
        return { vaccine: v, expected, daysLeft: daysUntilDate(expected) };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft);
    return pending[0] ?? null;
  }, [db.vaccines, db.baby.birthDate]);

  const nextMedicine = useMemo(() => {
    const active = db.medicines
      .filter((m) => m.active)
      .sort((a, b) => {
        const ta = a.nextDueAt ? new Date(a.nextDueAt).getTime() : Infinity;
        const tb = b.nextDueAt ? new Date(b.nextDueAt).getTime() : Infinity;
        return ta - tb;
      });
    return active[0] ?? null;
  }, [db.medicines]);

  const activeSleep = useMemo(() => db.sleeps.find((s) => !s.endAt) ?? null, [db.sleeps]);
  const [sleepTick, setSleepTick] = useState(0);

  React.useEffect(() => {
    if (!activeSleep) return;
    const id = setInterval(() => setSleepTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, [activeSleep]);

  const todaySleepMinutes = useMemo(() => {
    const dayStart = new Date(`${today}T00:00:00`).getTime();
    const dayEnd = dayStart + 24 * 3600 * 1000;
    return db.sleeps.reduce((sum, s) => {
      const start = new Date(s.startAt).getTime();
      const end = s.endAt ? new Date(s.endAt).getTime() : Date.now();
      const overlapStart = Math.max(start, dayStart);
      const overlapEnd = Math.min(end, dayEnd);
      if (overlapEnd <= overlapStart) return sum;
      return sum + (overlapEnd - overlapStart) / 60000;
    }, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db.sleeps, today, sleepTick]);

  const todayDiapers = useMemo(
    () => db.diapers.filter((d) => isSameDay(d.time, today)),
    [db.diapers, today]
  );

  const diaperRatio = Math.min(
    100,
    Math.round((todayDiapers.length / Math.max(1, db.diaperStock.dailyTarget)) * 100)
  );

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToCompressedDataUrl(file, 520, 0.78);
      updateDB((prev) => ({ ...prev, baby: { ...prev.baby, photo: dataUrl } }));
      showToast(t.dashboard.avatarUpdated);
    } catch {
      showToast(t.common.photoReadError);
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveQuickFeed = (e: React.FormEvent) => {
    e.preventDefault();
    updateDB((prev) => ({
      ...prev,
      feeds: [
        {
          ...makeMeta('fd'),
          time: new Date().toISOString(),
          type: feedType,
          amountMl: feedType !== 'breast' && feedAmount ? Number(feedAmount) : undefined,
        },
        ...prev.feeds,
      ],
    }));
    setQuickFeedOpen(false);
    showToast(t.dashboard.feedSaved);
  };

  const handleSaveQuickDiaper = (e: React.FormEvent) => {
    e.preventDefault();
    updateDB((prev) => ({
      ...prev,
      diapers: [
        {
          ...makeMeta('dp'),
          time: new Date().toISOString(),
          type: quickDiaperType,
          color: quickDiaperType === 'wet' ? 'yellow' : 'brown',
          consistency: 'soft',
          status: 'normal',
        },
        ...prev.diapers,
      ],
      diaperStock: {
        ...prev.diaperStock,
        remaining: Math.max(0, prev.diaperStock.remaining - 1),
      },
    }));
    setQuickDiaperOpen(false);
    showToast(t.dashboard.diaperSavedStock);
  };

  const handleToggleSleepNow = () => {
    if (activeSleep) {
      updateDB((prev) => ({
        ...prev,
        sleeps: prev.sleeps.map((s) =>
          s.id === activeSleep.id ? { ...s, endAt: new Date().toISOString() } : s
        ),
      }));
      showToast(t.dashboard.wakeSavedToast);
    } else {
      updateDB((prev) => ({
        ...prev,
        sleeps: [
          {
            ...makeMeta('sl'),
            startAt: new Date().toISOString(),
          },
          ...prev.sleeps,
        ],
      }));
      showToast(t.dashboard.sleepStartedToast);
    }
  };

  const handleSaveQuickFever = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(feverTemp);
    if (Number.isNaN(val) || val < 34 || val > 43) return;
    updateDB((prev) => ({
      ...prev,
      fevers: [
        {
          ...makeMeta('fv'),
          dateTime: new Date().toISOString(),
          tempC: val,
          note: feverNote.trim() || undefined,
        },
        ...prev.fevers,
      ],
    }));
    setQuickFeverOpen(false);
    setFeverNote('');
    showToast(val >= 38.5 ? t.dashboard.feverHighToast : t.dashboard.feverSavedToast);
  };

  const recentActivity = useMemo(() => {
    const items: { id: string; text: string; time: string; role: 'mama' | 'baba'; name: string }[] = [];
    db.feeds.slice(0, 3).forEach((f) => {
      const feedLabel =
        f.type === 'breast'
          ? t.dashboard.breast
          : f.type === 'formula'
            ? `${f.amountMl || ''} ${t.common.ml}`
            : t.dashboard.mixed;
      items.push({
        id: f.id,
        text: fmt(t.dashboard.feedActivity, { type: feedLabel }),
        time: f.time,
        role: f.addedByRole,
        name: f.addedByName,
      });
    });
    db.diapers.slice(0, 3).forEach((d) => {
      const diaperLabel =
        d.type === 'wet'
          ? t.dashboard.wetBtn
          : d.type === 'poop'
            ? t.dashboard.poopBtn
            : t.dashboard.bothBtn;
      items.push({
        id: d.id,
        text: fmt(t.dashboard.diaperActivity, { type: diaperLabel }),
        time: d.time,
        role: d.addedByRole,
        name: d.addedByName,
      });
    });
    db.fevers.slice(0, 2).forEach((fv) => {
      items.push({
        id: fv.id,
        text: fmt(t.dashboard.tempActivity, { temp: fv.tempC.toFixed(1) }),
        time: fv.dateTime,
        role: fv.addedByRole,
        name: fv.addedByName,
      });
    });
    return items.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime()).slice(0, 5);
  }, [db.feeds, db.diapers, db.fevers, t]);

  return (
    <div className="space-y-5">
      {/* Hero Baby Profile Card */}
      <section className="bg-white rounded-3xl p-5 sm:p-6 shadow-xs border border-slate-100">
        <div className="flex items-center gap-4 sm:gap-5">
          <div className="relative shrink-0">
            {db.baby.photo ? (
              <img
                src={db.baby.photo}
                alt={db.baby.name}
                referrerPolicy="no-referrer"
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover ring-4 ring-[#7ED6E8]/45 bg-[#EBF8FB]"
              />
            ) : (
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#EBF8FB] text-[#0E7490] flex items-center justify-center ring-4 ring-[#7ED6E8]/45">
                <Baby className="w-10 h-10" />
              </div>
            )}
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              className="absolute -bottom-1 -end-1 w-9 h-9 rounded-full bg-[#0E7490] text-white flex items-center justify-center shadow-md hover:bg-[#0C637A] transition cursor-pointer"
              aria-label={t.dashboard.changeAvatarAria}
            >
              <Camera className="w-4 h-4" />
            </button>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarUpload}
            />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#0E7490]">
              {db.baby.gender === 'boy' ? t.dashboard.heroBoy : t.dashboard.heroGirl} · {formatDateLocalized(db.baby.birthDate, language)}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5 truncate">
              {db.baby.name}
            </h2>
            <p className="text-base font-semibold text-[#15803D] mt-1 tabular-nums">
              {age.label}
            </p>
          </div>
        </div>

        {/* 4 Quick Action Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-5 pt-5 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setQuickFeedOpen(true)}
            className="min-h-[52px] rounded-2xl bg-[#EBF8FB] text-[#0E7490] font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#7ED6E8]/35 active:scale-[0.98] transition cursor-pointer whitespace-nowrap"
          >
            <Baby className="w-4 h-4" />
            <span>{t.dashboard.addFeedBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => setQuickDiaperOpen(true)}
            className="min-h-[52px] rounded-2xl bg-[#EFFBEE] text-[#15803D] font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#A8E6A3]/45 active:scale-[0.98] transition cursor-pointer whitespace-nowrap"
          >
            <Droplets className="w-4 h-4" />
            <span>{t.dashboard.addDiaperBtn}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleSleepNow}
            className={`min-h-[52px] rounded-2xl font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer whitespace-nowrap ${
              activeSleep
                ? 'bg-amber-100 text-amber-900 hover:bg-amber-200/80'
                : 'bg-slate-100 text-slate-800 hover:bg-slate-200/80'
            }`}
          >
            {activeSleep ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{activeSleep ? t.dashboard.wakeNowBtn : t.dashboard.addSleepBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => setQuickFeverOpen(true)}
            className="min-h-[52px] rounded-2xl bg-rose-50 text-rose-700 font-bold text-sm flex items-center justify-center gap-2 hover:bg-rose-100 active:scale-[0.98] transition cursor-pointer whitespace-nowrap"
          >
            <Thermometer className="w-4 h-4" />
            <span>{t.dashboard.addFeverBtn}</span>
          </button>
        </div>
      </section>

      {/* Quick Stat Cards Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigate('health', 'growth')}
          className="text-start bg-white rounded-3xl p-4 shadow-xs border border-slate-100 hover:border-[#7ED6E8] transition cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">{t.dashboard.currentWeight}</span>
            <Scale className="w-4 h-4 text-[#0E7490]" />
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold text-slate-900 tabular-nums">
              {latestGrowth ? `${latestGrowth.weightKg} ${t.common.kg}` : '—'}
            </p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {latestGrowth ? fmt(t.dashboard.heightSuffix, { val: latestGrowth.heightCm }) : t.dashboard.addFirstMeasurement}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('health', 'vaccines')}
          className="text-start bg-white rounded-3xl p-4 shadow-xs border border-slate-100 hover:border-[#7ED6E8] transition cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">{t.dashboard.nextVaccine}</span>
            <ShieldCheck className="w-4 h-4 text-[#15803D]" />
          </div>
          <div className="mt-3">
            <p className="text-lg font-bold text-slate-900 leading-tight">
              {nextVaccine ? translateVaccine(nextVaccine.vaccine, t).stageLabel : t.dashboard.allDone}
            </p>
            <p
              className={`text-xs font-semibold mt-1 tabular-nums ${
                nextVaccine && nextVaccine.daysLeft < 0 ? 'text-rose-600' : 'text-[#15803D]'
              }`}
            >
              {nextVaccine ? formatDaysRemainingLocalized(nextVaccine.daysLeft, language) : t.dashboard.thankGod}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('health', 'doctor')}
          className="text-start bg-white rounded-3xl p-4 shadow-xs border border-slate-100 hover:border-[#7ED6E8] transition cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">{t.dashboard.nextMedicine}</span>
            <Pill className="w-4 h-4 text-[#0E7490]" />
          </div>
          <div className="mt-3">
            <p className="text-base font-bold text-slate-900 truncate">
              {nextMedicine ? nextMedicine.name : t.dashboard.noMedicine}
            </p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {nextMedicine?.nextDueAt
                ? fmt(t.dashboard.atTime, { time: formatTimeHM(nextMedicine.nextDueAt) })
                : nextMedicine
                  ? nextMedicine.dose
                  : t.dashboard.restingNow}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('daily')}
          className="text-start bg-white rounded-3xl p-4 shadow-xs border border-slate-100 hover:border-[#7ED6E8] transition cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">{t.dashboard.sleepToday}</span>
            <Moon className="w-4 h-4 text-[#0E7490]" />
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold text-slate-900 tabular-nums">
              {formatDurationLocalized(todaySleepMinutes, language)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {activeSleep ? t.dashboard.sleepingNow : t.dashboard.totalToday}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('diapers')}
          className="col-span-2 lg:col-span-1 text-start bg-white rounded-3xl p-4 shadow-xs border border-slate-100 hover:border-[#7ED6E8] transition cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">{t.dashboard.diapersToday}</span>
            <Droplets className="w-4 h-4 text-[#15803D]" />
          </div>
          <div className="mt-3">
            <div className="flex items-baseline justify-between">
              <p className="text-2xl font-bold text-slate-900 tabular-nums">
                {todayDiapers.length}/{db.diaperStock.dailyTarget}
              </p>
              <span className="text-xs text-slate-500 tabular-nums">
                {fmt(t.dashboard.stockLabel, { n: db.diaperStock.remaining })}
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 mt-2 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#A8E6A3] transition-all"
                style={{ width: `${diaperRatio}%` }}
              />
            </div>
          </div>
        </button>
      </section>

      {/* Recent Activity */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-bold text-slate-900">{t.dashboard.recentActivity}</h3>
          <button
            type="button"
            onClick={() => onNavigate('daily')}
            className="text-xs font-semibold text-[#0E7490] inline-flex items-center gap-0.5 cursor-pointer"
          >
            <span>{t.common.seeAll}</span>
            <ChevronLeft className={`w-4 h-4 ${language !== 'ar' ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {recentActivity.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">{t.dashboard.noActivity}</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentActivity.map((item) => (
              <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{item.text}</p>
                  <AuthorStamp role={item.role} name={item.name} at={item.time} />
                </div>
                <span className="text-xs font-medium text-slate-500 shrink-0 tabular-nums">
                  {formatTimeAgoLocalized(item.time, language)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Quick Feed Bottom Sheet */}
      <BottomSheet open={quickFeedOpen} onClose={() => setQuickFeedOpen(false)} title={t.dashboard.quickFeedTitle}>
        <form onSubmit={handleSaveQuickFeed} className="space-y-4">
          <div>
            <FieldLabel>{t.dashboard.feedTypeLabel}</FieldLabel>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'breast', label: t.dashboard.breast },
                  { id: 'formula', label: t.dashboard.formula },
                  { id: 'mixed', label: t.dashboard.mixed },
                ] as { id: FeedType; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFeedType(opt.id)}
                  className={`min-h-[46px] rounded-2xl text-sm font-bold border transition cursor-pointer ${
                    feedType === opt.id
                      ? 'bg-[#EBF8FB] border-[#0E7490] text-[#0E7490]'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {feedType !== 'breast' && (
            <div>
              <FieldLabel>{t.dashboard.amountMlLabel}</FieldLabel>
              <input
                type="number"
                inputMode="numeric"
                min={10}
                max={400}
                value={feedAmount}
                onChange={(e) => setFeedAmount(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
          )}

          <button
            type="submit"
            className="w-full min-h-[50px] rounded-2xl bg-[#0E7490] text-white font-bold text-base cursor-pointer"
          >
            {t.dashboard.saveFeedNow}
          </button>
        </form>
      </BottomSheet>

      {/* Quick Diaper Bottom Sheet */}
      <BottomSheet open={quickDiaperOpen} onClose={() => setQuickDiaperOpen(false)} title={t.dashboard.quickDiaperTitle}>
        <form onSubmit={handleSaveQuickDiaper} className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'wet', label: t.dashboard.wetBtn },
                { id: 'poop', label: t.dashboard.poopBtn },
                { id: 'both', label: t.dashboard.bothBtn },
              ] as { id: DiaperType; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setQuickDiaperType(opt.id)}
                className={`min-h-[56px] rounded-2xl text-sm font-bold border transition cursor-pointer ${
                  quickDiaperType === opt.id
                    ? 'bg-[#EFFBEE] border-[#15803D] text-[#15803D]'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-500">{t.dashboard.diaperDetailsHint}</p>
          <button
            type="submit"
            className="w-full min-h-[50px] rounded-2xl bg-[#15803D] text-white font-bold text-base cursor-pointer"
          >
            {t.dashboard.saveDiaper}
          </button>
        </form>
      </BottomSheet>

      {/* Quick Fever Bottom Sheet */}
      <BottomSheet open={quickFeverOpen} onClose={() => setQuickFeverOpen(false)} title={t.dashboard.quickFeverTitle}>
        <form onSubmit={handleSaveQuickFever} className="space-y-4">
          <div>
            <FieldLabel>{t.dashboard.tempLabel}</FieldLabel>
            <input
              type="number"
              step="0.1"
              min="34"
              max="43"
              inputMode="decimal"
              required
              value={feverTemp}
              onChange={(e) => setFeverTemp(e.target.value)}
              className={`${inputClass} tabular-nums text-lg font-bold`}
            />
          </div>
          <div>
            <FieldLabel>{t.common.noteOptional}</FieldLabel>
            <input
              type="text"
              value={feverNote}
              onChange={(e) => setFeverNote(e.target.value)}
              placeholder={t.dashboard.feverNotePlaceholder}
              className={inputClass}
            />
          </div>
          <button
            type="submit"
            className="w-full min-h-[50px] rounded-2xl bg-rose-600 text-white font-bold text-base cursor-pointer"
          >
            {t.dashboard.saveFever}
          </button>
        </form>
      </BottomSheet>
    </div>
  );
};
