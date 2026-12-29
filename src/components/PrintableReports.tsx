import React from 'react';
import { Printer, X } from 'lucide-react';
import {
  calculateAgeLocalized,
  fmt,
  formatDateLocalized,
  formatDurationLocalized,
  getLanguageDir,
  translateVaccine,
} from '../i18n';
import { useTifli } from '../store/tifliStore';
import {
  daysUntilDate,
  formatTimeHM,
  getVaccineExpectedDate,
  isSameDay,
  todayISO,
} from '../utils/dateUtils';

export type PrintReportKind = 'vaccines' | 'doctor' | null;

export const PrintableReportModal: React.FC<{
  kind: PrintReportKind;
  onClose: () => void;
}> = ({ kind, onClose }) => {
  const { db, language, t } = useTifli();
  if (!kind) return null;

  const dir = getLanguageDir(language);
  const age = calculateAgeLocalized(db.baby.birthDate, language);
  const today = todayISO();
  const sortedGrowth = [...db.growth].sort((a, b) => a.date.localeCompare(b.date));
  const sortedFevers = [...db.fevers].sort((a, b) => b.dateTime.localeCompare(a.dateTime)).slice(0, 12);
  const todayDiapers = db.diapers.filter((d) => isSameDay(d.time, today));
  const recentSleeps = db.sleeps
    .filter((s) => s.endAt)
    .sort((a, b) => b.startAt.localeCompare(a.startAt))
    .slice(0, 10);

  const avgSleepMin =
    recentSleeps.length > 0
      ? recentSleeps.reduce((sum, s) => {
          const end = new Date(s.endAt!).getTime();
          const start = new Date(s.startAt).getTime();
          return sum + Math.max(0, (end - start) / 60000);
        }, 0) / recentSleeps.length
      : 0;

  return (
    <div dir={dir} className="fixed inset-0 z-50 bg-slate-900/60 overflow-y-auto p-3 sm:p-6 print-only-sheet">
      <div className="max-w-3xl mx-auto bg-white rounded-3xl shadow-2xl overflow-hidden print-only-sheet">
        <div className="no-print sticky top-0 z-10 bg-white border-b border-slate-100 px-5 py-3 flex items-center justify-between gap-3">
          <p className="font-bold text-slate-900 text-sm sm:text-base">
            {kind === 'vaccines' ? t.print.vaccinesHeader : t.print.doctorHeader}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0E7490] text-white font-bold text-sm flex items-center gap-2 hover:bg-[#0C637A] transition cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>{t.print.savePdfBtn}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] min-w-[42px] rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center hover:bg-slate-200 transition cursor-pointer"
              aria-label={t.common.close}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6 text-slate-900">
          {/* Header */}
          <div className="flex items-center justify-between gap-4 border-b-2 border-[#7ED6E8] pb-5">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                {kind === 'vaccines' ? t.print.vaccinesDocTitle : t.print.doctorDocTitle}
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                {fmt(t.print.issuedOn, { date: formatDateLocalized(today, language) })}
              </p>
            </div>
            <div className="text-end text-sm space-y-0.5">
              <p className="font-bold text-lg text-[#0E7490]">{db.baby.name}</p>
              <p className="text-slate-600 tabular-nums">{fmt(t.print.ageLabel, { age: age.label })}</p>
              <p className="text-slate-600 tabular-nums">{fmt(t.print.birthLabel, { date: formatDateLocalized(db.baby.birthDate, language) })}</p>
            </div>
          </div>

          {kind === 'doctor' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm print-break-inside-avoid">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">{t.print.bloodType}</p>
                <p className="font-bold mt-0.5">{db.baby.bloodType || t.print.unspecified}</p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">{t.print.allergies}</p>
                <p className="font-bold mt-0.5">{db.baby.allergies || t.print.noAllergies}</p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">{t.print.doctor}</p>
                <p className="font-bold mt-0.5">{db.baby.doctorName || '—'}</p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">{t.print.phone}</p>
                <p className="font-bold mt-0.5 tabular-nums">{db.baby.doctorPhone || '—'}</p>
              </div>
            </div>
          )}

          {/* Vaccines Table */}
          <section className="print-break-inside-avoid">
            <h2 className="text-lg font-bold mb-3 text-slate-900">{t.print.vaccinesTableTitle}</h2>
            <table className="w-full text-sm border-collapse border border-slate-200">
              <thead>
                <tr className="bg-[#EBF8FB] text-slate-900">
                  <th className="border border-slate-200 p-2.5 text-start">{t.print.colStage}</th>
                  <th className="border border-slate-200 p-2.5 text-start">{t.print.colVaccine}</th>
                  <th className="border border-slate-200 p-2.5 text-start">{t.print.colExpected}</th>
                  <th className="border border-slate-200 p-2.5 text-start">{t.print.colStatus}</th>
                </tr>
              </thead>
              <tbody>
                {db.vaccines.map((v) => {
                  const expected = getVaccineExpectedDate(db.baby.birthDate, v);
                  const diff = daysUntilDate(expected);
                  const vt = translateVaccine(v, t);
                  const statusText = v.done
                    ? fmt(t.print.statusDone, { date: v.doneDate ? formatDateLocalized(v.doneDate, language) : '' })
                    : diff < 0
                      ? t.print.statusOverdue
                      : t.print.statusPending;
                  return (
                    <tr key={v.id} className="even:bg-slate-50/70">
                      <td className="border border-slate-200 p-2.5 font-semibold">{vt.stageLabel}</td>
                      <td className="border border-slate-200 p-2.5">
                        <div className="font-medium">{vt.name}</div>
                        <div className="text-xs text-slate-500">{vt.details}</div>
                      </td>
                      <td className="border border-slate-200 p-2.5 tabular-nums">{formatDateLocalized(expected, language)}</td>
                      <td className="border border-slate-200 p-2.5 font-semibold">{statusText}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          {kind === 'doctor' && (
            <>
              {/* Growth */}
              <section className="print-break-inside-avoid">
                <h2 className="text-lg font-bold mb-3">{t.print.growthTitle}</h2>
                {sortedGrowth.length === 0 ? (
                  <p className="text-sm text-slate-500">{t.print.noGrowth}</p>
                ) : (
                  <table className="w-full text-sm border-collapse border border-slate-200">
                    <thead>
                      <tr className="bg-[#EFFBEE]">
                        <th className="border border-slate-200 p-2 text-start">{t.print.colDate}</th>
                        <th className="border border-slate-200 p-2 text-start">{t.print.colWeight}</th>
                        <th className="border border-slate-200 p-2 text-start">{t.print.colHeight}</th>
                        <th className="border border-slate-200 p-2 text-start">{t.print.colHead}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedGrowth.map((g) => (
                        <tr key={g.id} className="tabular-nums">
                          <td className="border border-slate-200 p-2">{formatDateLocalized(g.date, language)}</td>
                          <td className="border border-slate-200 p-2 font-semibold">{g.weightKg}</td>
                          <td className="border border-slate-200 p-2">{g.heightCm}</td>
                          <td className="border border-slate-200 p-2">{g.headCm}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>

              {/* Fevers */}
              <section className="print-break-inside-avoid">
                <h2 className="text-lg font-bold mb-3">{t.print.feverTitle}</h2>
                {sortedFevers.length === 0 ? (
                  <p className="text-sm text-slate-500">{t.print.noFever}</p>
                ) : (
                  <table className="w-full text-sm border-collapse border border-slate-200">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-200 p-2 text-start">{t.print.colDateTime}</th>
                        <th className="border border-slate-200 p-2 text-start">{t.print.colTemp}</th>
                        <th className="border border-slate-200 p-2 text-start">{t.print.colNote}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedFevers.map((f) => (
                        <tr key={f.id}>
                          <td className="border border-slate-200 p-2 tabular-nums">
                            {formatDateLocalized(f.dateTime, language)} · {formatTimeHM(f.dateTime)}
                          </td>
                          <td className="border border-slate-200 p-2 font-bold tabular-nums">{f.tempC.toFixed(1)}°C</td>
                          <td className="border border-slate-200 p-2">{f.note || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>

              {/* Diapers & Sleep Summary */}
              <section className="grid sm:grid-cols-2 gap-4 print-break-inside-avoid">
                <div className="p-4 rounded-2xl border border-slate-200">
                  <h3 className="font-bold text-base mb-1.5">{t.print.diaperSummaryTitle}</h3>
                  <p className="text-sm text-slate-700 tabular-nums">
                    {fmt(t.print.diaperTotal, { count: todayDiapers.length, target: db.diaperStock.dailyTarget })}
                  </p>
                  <p className="text-sm text-slate-700 tabular-nums mt-1">
                    {fmt(t.print.diaperBreakdown, {
                      wet: todayDiapers.filter((d) => d.type === 'wet' || d.type === 'both').length,
                      poop: todayDiapers.filter((d) => d.type === 'poop' || d.type === 'both').length,
                    })}
                  </p>
                </div>
                <div className="p-4 rounded-2xl border border-slate-200">
                  <h3 className="font-bold text-base mb-1.5">{t.print.sleepSummaryTitle}</h3>
                  <p className="text-sm text-slate-700 tabular-nums">
                    {fmt(t.print.sleepCount, { count: recentSleeps.length })}
                  </p>
                  <p className="text-sm text-slate-700 tabular-nums mt-1">
                    {fmt(t.print.sleepAvg, { dur: formatDurationLocalized(avgSleepMin, language) })}
                  </p>
                </div>
              </section>
            </>
          )}

          <p className="text-xs text-slate-400 text-center pt-4 border-t border-slate-100">
            {t.print.footerNote}
          </p>
        </div>
      </div>
    </div>
  );
};
