import React, { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Calendar,
  CheckCircle2,
  FileText,
  Phone,
  Pill,
  Plus,
  ShieldCheck,
  Stethoscope,
  Thermometer,
  Trash2,
} from 'lucide-react';
import {
  compareWithMoroccoAverage,
  interpolateRef,
} from '../../data/moroccoStandards';
import {
  calculateAgeLocalized,
  fmt,
  formatDateLocalized,
  formatDaysRemainingLocalized,
  getLanguageDir,
  translateVaccine,
} from '../../i18n';
import { useTifli } from '../../store/tifliStore';
import {
  daysUntilDate,
  formatTimeHM,
  getVaccineExpectedDate,
  isoToLocalDateTimeInput,
  todayISO,
} from '../../utils/dateUtils';
import { AuthorStamp, BottomSheet, EmptyState, FieldLabel, inputClass, PhotoUploader } from '../common/UI';
import { PrintReportKind } from '../PrintableReports';

export type HealthSubTab = 'growth' | 'vaccines' | 'doctor' | 'fever' | 'medical';

export const HealthView: React.FC<{
  initialSubTab?: HealthSubTab;
  onOpenPrint: (kind: PrintReportKind) => void;
}> = ({ initialSubTab, onOpenPrint }) => {
  const { db, language, t, updateDB, makeMeta, showToast } = useTifli();
  const [subTab, setSubTab] = useState<HealthSubTab>(initialSubTab || 'growth');

  useEffect(() => {
    if (initialSubTab) setSubTab(initialSubTab);
  }, [initialSubTab]);

  // Growth state
  const [growthOpen, setGrowthOpen] = useState(false);
  const [gMetric, setGMetric] = useState<'weight' | 'height' | 'head'>('weight');
  const [gDate, setGDate] = useState(todayISO());
  const [gWeight, setGWeight] = useState('');
  const [gHeight, setGHeight] = useState('');
  const [gHead, setGHead] = useState('');
  const [gNote, setGNote] = useState('');

  // Doctor & medicine state
  const [appOpen, setAppOpen] = useState(false);
  const [appDate, setAppDate] = useState(todayISO());
  const [appTime, setAppTime] = useState('10:00');
  const [appDoctor, setAppDoctor] = useState(db.baby.doctorName || '');
  const [appReason, setAppReason] = useState('');
  const [appNote, setAppNote] = useState('');
  const [appPhoto, setAppPhoto] = useState('');
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);

  const [medOpen, setMedOpen] = useState(false);
  const [medName, setMedName] = useState('');
  const [medDose, setMedDose] = useState('');
  const [medInterval, setMedInterval] = useState('8');
  const [medNote, setMedNote] = useState('');

  // Fever state
  const [feverOpen, setFeverOpen] = useState(false);
  const [fTemp, setFTemp] = useState('37.5');
  const [fDateTime, setFDateTime] = useState(isoToLocalDateTimeInput(new Date().toISOString()));
  const [fNote, setFNote] = useState('');

  // Medical profile form
  const [bloodType, setBloodType] = useState(db.baby.bloodType);
  const [allergies, setAllergies] = useState(db.baby.allergies);
  const [doctorName, setDoctorName] = useState(db.baby.doctorName);
  const [doctorPhone, setDoctorPhone] = useState(db.baby.doctorPhone);

  useEffect(() => {
    setBloodType(db.baby.bloodType);
    setAllergies(db.baby.allergies);
    setDoctorName(db.baby.doctorName);
    setDoctorPhone(db.baby.doctorPhone);
  }, [db.baby.bloodType, db.baby.allergies, db.baby.doctorName, db.baby.doctorPhone]);

  const sortedGrowth = useMemo(
    () => [...db.growth].sort((a, b) => a.date.localeCompare(b.date)),
    [db.growth]
  );

  const growthChartData = useMemo(
    () =>
      sortedGrowth.map((g) => {
        const ageAtDate = calculateAgeLocalized(db.baby.birthDate, language, g.date);
        const ref = interpolateRef(ageAtDate.totalMonths, db.baby.gender);
        return {
          dateLabel: `${ageAtDate.months + ageAtDate.years * 12} ${t.common.monthShort}`,
          fullDate: formatDateLocalized(g.date, language),
          baby: gMetric === 'weight' ? g.weightKg : gMetric === 'height' ? g.heightCm : g.headCm,
          morocco: gMetric === 'weight' ? ref.weight : gMetric === 'height' ? ref.height : ref.head,
        };
      }),
    [sortedGrowth, db.baby.birthDate, db.baby.gender, gMetric, language, t]
  );

  const latestComparison = useMemo(() => {
    const latest = sortedGrowth[sortedGrowth.length - 1];
    if (!latest) return null;
    const ageAt = calculateAgeLocalized(db.baby.birthDate, language, latest.date);
    const ref = interpolateRef(ageAt.totalMonths, db.baby.gender);
    return {
      latest,
      weight: compareWithMoroccoAverage(latest.weightKg, ref.weight),
      height: compareWithMoroccoAverage(latest.heightCm, ref.height),
      head: compareWithMoroccoAverage(latest.headCm, ref.head),
      ref,
    };
  }, [sortedGrowth, db.baby.birthDate, db.baby.gender, language]);

  const feverChartData = useMemo(
    () =>
      [...db.fevers]
        .sort((a, b) => a.dateTime.localeCompare(b.dateTime))
        .slice(-14)
        .map((f) => ({
          label: `${new Date(f.dateTime).getDate()}/${new Date(f.dateTime).getMonth() + 1} ${formatTimeHM(f.dateTime)}`,
          temp: f.tempC,
        })),
    [db.fevers]
  );

  const saveGrowth = (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseFloat(gWeight);
    const h = parseFloat(gHeight);
    const hd = parseFloat(gHead);
    if (Number.isNaN(w) || Number.isNaN(h) || Number.isNaN(hd)) return;
    updateDB((prev) => ({
      ...prev,
      growth: [
        ...prev.growth,
        {
          ...makeMeta('gr'),
          date: gDate,
          weightKg: w,
          heightCm: h,
          headCm: hd,
          note: gNote.trim() || undefined,
        },
      ],
    }));
    setGWeight('');
    setGHeight('');
    setGHead('');
    setGNote('');
    setGrowthOpen(false);
    showToast(t.health.growthSaved);
  };

  const toggleVaccine = (id: string) => {
    updateDB((prev) => ({
      ...prev,
      vaccines: prev.vaccines.map((v) => {
        if (v.id !== id) return v;
        const nextDone = !v.done;
        return {
          ...v,
          done: nextDone,
          doneDate: nextDone ? todayISO() : undefined,
          updatedByRole: prev.activeParent.role,
          updatedByName: prev.activeParent.name,
          updatedAt: new Date().toISOString(),
        };
      }),
    }));
    showToast(t.health.vacUpdated);
  };

  const saveAppointment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!appDoctor.trim()) return;
    updateDB((prev) => ({
      ...prev,
      appointments: [
        {
          ...makeMeta('app'),
          date: appDate,
          time: appTime,
          doctorName: appDoctor.trim(),
          reason: appReason.trim() || t.health.defaultReason,
          prescriptionPhoto: appPhoto || undefined,
          note: appNote.trim() || undefined,
        },
        ...prev.appointments,
      ],
    }));
    setAppReason('');
    setAppNote('');
    setAppPhoto('');
    setAppOpen(false);
    showToast(t.health.appSavedToast);
  };

  const saveMedicine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim() || !medDose.trim()) return;
    const hours = Math.max(1, parseInt(medInterval, 10) || 8);
    updateDB((prev) => ({
      ...prev,
      medicines: [
        {
          ...makeMeta('med'),
          name: medName.trim(),
          dose: medDose.trim(),
          intervalHours: hours,
          active: true,
          nextDueAt: new Date().toISOString(),
          history: [],
          note: medNote.trim() || undefined,
        },
        ...prev.medicines,
      ],
    }));
    setMedName('');
    setMedDose('');
    setMedNote('');
    setMedOpen(false);
    showToast(t.health.medAddedToast);
  };

  const giveMedicineNow = (medId: string) => {
    const now = new Date();
    updateDB((prev) => ({
      ...prev,
      medicines: prev.medicines.map((m) => {
        if (m.id !== medId) return m;
        const nextDue = new Date(now.getTime() + m.intervalHours * 3600 * 1000).toISOString();
        return {
          ...m,
          active: true,
          lastGivenAt: now.toISOString(),
          nextDueAt: nextDue,
          history: [
            {
              time: now.toISOString(),
              givenByRole: prev.activeParent.role,
              givenByName: prev.activeParent.name,
            },
            ...m.history,
          ],
        };
      }),
    }));
    showToast(t.health.medGivenToast);
  };

  const undoLastMedicineDose = (medId: string) => {
    updateDB((prev) => ({
      ...prev,
      medicines: prev.medicines.map((m) => {
        if (m.id !== medId || m.history.length === 0) return m;
        const nextHistory = m.history.slice(1);
        const prevEntry = nextHistory[0];
        const nextDueAt = prevEntry
          ? new Date(new Date(prevEntry.time).getTime() + m.intervalHours * 3600 * 1000).toISOString()
          : new Date().toISOString();
        return {
          ...m,
          history: nextHistory,
          lastGivenAt: prevEntry?.time,
          nextDueAt,
        };
      }),
    }));
    showToast(t.health.medUndoToast);
  };

  const saveFever = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(fTemp);
    if (Number.isNaN(val)) return;
    const iso = fDateTime ? new Date(fDateTime).toISOString() : new Date().toISOString();
    updateDB((prev) => ({
      ...prev,
      fevers: [
        {
          ...makeMeta('fv'),
          dateTime: iso,
          tempC: val,
          note: fNote.trim() || undefined,
        },
        ...prev.fevers,
      ],
    }));
    setFNote('');
    setFeverOpen(false);
    showToast(val >= 38.5 ? t.dashboard.feverHighToast : t.dashboard.feverSavedToast);
  };

  const saveMedicalProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateDB((prev) => ({
      ...prev,
      baby: {
        ...prev.baby,
        bloodType: bloodType.trim(),
        allergies: allergies.trim(),
        doctorName: doctorName.trim(),
        doctorPhone: doctorPhone.trim(),
        emergencyPhone: '15',
      },
    }));
    showToast(t.health.medicalSaved);
  };

  const tabs: { id: HealthSubTab; label: string }[] = [
    { id: 'growth', label: t.health.subGrowth },
    { id: 'vaccines', label: t.health.subVaccines },
    { id: 'doctor', label: t.health.subDoctor },
    { id: 'fever', label: t.health.subFever },
    { id: 'medical', label: t.health.subMedical },
  ];

  const toneClass = (tone: 'average' | 'below' | 'above') =>
    tone === 'average'
      ? 'text-[#15803D] bg-[#EFFBEE]'
      : tone === 'below'
        ? 'text-amber-800 bg-amber-50'
        : 'text-[#0E7490] bg-[#EBF8FB]';

  const toneLabel = (tone: 'average' | 'below' | 'above') =>
    tone === 'average'
      ? t.health.avgLabel
      : tone === 'below'
        ? t.health.belowAvg
        : t.health.aboveAvg;

  return (
    <div className="space-y-5">
      {/* Sub Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-white p-1.5 rounded-2xl border border-slate-100 shadow-xs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
              subTab === tab.id
                ? 'bg-[#0E7490] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* GROWTH */}
      {subTab === 'growth' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-slate-900">{t.health.growthTitle}</h2>
            <button
              type="button"
              onClick={() => setGrowthOpen(true)}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#0E7490] text-white font-bold text-sm inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t.health.addMeasurement}</span>
            </button>
          </div>

          {latestComparison && (
            <div className="grid sm:grid-cols-3 gap-3">
              {(
                [
                  {
                    title: t.health.weight,
                    val: `${latestComparison.latest.weightKg} ${t.common.kg}`,
                    refVal: `${latestComparison.ref.weight} ${t.common.kg}`,
                    comp: latestComparison.weight,
                  },
                  {
                    title: t.health.height,
                    val: `${latestComparison.latest.heightCm} ${t.common.cm}`,
                    refVal: `${latestComparison.ref.height} ${t.common.cm}`,
                    comp: latestComparison.height,
                  },
                  {
                    title: t.health.head,
                    val: `${latestComparison.latest.headCm} ${t.common.cm}`,
                    refVal: `${latestComparison.ref.head} ${t.common.cm}`,
                    comp: latestComparison.head,
                  },
                ] as const
              ).map((card) => (
                <div key={card.title} className="bg-white rounded-3xl p-4 border border-slate-100 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-500">{card.title}</span>
                    <span className={`text-xs font-bold px-2.5 py-0.5 rounded-lg ${toneClass(card.comp.tone)}`}>
                      {toneLabel(card.comp.tone)}
                    </span>
                  </div>
                  <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">{card.val}</p>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">{fmt(t.health.moroccoAvg, { val: card.refVal })}</p>
                </div>
              ))}
            </div>
          )}

          {/* Growth Line Chart */}
          <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h3 className="text-base font-bold text-slate-900">{t.health.growthChartTitle}</h3>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                {(
                  [
                    { id: 'weight', label: t.health.weight },
                    { id: 'height', label: t.health.height },
                    { id: 'head', label: t.health.head },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setGMetric(m.id)}
                    className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition ${
                      gMetric === m.id ? 'bg-white text-[#0E7490] shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {growthChartData.length === 0 ? (
              <EmptyState
                title={t.health.noGrowthTitle}
                description={t.health.noGrowthDesc}
                actionLabel={t.health.addMeasurement}
                onAction={() => setGrowthOpen(true)}
              />
            ) : (
              <div className="h-64 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={growthChartData} margin={{ top: 10, right: 12, left: -12, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="dateLabel" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#475569' }} domain={['auto', 'auto']} />
                    <Tooltip
                      contentStyle={{ borderRadius: 16, border: '1px solid #E2E8F0', direction: getLanguageDir(language) }}
                      labelFormatter={(_label, payload) =>
                        (payload?.[0]?.payload as { fullDate?: string } | undefined)?.fullDate || ''
                      }
                      formatter={(value, name) => [
                        `${value} ${gMetric === 'weight' ? t.common.kg : t.common.cm}`,
                        name === 'baby' ? db.baby.name : t.health.avgLabel,
                      ]}
                    />
                    <Legend
                      formatter={(val) => (val === 'baby' ? db.baby.name : t.health.avgLabel)}
                    />
                    <Line
                      type="monotone"
                      dataKey="baby"
                      stroke="#0E7490"
                      strokeWidth={3}
                      dot={{ r: 5, fill: '#0E7490' }}
                      activeDot={{ r: 7 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="morocco"
                      stroke="#15803D"
                      strokeWidth={2}
                      strokeDasharray="6 4"
                      dot={{ r: 3, fill: '#A8E6A3', stroke: '#15803D' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Growth History List */}
          {sortedGrowth.length > 0 && (
            <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-xs">
              <h3 className="text-base font-bold text-slate-900 mb-3">{t.health.growthHistory}</h3>
              <div className="divide-y divide-slate-100">
                {[...sortedGrowth].reverse().map((g) => (
                  <div key={g.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900 tabular-nums">
                        {g.weightKg} {t.common.kg} · {g.heightCm} {t.common.cm} · {t.health.head} {g.headCm} {t.common.cm}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-0.5">
                        <span className="text-xs text-slate-500 tabular-nums">{formatDateLocalized(g.date, language)}</span>
                        <span className="text-slate-300">·</span>
                        <AuthorStamp role={g.addedByRole} name={g.addedByName} at={g.addedAt} />
                      </div>
                      {g.note && <p className="text-xs text-slate-600 mt-1">{g.note}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateDB((prev) => ({
                          ...prev,
                          growth: prev.growth.filter((x) => x.id !== g.id),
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
            </div>
          )}
        </div>
      )}

      {/* VACCINES */}
      {subTab === 'vaccines' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900">{t.health.vaccinesTitle}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {fmt(t.health.vaccinesSub, { date: formatDateLocalized(db.baby.birthDate, language) })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenPrint('vaccines')}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#0E7490] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              <span>{t.health.vaccinePdfBtn}</span>
            </button>
          </div>

          <div className="space-y-3">
            {db.vaccines.map((v) => {
              const expected = getVaccineExpectedDate(db.baby.birthDate, v);
              const diff = daysUntilDate(expected);
              const isOverdue = !v.done && diff < 0;
              const isSoon = !v.done && diff >= 0 && diff <= 3;
              const vt = translateVaccine(v, t);

              return (
                <div
                  key={v.id}
                  className={`bg-white rounded-3xl p-4 sm:p-5 border shadow-xs transition ${
                    v.done
                      ? 'border-[#A8E6A3]'
                      : isOverdue
                        ? 'border-rose-300 bg-rose-50/40'
                        : isSoon
                          ? 'border-amber-300 bg-amber-50/40'
                          : 'border-slate-100'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                        <span className="text-[#0E7490]">{vt.stageLabel}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span
                          className={
                            v.done
                              ? 'text-[#15803D]'
                              : isOverdue
                                ? 'text-rose-600'
                                : isSoon
                                  ? 'text-amber-700'
                                  : 'text-slate-500'
                          }
                        >
                          {v.done ? t.health.vacDone : isOverdue ? t.health.vacOverdue : isSoon ? t.health.vacSoon : t.health.vacPending}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-1">{vt.name}</h3>
                      <p className="text-xs text-slate-600 mt-0.5">{vt.details}</p>
                      <p className="text-xs text-slate-500 mt-2 tabular-nums">
                        {fmt(t.health.expectedDate, { date: formatDateLocalized(expected, language) })} ·{' '}
                        {v.done && v.doneDate
                          ? fmt(t.health.doneOnDate, { date: formatDateLocalized(v.doneDate, language) })
                          : formatDaysRemainingLocalized(diff, language)}
                      </p>
                      {v.done && v.updatedByRole && (
                        <div className="mt-1">
                          <AuthorStamp role={v.updatedByRole} name={v.updatedByName} at={v.updatedAt} />
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleVaccine(v.id)}
                      className={`min-h-[46px] px-4 py-2 rounded-2xl text-sm font-bold shrink-0 flex items-center gap-1.5 transition cursor-pointer ${
                        v.done
                          ? 'bg-[#EFFBEE] text-[#15803D] hover:bg-[#A8E6A3]/40'
                          : 'bg-[#0E7490] text-white hover:bg-[#0C637A]'
                      }`}
                    >
                      {v.done ? <CheckCircle2 className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                      <span>{v.done ? t.health.vacDone : t.health.markDone}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* DOCTOR & MEDICINE */}
      {subTab === 'doctor' && (
        <div className="space-y-6">
          {/* Medicines */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-slate-900">{t.health.medicineTitle}</h2>
              <button
                type="button"
                onClick={() => setMedOpen(true)}
                className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#0E7490] text-white font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t.health.addMedicine}</span>
              </button>
            </div>

            {db.medicines.length === 0 ? (
              <EmptyState title={t.health.noMedTitle} description={t.health.noMedDesc} />
            ) : (
              <div className="space-y-3">
                {db.medicines.map((m) => {
                  const isDue =
                    m.active && m.nextDueAt && new Date(m.nextDueAt).getTime() <= Date.now();
                  const recentlyGiven =
                    m.lastGivenAt && Date.now() - new Date(m.lastGivenAt).getTime() < 2 * 3600 * 1000;

                  return (
                    <div
                      key={m.id}
                      className={`bg-white rounded-3xl p-4 sm:p-5 border shadow-xs ${
                        recentlyGiven
                          ? 'border-[#A8E6A3] bg-[#EFFBEE]/40'
                          : isDue
                            ? 'border-amber-300 bg-amber-50/40'
                            : 'border-slate-100'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <Pill className="w-4 h-4 text-[#0E7490] shrink-0" />
                            <h3 className="font-bold text-base text-slate-900 truncate">{m.name}</h3>
                          </div>
                          <p className="text-sm text-slate-600 mt-1">
                            {m.dose} · {fmt(t.health.everyHours, { h: m.intervalHours })}
                          </p>
                          {m.nextDueAt && m.active && (
                            <p
                              className={`text-xs font-semibold mt-1 tabular-nums ${
                                isDue ? 'text-amber-800' : 'text-[#0E7490]'
                              }`}
                            >
                              {isDue
                                ? t.health.medDueNow
                                : fmt(t.health.nextDose, { time: formatTimeHM(m.nextDueAt) })}
                            </p>
                          )}
                          {m.lastGivenAt && (
                            <p className="text-xs text-slate-500 mt-1 tabular-nums">
                              {fmt(t.health.lastGiven, { time: formatTimeHM(m.lastGivenAt) })}
                              {m.history[0] && (
                                <span className="ms-1.5">
                                  · {m.history[0].givenByRole === 'mama' ? t.common.givenByMama : t.common.givenByBaba}
                                </span>
                              )}
                            </p>
                          )}
                          {m.note && <p className="text-xs text-slate-500 mt-1">{m.note}</p>}
                          <div className="mt-1.5">
                            <AuthorStamp role={m.addedByRole} name={m.addedByName} at={m.addedAt} />
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => giveMedicineNow(m.id)}
                            className={`min-h-[46px] px-4 py-2 rounded-2xl text-sm font-bold transition cursor-pointer whitespace-nowrap ${
                              recentlyGiven
                                ? 'bg-[#15803D] text-white'
                                : 'bg-[#A8E6A3] text-slate-900 hover:bg-[#93dc8d]'
                            }`}
                          >
                            {recentlyGiven ? t.health.givenNowBtn : t.health.givenBtn}
                          </button>
                          <div className="flex items-center gap-2">
                            {recentlyGiven && (
                              <button
                                type="button"
                                onClick={() => undoLastMedicineDose(m.id)}
                                className="text-xs text-amber-700 hover:underline cursor-pointer px-1.5 py-1"
                              >
                                {t.health.undo}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                updateDB((prev) => ({
                                  ...prev,
                                  medicines: prev.medicines.filter((x) => x.id !== m.id),
                                }))
                              }
                              className="text-xs text-slate-400 hover:text-rose-600 cursor-pointer px-1.5 py-1"
                            >
                              {t.common.delete}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Doctor Appointments */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-slate-900">{t.health.appointmentsTitle}</h2>
              <button
                type="button"
                onClick={() => setAppOpen(true)}
                className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#EBF8FB] text-[#0E7490] font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t.health.addAppointment}</span>
              </button>
            </div>

            {db.appointments.length === 0 ? (
              <EmptyState title={t.health.noAppTitle} description={t.health.noAppDesc} />
            ) : (
              <div className="space-y-3">
                {db.appointments.map((a) => (
                  <div key={a.id} className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-100 shadow-xs">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-[#0E7490] text-xs font-bold tabular-nums">
                          <Calendar className="w-4 h-4" />
                          <span>{formatDateLocalized(a.date, language)} · {a.time}</span>
                        </div>
                        <h3 className="font-bold text-base text-slate-900 mt-1 flex items-center gap-1.5">
                          <Stethoscope className="w-4 h-4 text-slate-400" />
                          <span>{a.doctorName}</span>
                        </h3>
                        <p className="text-sm text-slate-600 mt-0.5">{a.reason}</p>
                        {a.note && <p className="text-xs text-slate-500 mt-1">{a.note}</p>}
                        {a.prescriptionPhoto && (
                          <button
                            type="button"
                            onClick={() => setPreviewPhoto(a.prescriptionPhoto!)}
                            className="mt-3 inline-flex items-center gap-2 p-1.5 rounded-2xl bg-slate-50 border border-slate-200 hover:bg-slate-100 cursor-pointer"
                          >
                            <img
                              src={a.prescriptionPhoto}
                              alt={t.health.rxAlt}
                              referrerPolicy="no-referrer"
                              className="w-14 h-14 object-cover rounded-xl"
                            />
                            <span className="text-xs font-bold text-[#0E7490] pe-2">{t.health.viewRx}</span>
                          </button>
                        )}
                        <div className="mt-2">
                          <AuthorStamp role={a.addedByRole} name={a.addedByName} at={a.addedAt} />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateDB((prev) => ({
                            ...prev,
                            appointments: prev.appointments.filter((x) => x.id !== a.id),
                          }))
                        }
                        className="min-h-[44px] min-w-[44px] rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                        aria-label={t.common.delete}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* FEVER */}
      {subTab === 'fever' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-slate-900">{t.health.feverTitle}</h2>
            <button
              type="button"
              onClick={() => {
                setFDateTime(isoToLocalDateTimeInput(new Date().toISOString()));
                setFeverOpen(true);
              }}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-rose-600 text-white font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Thermometer className="w-4 h-4" />
              <span>{t.health.logFeverBtn}</span>
            </button>
          </div>

          <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-xs">
            <h3 className="text-base font-bold text-slate-900 mb-3">{t.health.feverChartTitle}</h3>
            {feverChartData.length === 0 ? (
              <EmptyState title={t.health.noFeverTitle} description={t.health.noFeverDesc} />
            ) : (
              <div className="h-60 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={feverChartData} margin={{ top: 10, right: 12, left: -12, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis domain={[35.5, 41]} tick={{ fontSize: 12, fill: '#475569' }} />
                    <Tooltip
                      formatter={(val) => [`${val}°C`, t.print.colTemp]}
                      contentStyle={{ borderRadius: 14, border: '1px solid #E2E8F0' }}
                    />
                    <ReferenceLine y={38} stroke="#E11D48" strokeDasharray="4 4" label={{ value: '38°', position: 'right', fill: '#E11D48', fontSize: 11 }} />
                    <Line
                      type="monotone"
                      dataKey="temp"
                      stroke="#E11D48"
                      strokeWidth={3}
                      dot={{ r: 5, fill: '#E11D48' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-xs">
            <h3 className="text-base font-bold text-slate-900 mb-3">{t.health.feverRecords}</h3>
            {db.fevers.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-4">{t.health.noRecords}</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {[...db.fevers]
                  .sort((a, b) => b.dateTime.localeCompare(a.dateTime))
                  .map((f) => (
                    <div key={f.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className={`text-lg font-bold tabular-nums ${f.tempC >= 38 ? 'text-rose-600' : 'text-[#15803D]'}`}>
                          {f.tempC.toFixed(1)}°C{' '}
                          <span className="text-xs font-semibold">
                            · {f.tempC >= 38.5 ? t.health.tempHigh : f.tempC >= 37.8 ? t.health.tempWarm : t.health.tempNormal}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {formatDateLocalized(f.dateTime, language)} · {formatTimeHM(f.dateTime)}
                        </p>
                        {f.note && <p className="text-xs text-slate-700 mt-0.5">{f.note}</p>}
                        <AuthorStamp role={f.addedByRole} name={f.addedByName} at={f.addedAt} />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateDB((prev) => ({
                            ...prev,
                            fevers: prev.fevers.filter((x) => x.id !== f.id),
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
          </div>
        </div>
      )}

      {/* MEDICAL PROFILE */}
      {subTab === 'medical' && (
        <div className="space-y-4">
          {/* Emergency Call Card */}
          <a
            href="tel:15"
            className="block w-full rounded-3xl bg-rose-600 hover:bg-rose-700 active:scale-[0.99] text-white p-5 sm:p-6 shadow-md transition"
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-rose-100">{t.health.emergencyBadge}</p>
                <h3 className="text-2xl font-bold mt-0.5">{t.health.emergencyTitle}</h3>
                <p className="text-xs text-rose-100 mt-1">{t.health.emergencyDesc}</p>
              </div>
              <div className="w-16 h-16 rounded-2xl bg-white text-rose-600 flex items-center justify-center shrink-0">
                <Phone className="w-8 h-8" />
              </div>
            </div>
          </a>

          {db.baby.doctorPhone && (
            <a
              href={`tel:${db.baby.doctorPhone}`}
              className="flex items-center justify-between bg-white rounded-3xl p-4 border border-slate-100 shadow-xs hover:border-[#7ED6E8] transition"
            >
              <div>
                <p className="text-xs text-slate-500">{t.health.callDoctorQuick}</p>
                <p className="font-bold text-slate-900 mt-0.5">
                  {db.baby.doctorName || t.health.doctorFallback} · <span className="tabular-nums">{db.baby.doctorPhone}</span>
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-[#EBF8FB] text-[#0E7490] flex items-center justify-center shrink-0">
                <Phone className="w-5 h-5" />
              </div>
            </a>
          )}

          <form onSubmit={saveMedicalProfile} className="bg-white rounded-3xl p-5 border border-slate-100 shadow-xs space-y-4">
            <h3 className="text-lg font-bold text-slate-900">{t.health.medicalProfileTitle}</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel>{t.health.bloodType}</FieldLabel>
                <select value={bloodType} onChange={(e) => setBloodType(e.target.value)} className={inputClass}>
                  <option value="">{t.common.unspecified}</option>
                  {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bt) => (
                    <option key={bt} value={bt}>{bt}</option>
                  ))}
                </select>
              </div>
              <div>
                <FieldLabel>{t.health.allergies}</FieldLabel>
                <input
                  type="text"
                  value={allergies}
                  onChange={(e) => setAllergies(e.target.value)}
                  placeholder={t.health.allergiesPlaceholder}
                  className={inputClass}
                />
              </div>
              <div>
                <FieldLabel>{t.health.doctorNameLabel}</FieldLabel>
                <input
                  type="text"
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                  placeholder="Dr. ..."
                  className={inputClass}
                />
              </div>
              <div>
                <FieldLabel>{t.health.doctorPhone}</FieldLabel>
                <input
                  type="tel"
                  value={doctorPhone}
                  onChange={(e) => setDoctorPhone(e.target.value)}
                  placeholder="05 / 06..."
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-2xl bg-[#0E7490] text-white font-bold text-sm cursor-pointer"
            >
              {t.health.saveMedicalProfile}
            </button>
          </form>
        </div>
      )}

      {/* Modals */}
      <BottomSheet open={growthOpen} onClose={() => setGrowthOpen(false)} title={t.health.growthModalTitle}>
        <form onSubmit={saveGrowth} className="space-y-4">
          <div>
            <FieldLabel>{t.common.date}</FieldLabel>
            <input type="date" required value={gDate} onChange={(e) => setGDate(e.target.value)} className={inputClass} />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <FieldLabel>{t.health.weightKgLabel}</FieldLabel>
              <input type="number" step="0.1" inputMode="decimal" required value={gWeight} onChange={(e) => setGWeight(e.target.value)} className={`${inputClass} tabular-nums`} placeholder="8.7" />
            </div>
            <div>
              <FieldLabel>{t.health.heightCmLabel}</FieldLabel>
              <input type="number" step="0.5" inputMode="decimal" required value={gHeight} onChange={(e) => setGHeight(e.target.value)} className={`${inputClass} tabular-nums`} placeholder="71" />
            </div>
            <div>
              <FieldLabel>{t.health.headCmLabel}</FieldLabel>
              <input type="number" step="0.1" inputMode="decimal" required value={gHead} onChange={(e) => setGHead(e.target.value)} className={`${inputClass} tabular-nums`} placeholder="44.5" />
            </div>
          </div>
          <div>
            <FieldLabel>{t.common.noteOptional}</FieldLabel>
            <input type="text" value={gNote} onChange={(e) => setGNote(e.target.value)} className={inputClass} />
          </div>
          <button type="submit" className="w-full min-h-[50px] rounded-2xl bg-[#0E7490] text-white font-bold cursor-pointer">
            {t.health.saveMeasurement}
          </button>
        </form>
      </BottomSheet>

      <BottomSheet open={appOpen} onClose={() => setAppOpen(false)} title={t.health.appModalTitle}>
        <form onSubmit={saveAppointment} className="space-y-4">
          <div>
            <FieldLabel>{t.health.doctorNameLabel}</FieldLabel>
            <input type="text" required value={appDoctor} onChange={(e) => setAppDoctor(e.target.value)} className={inputClass} placeholder="Dr. ..." />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>{t.common.date}</FieldLabel>
              <input type="date" required value={appDate} onChange={(e) => setAppDate(e.target.value)} className={inputClass} />
            </div>
            <div>
              <FieldLabel>{t.common.time}</FieldLabel>
              <input type="time" required value={appTime} onChange={(e) => setAppTime(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div>
            <FieldLabel>{t.health.reasonLabel}</FieldLabel>
            <input type="text" value={appReason} onChange={(e) => setAppReason(e.target.value)} className={inputClass} placeholder={t.health.reasonPlaceholder} />
          </div>
          <div>
            <FieldLabel>{t.health.rxPhotoLabel}</FieldLabel>
            <PhotoUploader value={appPhoto} onChange={setAppPhoto} label={t.health.rxUploadBtn} />
          </div>
          <div>
            <FieldLabel>{t.common.note}</FieldLabel>
            <input type="text" value={appNote} onChange={(e) => setAppNote(e.target.value)} className={inputClass} />
          </div>
          <button type="submit" className="w-full min-h-[50px] rounded-2xl bg-[#0E7490] text-white font-bold cursor-pointer">
            {t.health.saveAppointment}
          </button>
        </form>
      </BottomSheet>

      <BottomSheet open={medOpen} onClose={() => setMedOpen(false)} title={t.health.medModalTitle}>
        <form onSubmit={saveMedicine} className="space-y-4">
          <div>
            <FieldLabel>{t.health.medNameLabel}</FieldLabel>
            <input type="text" required value={medName} onChange={(e) => setMedName(e.target.value)} className={inputClass} placeholder={t.health.medNamePlaceholder} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>{t.health.doseLabel}</FieldLabel>
              <input type="text" required value={medDose} onChange={(e) => setMedDose(e.target.value)} className={inputClass} placeholder={t.health.dosePlaceholder} />
            </div>
            <div>
              <FieldLabel>{t.health.intervalHoursLabel}</FieldLabel>
              <input type="number" min={1} max={72} required value={medInterval} onChange={(e) => setMedInterval(e.target.value)} className={`${inputClass} tabular-nums`} />
            </div>
          </div>
          <div>
            <FieldLabel>{t.common.note}</FieldLabel>
            <input type="text" value={medNote} onChange={(e) => setMedNote(e.target.value)} className={inputClass} />
          </div>
          <button type="submit" className="w-full min-h-[50px] rounded-2xl bg-[#0E7490] text-white font-bold cursor-pointer">
            {t.health.saveMed}
          </button>
        </form>
      </BottomSheet>

      <BottomSheet open={feverOpen} onClose={() => setFeverOpen(false)} title={t.health.feverModalTitle}>
        <form onSubmit={saveFever} className="space-y-4">
          <div>
            <FieldLabel>{t.dashboard.tempLabel}</FieldLabel>
            <input type="number" step="0.1" min={34} max={43} inputMode="decimal" required value={fTemp} onChange={(e) => setFTemp(e.target.value)} className={`${inputClass} tabular-nums text-lg font-bold`} />
          </div>
          <div>
            <FieldLabel>{t.common.dateTime}</FieldLabel>
            <input type="datetime-local" required value={fDateTime} onChange={(e) => setFDateTime(e.target.value)} className={inputClass} />
          </div>
          <div>
            <FieldLabel>{t.common.note}</FieldLabel>
            <input type="text" value={fNote} onChange={(e) => setFNote(e.target.value)} className={inputClass} placeholder={t.health.feverNotePlaceholder} />
          </div>
          <button type="submit" className="w-full min-h-[50px] rounded-2xl bg-rose-600 text-white font-bold cursor-pointer">
            {t.dashboard.saveFever}
          </button>
        </form>
      </BottomSheet>

      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <img
            src={previewPhoto}
            alt={t.health.rxAlt}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[85vh] rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
