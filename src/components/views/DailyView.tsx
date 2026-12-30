import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Baby, Bath, Gamepad2, Moon, Plus, Smile, Sun, Trash2 } from 'lucide-react';
import { fmt, formatDurationLocalized, formatTimeAgoLocalized } from '../../i18n';
import { useTifli } from '../../store/tifliStore';
import { DailyActivityType, FeedType } from '../../types/tifli';
import {
  dateOffsetISO,
  formatTimeHM,
  hoursSince,
  isSameDay,
  isoToLocalDateTimeInput,
  todayISO,
} from '../../utils/dateUtils';
import { AuthorStamp, BottomSheet, FieldLabel, inputClass } from '../common/UI';

function overlapMinutes(startIso: string, endIso: string | undefined, dayStr: string): number {
  const dayStart = new Date(`${dayStr}T00:00:00`).getTime();
  const dayEnd = dayStart + 24 * 3600 * 1000;
  const s = new Date(startIso).getTime();
  const e = endIso ? new Date(endIso).getTime() : Date.now();
  const os = Math.max(s, dayStart);
  const oe = Math.min(e, dayEnd);
  if (oe <= os) return 0;
  return (oe - os) / 60000;
}

export const DailyView: React.FC = () => {
  const { db, language, t, updateDB, makeMeta, showToast } = useTifli();
  const [tick, setTick] = useState(0);
  const [manualSleepOpen, setManualSleepOpen] = useState(false);
  const [slStart, setSlStart] = useState(isoToLocalDateTimeInput(new Date(Date.now() - 3600000).toISOString()));
  const [slEnd, setSlEnd] = useState(isoToLocalDateTimeInput(new Date().toISOString()));
  const [slNote, setSlNote] = useState('');

  const [feedOpen, setFeedOpen] = useState(false);
  const [feedType, setFeedType] = useState<FeedType>('formula');
  const [feedAmount, setFeedAmount] = useState('150');
  const [feedDuration, setFeedDuration] = useState('15');
  const [feedNote, setFeedNote] = useState('');

  const activeSleep = useMemo(() => db.sleeps.find((s) => !s.endAt) ?? null, [db.sleeps]);

  useEffect(() => {
    if (!activeSleep) return;
    const id = setInterval(() => setTick((tk) => tk + 1), 30000);
    return () => clearInterval(id);
  }, [activeSleep]);

  const today = todayISO();

  const weeklyChart = useMemo(() => {
    const days: { date: string; day: string; hours: number }[] = [];
    for (let i = -6; i <= 0; i++) {
      const ds = dateOffsetISO(i);
      const mins = db.sleeps.reduce((sum, s) => sum + overlapMinutes(s.startAt, s.endAt, ds), 0);
      const dObj = new Date(`${ds}T12:00:00`);
      days.push({
        date: ds,
        day: i === 0 ? t.common.today : t.common.weekdaysShort[dObj.getDay()],
        hours: Number((mins / 60).toFixed(1)),
      });
    }
    return days;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db.sleeps, tick, t]);

  const sleepComparisonNote = useMemo(() => {
    let thisWeekMin = 0;
    let prevWeekMin = 0;
    for (let i = -6; i <= 0; i++) {
      const ds = dateOffsetISO(i);
      thisWeekMin += db.sleeps.reduce((sum, s) => sum + overlapMinutes(s.startAt, s.endAt, ds), 0);
    }
    for (let i = -13; i <= -7; i++) {
      const ds = dateOffsetISO(i);
      prevWeekMin += db.sleeps.reduce((sum, s) => sum + overlapMinutes(s.startAt, s.endAt, ds), 0);
    }
    if (prevWeekMin < 60) {
      return t.daily.compareNeedMore;
    }
    const diffHours = Math.round(((thisWeekMin - prevWeekMin) / 60) * 10) / 10;
    if (diffHours < -1.5) {
      return fmt(t.daily.compareLess, { h: Math.abs(diffHours) });
    }
    if (diffHours > 1.5) {
      return fmt(t.daily.compareMore, { h: diffHours });
    }
    return t.daily.compareSame;
  }, [db.sleeps, t]);

  const todaySleepMin = useMemo(
    () => db.sleeps.reduce((sum, s) => sum + overlapMinutes(s.startAt, s.endAt, today), 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.sleeps, today, tick]
  );

  const todayFeeds = useMemo(
    () =>
      db.feeds
        .filter((f) => isSameDay(f.time, today))
        .sort((a, b) => b.time.localeCompare(a.time)),
    [db.feeds, today]
  );

  const latestFeed = useMemo(
    () => [...db.feeds].sort((a, b) => b.time.localeCompare(a.time))[0] ?? null,
    [db.feeds]
  );

  const hoursWithoutFeed = latestFeed ? hoursSince(latestFeed.time) : 0;

  const handleSleepNow = () => {
    if (activeSleep) return;
    updateDB((prev) => ({
      ...prev,
      sleeps: [{ ...makeMeta('sl'), startAt: new Date().toISOString() }, ...prev.sleeps],
    }));
    showToast(t.dashboard.sleepStartedToast);
  };

  const handleWakeNow = () => {
    if (!activeSleep) return;
    const mins = Math.round((Date.now() - new Date(activeSleep.startAt).getTime()) / 60000);
    updateDB((prev) => ({
      ...prev,
      sleeps: prev.sleeps.map((s) =>
        s.id === activeSleep.id ? { ...s, endAt: new Date().toISOString() } : s
      ),
    }));
    showToast(fmt(t.daily.wokeToast, { dur: formatDurationLocalized(mins, language) }));
  };

  const saveManualSleep = (e: React.FormEvent) => {
    e.preventDefault();
    const s = new Date(slStart);
    const en = new Date(slEnd);
    if (en <= s) {
      showToast(t.daily.sleepEndError);
      return;
    }
    updateDB((prev) => ({
      ...prev,
      sleeps: [
        {
          ...makeMeta('sl'),
          startAt: s.toISOString(),
          endAt: en.toISOString(),
          note: slNote.trim() || undefined,
        },
        ...prev.sleeps,
      ],
    }));
    setSlNote('');
    setManualSleepOpen(false);
    showToast(t.daily.sleepSaved);
  };

  const saveFeed = (e: React.FormEvent) => {
    e.preventDefault();
    updateDB((prev) => ({
      ...prev,
      feeds: [
        {
          ...makeMeta('fd'),
          time: new Date().toISOString(),
          type: feedType,
          amountMl: feedType !== 'breast' && feedAmount ? Number(feedAmount) : undefined,
          durationMin: feedType === 'breast' && feedDuration ? Number(feedDuration) : undefined,
          note: feedNote.trim() || undefined,
        },
        ...prev.feeds,
      ],
    }));
    setFeedNote('');
    setFeedOpen(false);
    showToast(t.dashboard.feedSaved);
  };

  const logActivity = (type: DailyActivityType) => {
    updateDB((prev) => ({
      ...prev,
      activities: [
        { ...makeMeta('act'), time: new Date().toISOString(), type },
        ...(prev.activities ?? []),
      ],
    }));
    showToast(t.daily.activitySaved);
  };

  const activities = db.activities ?? [];

  return (
    <div className="space-y-5">
      {/* Sleep Section */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{t.daily.sleepTitle}</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {t.daily.totalToday}: <strong className="text-[#0E7490]">{formatDurationLocalized(todaySleepMin, language)}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setManualSleepOpen(true)}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.daily.manual}</span>
          </button>
        </div>

        {/* Big Sleep / Wake buttons */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleSleepNow}
            disabled={!!activeSleep}
            className={`min-h-[64px] rounded-2xl p-3 font-bold text-base flex items-center justify-center gap-2 transition cursor-pointer ${
              activeSleep
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : 'bg-[#0E7490] text-white hover:bg-[#0C637A] active:scale-[0.98]'
            }`}
          >
            <Moon className="w-5 h-5" />
            <span>{t.daily.sleepNow}</span>
          </button>
          <button
            type="button"
            onClick={handleWakeNow}
            disabled={!activeSleep}
            className={`min-h-[64px] rounded-2xl p-3 font-bold text-base flex items-center justify-center gap-2 transition cursor-pointer ${
              activeSleep
                ? 'bg-[#A8E6A3] text-slate-900 hover:bg-[#93dc8d] active:scale-[0.98]'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
            }`}
          >
            <Sun className="w-5 h-5" />
            <span>{t.daily.wakeNow}</span>
          </button>
        </div>

        {activeSleep && (
          <div className="rounded-2xl bg-[#EBF8FB] p-3.5 text-sm font-semibold text-[#0E7490] flex items-center justify-between">
            <span>{fmt(t.daily.sleepingSince, { time: formatTimeHM(activeSleep.startAt) })}</span>
            <span className="tabular-nums font-bold">
              {formatDurationLocalized((Date.now() - new Date(activeSleep.startAt).getTime()) / 60000, language)}
            </span>
          </div>
        )}

        {/* Smart Comparison Note */}
        <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5 text-sm text-slate-700 font-medium">
          {sleepComparisonNote}
        </div>

        {/* Weekly Sleep Bar Chart */}
        <div>
          <h3 className="text-sm font-bold text-slate-700 mb-2">{t.daily.weeklyChartTitle}</h3>
          <div className="h-52 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyChart} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip
                  formatter={(v) => [`${v} ${t.daily.hourUnit}`, t.daily.sleepTooltip]}
                  contentStyle={{ borderRadius: 14, border: '1px solid #E2E8F0' }}
                />
                <Bar dataKey="hours" fill="#7ED6E8" radius={[10, 10, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent sleeps list */}
        <div className="divide-y divide-slate-100 pt-2">
          {[...db.sleeps]
            .sort((a, b) => b.startAt.localeCompare(a.startAt))
            .slice(0, 6)
            .map((s) => {
              const durMin = s.endAt
                ? (new Date(s.endAt).getTime() - new Date(s.startAt).getTime()) / 60000
                : (Date.now() - new Date(s.startAt).getTime()) / 60000;
              return (
                <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900 tabular-nums">
                      {formatTimeHM(s.startAt)} → {s.endAt ? formatTimeHM(s.endAt) : t.daily.stillSleeping} ·{' '}
                      <span className="text-[#0E7490]">{formatDurationLocalized(durMin, language)}</span>
                    </p>
                    {s.note && <p className="text-xs text-slate-600 mt-0.5">{s.note}</p>}
                    <AuthorStamp role={s.addedByRole} name={s.addedByName} at={s.addedAt} />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateDB((prev) => ({
                        ...prev,
                        sleeps: prev.sleeps.filter((x) => x.id !== s.id),
                      }))
                    }
                    className="min-h-[44px] min-w-[44px] rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                    aria-label={t.common.delete}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
        </div>
      </section>

      {/* Feeding Section */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{t.daily.feedingTitle}</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {t.daily.todayCount}: <strong className="text-[#15803D]">{todayFeeds.length} {t.daily.feedsUnit}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setFeedOpen(true)}
            className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#0E7490] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Baby className="w-4 h-4" />
            <span>{t.dashboard.addFeedBtn}</span>
          </button>
        </div>

        {latestFeed && hoursWithoutFeed >= 3 && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 flex items-center gap-3 text-amber-900">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <p className="text-sm font-bold">
              {fmt(t.daily.feedOverdueBanner, {
                h: Math.floor(hoursWithoutFeed),
                time: formatTimeHM(latestFeed.time),
              })}
            </p>
          </div>
        )}

        {db.feeds.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-4">{t.daily.noFeeds}</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {[...db.feeds]
              .sort((a, b) => b.time.localeCompare(a.time))
              .slice(0, 10)
              .map((f) => (
                <div key={f.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {f.type === 'breast'
                        ? `${t.daily.breastFeed}${f.durationMin ? ` · ${f.durationMin} ${t.common.min}` : ''}`
                        : f.type === 'formula'
                          ? `${t.daily.formulaFeed}${f.amountMl ? ` · ${f.amountMl} ${t.common.ml}` : ''}`
                          : `${t.daily.mixedFeed}${f.amountMl ? ` · ${f.amountMl} ${t.common.ml}` : ''}`}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {formatTimeHM(f.time)} · {formatTimeAgoLocalized(f.time, language)}
                    </p>
                    {f.note && <p className="text-xs text-slate-600 mt-0.5">{f.note}</p>}
                    <AuthorStamp role={f.addedByRole} name={f.addedByName} at={f.addedAt} />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateDB((prev) => ({
                        ...prev,
                        feeds: prev.feeds.filter((x) => x.id !== f.id),
                      }))
                    }
                    className="min-h-[44px] min-w-[44px] rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                    aria-label={t.common.delete}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
          </div>
        )}
      </section>

      {/* Daily Activities: Bath / Play / Laugh */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-4">
        <h2 className="text-xl font-bold text-slate-900">{t.daily.activitiesTitle}</h2>
        <div className="grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => logActivity('bath')}
            className="min-h-[60px] rounded-2xl bg-[#EBF8FB] border border-[#7ED6E8] text-[#0E7490] font-bold text-sm flex flex-col items-center justify-center gap-1 hover:bg-[#7ED6E8]/35 transition cursor-pointer"
          >
            <Bath className="w-5 h-5" />
            <span>{t.daily.bath}</span>
          </button>
          <button
            type="button"
            onClick={() => logActivity('play')}
            className="min-h-[60px] rounded-2xl bg-[#EFFBEE] border border-[#A8E6A3] text-[#15803D] font-bold text-sm flex flex-col items-center justify-center gap-1 hover:bg-[#A8E6A3]/40 transition cursor-pointer"
          >
            <Gamepad2 className="w-5 h-5" />
            <span>{t.daily.play}</span>
          </button>
          <button
            type="button"
            onClick={() => logActivity('laugh')}
            className="min-h-[60px] rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 font-bold text-sm flex flex-col items-center justify-center gap-1 hover:bg-amber-100 transition cursor-pointer"
          >
            <Smile className="w-5 h-5" />
            <span>{t.daily.laugh}</span>
          </button>
        </div>

        {activities.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-2">{t.daily.noActivities}</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {[...activities]
              .sort((a, b) => b.time.localeCompare(a.time))
              .slice(0, 8)
              .map((act) => (
                <div key={act.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {act.type === 'bath' ? t.daily.bath : act.type === 'play' ? t.daily.play : t.daily.laugh}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {formatTimeHM(act.time)} · {formatTimeAgoLocalized(act.time, language)}
                    </p>
                    {act.note && <p className="text-xs text-slate-600 mt-0.5">{act.note}</p>}
                    <AuthorStamp role={act.addedByRole} name={act.addedByName} at={act.addedAt} />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateDB((prev) => ({
                        ...prev,
                        activities: (prev.activities ?? []).filter((x) => x.id !== act.id),
                      }))
                    }
                    className="min-h-[42px] min-w-[42px] rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                    aria-label={t.common.delete}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
          </div>
        )}
      </section>

      <BottomSheet open={manualSleepOpen} onClose={() => setManualSleepOpen(false)} title={t.daily.manualSleepTitle}>
        <form onSubmit={saveManualSleep} className="space-y-4">
          <div>
            <FieldLabel>{t.daily.sleepStartLabel}</FieldLabel>
            <input type="datetime-local" required value={slStart} onChange={(e) => setSlStart(e.target.value)} className={inputClass} />
          </div>
          <div>
            <FieldLabel>{t.daily.sleepEndLabel}</FieldLabel>
            <input type="datetime-local" required value={slEnd} onChange={(e) => setSlEnd(e.target.value)} className={inputClass} />
          </div>
          <div>
            <FieldLabel>{t.common.note}</FieldLabel>
            <input type="text" value={slNote} onChange={(e) => setSlNote(e.target.value)} className={inputClass} />
          </div>
          <button type="submit" className="w-full min-h-[50px] rounded-2xl bg-[#0E7490] text-white font-bold cursor-pointer">
            {t.daily.saveSleep}
          </button>
        </form>
      </BottomSheet>

      <BottomSheet open={feedOpen} onClose={() => setFeedOpen(false)} title={t.dashboard.quickFeedTitle}>
        <form onSubmit={saveFeed} className="space-y-4">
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
                className={`min-h-[48px] rounded-2xl text-sm font-bold border cursor-pointer ${
                  feedType === opt.id
                    ? 'bg-[#EBF8FB] border-[#0E7490] text-[#0E7490]'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {feedType === 'breast' ? (
            <div>
              <FieldLabel>{t.daily.durationMinLabel}</FieldLabel>
              <input type="number" inputMode="numeric" value={feedDuration} onChange={(e) => setFeedDuration(e.target.value)} className={`${inputClass} tabular-nums`} />
            </div>
          ) : (
            <div>
              <FieldLabel>{t.daily.amountMlLabel}</FieldLabel>
              <input type="number" inputMode="numeric" value={feedAmount} onChange={(e) => setFeedAmount(e.target.value)} className={`${inputClass} tabular-nums`} />
            </div>
          )}

          <div>
            <FieldLabel>{t.common.note}</FieldLabel>
            <input type="text" value={feedNote} onChange={(e) => setFeedNote(e.target.value)} className={inputClass} placeholder={t.daily.feedNotePlaceholder} />
          </div>

          <button type="submit" className="w-full min-h-[50px] rounded-2xl bg-[#0E7490] text-white font-bold cursor-pointer">
            {t.daily.saveFeedNow}
          </button>
        </form>
      </BottomSheet>
    </div>
  );
};
