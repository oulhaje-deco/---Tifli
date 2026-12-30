import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, Camera, Minus, Plus, ShieldAlert, ShoppingCart, Trash2, X } from 'lucide-react';
import { fmt, formatTimeAgoLocalized } from '../../i18n';
import { useTifli } from '../../store/tifliStore';
import {
  DiaperColor,
  DiaperConsistency,
  DiaperHealthStatus,
  DiaperType,
} from '../../types/tifli';
import {
  fileToCompressedDataUrl,
  formatTimeHM,
  hoursSince,
  isSameDay,
  isoToLocalDateTimeInput,
  todayISO,
} from '../../utils/dateUtils';
import { AuthorStamp, BottomSheet, FieldLabel, inputClass } from '../common/UI';

const colorSwatch: Record<DiaperColor, string> = {
  yellow: 'bg-yellow-300 border-yellow-400',
  green: 'bg-emerald-500 border-emerald-600',
  brown: 'bg-amber-800 border-amber-900',
  beige: 'bg-amber-200 border-amber-300',
};

export const DiapersView: React.FC = () => {
  const { db, language, t, updateDB, makeMeta, addToShoppingQuick, showToast } = useTifli();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [dType, setDType] = useState<DiaperType>('wet');
  const [dColor, setDColor] = useState<DiaperColor>('yellow');
  const [dConsistency, setDConsistency] = useState<DiaperConsistency>('soft');
  const [dStatus, setDStatus] = useState<DiaperHealthStatus>('normal');
  const [dTime, setDTime] = useState(isoToLocalDateTimeInput(new Date().toISOString()));
  const [dNote, setDNote] = useState('');
  const [dPhoto, setDPhoto] = useState<string | undefined>(undefined);
  const [photoViewer, setPhotoViewer] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const today = todayISO();

  const todayDiapers = useMemo(
    () => db.diapers.filter((d) => isSameDay(d.time, today)),
    [db.diapers, today]
  );

  const wetCount = todayDiapers.filter((d) => d.type === 'wet' || d.type === 'both').length;
  const poopCount = todayDiapers.filter((d) => d.type === 'poop' || d.type === 'both').length;
  const progressPct = Math.min(100, Math.round((todayDiapers.length / Math.max(1, db.diaperStock.dailyTarget)) * 100));

  const latestDiaper = useMemo(
    () => [...db.diapers].sort((a, b) => b.time.localeCompare(a.time))[0] ?? null,
    [db.diapers]
  );

  const hoursWithoutChange = latestDiaper ? hoursSince(latestDiaper.time) : 0;

  const hasDangerDiaper = useMemo(
    () =>
      db.diapers.some(
        (d) =>
          hoursSince(d.time) <= 24 &&
          (d.color === 'green' || d.consistency === 'watery' || d.status === 'issue')
      ),
    [db.diapers]
  );

  const openLogSheet = (type: DiaperType) => {
    setDType(type);
    setDColor(type === 'wet' ? 'yellow' : 'brown');
    setDConsistency('soft');
    setDStatus('normal');
    setDTime(isoToLocalDateTimeInput(new Date().toISOString()));
    setDNote('');
    setDPhoto(undefined);
    setSheetOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToCompressedDataUrl(file, 640, 0.72);
      setDPhoto(dataUrl);
    } catch {
      showToast(t.common.photoReadError);
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveDiaper = (e: React.FormEvent) => {
    e.preventDefault();
    const isRisky = dColor === 'green' || dConsistency === 'watery';
    const finalStatus: DiaperHealthStatus = isRisky ? 'issue' : dStatus;
    const iso = dTime ? new Date(dTime).toISOString() : new Date().toISOString();

    updateDB((prev) => ({
      ...prev,
      diapers: [
        {
          ...makeMeta('dp'),
          time: iso,
          type: dType,
          color: dColor,
          consistency: dConsistency,
          status: finalStatus,
          photo: dPhoto,
          note: dNote.trim() || undefined,
        },
        ...prev.diapers,
      ],
      diaperStock: {
        ...prev.diaperStock,
        remaining: Math.max(0, prev.diaperStock.remaining - 1),
      },
    }));
    setSheetOpen(false);
    showToast(isRisky ? t.diapers.dangerTitle : t.dashboard.diaperSavedStock);
  };

  const diaperLow = db.diaperStock.remaining <= db.diaperStock.lowThreshold;
  const milkLow = db.milkStock.cansRemaining <= db.milkStock.lowThreshold;

  return (
    <div className="space-y-5">
      {/* Main Counter Card */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{t.diapers.title}</h2>
            <p className="text-sm text-slate-600 mt-1 tabular-nums">
              {fmt(t.diapers.summary, { total: todayDiapers.length, wet: wetCount, poop: poopCount })}
            </p>
          </div>
          <p className="text-3xl font-bold text-[#0E7490] tabular-nums">
            {todayDiapers.length}/{db.diaperStock.dailyTarget}
          </p>
        </div>

        <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#A8E6A3] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Two Big Buttons */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={() => openLogSheet('wet')}
            className="min-h-[72px] rounded-2xl bg-[#EBF8FB] border-2 border-[#7ED6E8] text-[#0E7490] font-bold text-lg hover:bg-[#7ED6E8]/35 active:scale-[0.98] transition cursor-pointer"
          >
            {t.diapers.wetBtn}
          </button>
          <button
            type="button"
            onClick={() => openLogSheet('poop')}
            className="min-h-[72px] rounded-2xl bg-[#EFFBEE] border-2 border-[#A8E6A3] text-[#15803D] font-bold text-lg hover:bg-[#A8E6A3]/40 active:scale-[0.98] transition cursor-pointer"
          >
            {t.diapers.poopBtn}
          </button>
        </div>

        {hasDangerDiaper && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-rose-900">
            <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-sm">{t.diapers.dangerTitle}</p>
              <p className="text-xs mt-0.5">{t.diapers.dangerDesc}</p>
            </div>
          </div>
        )}

        {latestDiaper && hoursWithoutChange >= 4 && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 flex items-center gap-3 text-amber-900">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <p className="text-sm font-bold">
              {fmt(t.diapers.overdueBanner, { h: Math.floor(hoursWithoutChange) })}
            </p>
          </div>
        )}
      </section>

      {/* Stocks Section */}
      <section className="grid sm:grid-cols-2 gap-4">
        {/* Diaper Stock */}
        <div
          className={`bg-white rounded-3xl p-5 border shadow-xs space-y-3 ${
            diaperLow ? 'border-amber-300 bg-amber-50/40' : 'border-slate-100'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">{t.diapers.diaperStockTitle}</h3>
            <input
              type="number"
              min={0}
              max={999}
              inputMode="numeric"
              aria-label={t.diapers.diaperStockTitle}
              value={db.diaperStock.remaining}
              onChange={(e) => {
                const n = Math.max(0, parseInt(e.target.value, 10) || 0);
                updateDB((prev) => ({
                  ...prev,
                  diaperStock: { ...prev.diaperStock, remaining: n },
                }));
              }}
              className={`w-20 min-h-[42px] px-2 text-center rounded-xl bg-slate-50 border border-slate-200 text-2xl font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#7ED6E8] ${
                diaperLow ? 'text-rose-600' : 'text-[#0E7490]'
              }`}
            />
          </div>
          <p className="text-xs text-slate-500">{t.diapers.diaperStockHint}</p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                updateDB((prev) => ({
                  ...prev,
                  diaperStock: { ...prev.diaperStock, remaining: Math.max(0, prev.diaperStock.remaining - 1) },
                }))
              }
              className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer"
              aria-label="-1"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                updateDB((prev) => ({
                  ...prev,
                  diaperStock: { ...prev.diaperStock, remaining: prev.diaperStock.remaining + 30 },
                }));
                showToast(t.diapers.packAddedToast);
              }}
              className="flex-1 min-h-[44px] rounded-xl bg-[#EBF8FB] text-[#0E7490] font-bold text-xs cursor-pointer"
            >
              {t.diapers.addPack30}
            </button>
            <button
              type="button"
              onClick={() =>
                updateDB((prev) => ({
                  ...prev,
                  diaperStock: { ...prev.diaperStock, remaining: prev.diaperStock.remaining + 1 },
                }))
              }
              className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer"
              aria-label="+1"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {diaperLow && (
            <div className="pt-2 border-t border-amber-200/70 space-y-2">
              <p className="text-xs font-bold text-rose-700">
                {fmt(t.diapers.remainingDiapersAlert, { n: db.diaperStock.remaining })}
              </p>
              <button
                type="button"
                onClick={() => addToShoppingQuick(t.alerts.shopDiapersName, t.alerts.shopDiapersCat)}
                className="w-full min-h-[44px] rounded-xl bg-amber-600 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>{t.diapers.addToShopping}</span>
              </button>
            </div>
          )}
        </div>

        {/* Milk Stock */}
        <div
          className={`bg-white rounded-3xl p-5 border shadow-xs space-y-3 ${
            milkLow ? 'border-amber-300 bg-amber-50/40' : 'border-slate-100'
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">{t.diapers.milkStockTitle}</h3>
              {db.milkStock.brandName && (
                <p className="text-xs text-slate-500">{db.milkStock.brandName}</p>
              )}
            </div>
            <span className={`text-2xl font-bold tabular-nums ${milkLow ? 'text-rose-600' : 'text-[#15803D]'}`}>
              {db.milkStock.cansRemaining}{' '}
              {db.milkStock.cansRemaining === 1 ? t.diapers.canOne : t.diapers.cansMany}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                updateDB((prev) => ({
                  ...prev,
                  milkStock: {
                    ...prev.milkStock,
                    cansRemaining: Math.max(0, prev.milkStock.cansRemaining - 1),
                  },
                }))
              }
              className="flex-1 min-h-[44px] rounded-xl bg-slate-100 text-slate-800 font-bold text-xs cursor-pointer"
            >
              {t.diapers.minusOneCan}
            </button>
            <button
              type="button"
              onClick={() => {
                updateDB((prev) => ({
                  ...prev,
                  milkStock: {
                    ...prev.milkStock,
                    cansRemaining: prev.milkStock.cansRemaining + 1,
                  },
                }));
                showToast(t.diapers.canAddedToast);
              }}
              className="flex-1 min-h-[44px] rounded-xl bg-[#EFFBEE] text-[#15803D] font-bold text-xs cursor-pointer"
            >
              {t.diapers.plusOneCan}
            </button>
          </div>

          {milkLow && (
            <div className="pt-2 border-t border-amber-200/70 space-y-2">
              <p className="text-xs font-bold text-rose-700">
                {db.milkStock.cansRemaining === 0
                  ? t.diapers.milkEmptyAlert
                  : fmt(t.diapers.milkLowAlert, { n: db.milkStock.cansRemaining })}
              </p>
              <button
                type="button"
                onClick={() => addToShoppingQuick(t.alerts.shopMilkName, t.alerts.shopMilkCat)}
                className="w-full min-h-[44px] rounded-xl bg-amber-600 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>{t.diapers.addToShopping}</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Diaper History */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100">
        <h3 className="text-base font-bold text-slate-900 mb-3">{t.diapers.historyTitle}</h3>
        {db.diapers.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-4">{t.diapers.noDiapers}</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {[...db.diapers]
              .sort((a, b) => b.time.localeCompare(a.time))
              .slice(0, 15)
              .map((d) => {
                const isWarn = d.color === 'green' || d.consistency === 'watery' || d.status === 'issue';
                return (
                  <div key={d.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className={`text-sm font-bold ${isWarn ? 'text-rose-700' : 'text-slate-900'}`}>
                        {d.type === 'wet' ? t.diapers.wetBtn : d.type === 'poop' ? t.diapers.poopBtn : t.diapers.bothLabel} ·{' '}
                        {t.diapers.colors[d.color]} · {t.diapers.consistencies[d.consistency]}
                        {isWarn && ` · ${t.diapers.watchOut}`}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {formatTimeHM(d.time)} · {formatTimeAgoLocalized(d.time, language)}
                      </p>
                      {d.note && <p className="text-xs text-slate-600 mt-0.5">{d.note}</p>}
                      {d.photo && (
                        <button
                          type="button"
                          onClick={() => setPhotoViewer(d.photo || null)}
                          className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-[#0E7490] hover:underline cursor-pointer"
                        >
                          <img
                            src={d.photo}
                            alt={t.common.uploadedPhotoAlt}
                            className="w-10 h-10 rounded-lg object-cover border border-slate-200"
                          />
                        </button>
                      )}
                      <AuthorStamp role={d.addedByRole} name={d.addedByName} at={d.addedAt} />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateDB((prev) => ({
                          ...prev,
                          diapers: prev.diapers.filter((x) => x.id !== d.id),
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
        )}
      </section>

      {/* Detail Bottom Sheet */}
      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={dType === 'wet' ? t.diapers.detailTitleWet : t.diapers.detailTitlePoop}
      >
        <form onSubmit={handleSaveDiaper} className="space-y-4">
          <div>
            <FieldLabel>{t.common.time}</FieldLabel>
            <input type="datetime-local" required value={dTime} onChange={(e) => setDTime(e.target.value)} className={inputClass} />
          </div>

          <div>
            <FieldLabel>{t.common.type}</FieldLabel>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'wet', label: t.diapers.wetBtn },
                  { id: 'poop', label: t.diapers.poopBtn },
                  { id: 'both', label: t.dashboard.bothBtn },
                ] as { id: DiaperType; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDType(opt.id)}
                  className={`min-h-[44px] rounded-2xl text-sm font-bold border cursor-pointer ${
                    dType === opt.id
                      ? 'bg-[#EBF8FB] border-[#0E7490] text-[#0E7490]'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <FieldLabel>{t.diapers.colorLabel}</FieldLabel>
            <div className="grid grid-cols-4 gap-2">
              {(['yellow', 'green', 'brown', 'beige'] as DiaperColor[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setDColor(c)}
                  className={`min-h-[54px] rounded-2xl p-2 flex flex-col items-center justify-center gap-1 border text-xs font-bold cursor-pointer ${
                    dColor === c
                      ? 'bg-[#EBF8FB] border-[#0E7490] text-[#0E7490]'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <span className={`w-5 h-5 rounded-full border ${colorSwatch[c]}`} />
                  <span>{t.diapers.colors[c]}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <FieldLabel>{t.diapers.consistencyLabel}</FieldLabel>
            <div className="grid grid-cols-3 gap-2">
              {(['soft', 'watery', 'firm'] as DiaperConsistency[]).map((cs) => (
                <button
                  key={cs}
                  type="button"
                  onClick={() => setDConsistency(cs)}
                  className={`min-h-[44px] rounded-2xl text-sm font-bold border cursor-pointer ${
                    dConsistency === cs
                      ? 'bg-[#EBF8FB] border-[#0E7490] text-[#0E7490]'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  {t.diapers.consistencies[cs]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <FieldLabel>{t.common.status}</FieldLabel>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDStatus('normal')}
                className={`min-h-[44px] rounded-2xl text-sm font-bold border cursor-pointer ${
                  dStatus === 'normal'
                    ? 'bg-[#EFFBEE] border-[#15803D] text-[#15803D]'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                {t.diapers.normal}
              </button>
              <button
                type="button"
                onClick={() => setDStatus('issue')}
                className={`min-h-[44px] rounded-2xl text-sm font-bold border cursor-pointer ${
                  dStatus === 'issue'
                    ? 'bg-rose-50 border-rose-500 text-rose-700'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                {t.diapers.issue}
              </button>
            </div>
          </div>

          {(dColor === 'green' || dConsistency === 'watery') && (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs font-bold text-rose-800">
              {t.diapers.dangerSheetNote}
            </div>
          )}

          <div>
            <FieldLabel>{t.common.uploadPhoto}</FieldLabel>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoUpload}
            />
            {dPhoto ? (
              <div className="flex items-center gap-3">
                <img src={dPhoto} alt={t.common.uploadedPhotoAlt} className="w-16 h-16 rounded-xl object-cover border border-slate-200" />
                <button
                  type="button"
                  onClick={() => setDPhoto(undefined)}
                  className="min-h-[40px] px-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{t.common.deletePhoto}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="w-full min-h-[46px] rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-slate-700 text-sm font-bold inline-flex items-center justify-center gap-2 hover:border-[#7ED6E8] cursor-pointer"
              >
                <Camera className="w-4 h-4 text-[#0E7490]" />
                <span>{t.common.uploadPhoto}</span>
              </button>
            )}
          </div>

          <div>
            <FieldLabel>{t.common.noteOptional}</FieldLabel>
            <input type="text" value={dNote} onChange={(e) => setDNote(e.target.value)} className={inputClass} />
          </div>

          <button type="submit" className="w-full min-h-[50px] rounded-2xl bg-[#0E7490] text-white font-bold cursor-pointer">
            {t.diapers.saveDiaper}
          </button>
        </form>
      </BottomSheet>

      {photoViewer && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setPhotoViewer(null)}
        >
          <img src={photoViewer} alt={t.common.uploadedPhotoAlt} className="max-w-full max-h-[82vh] rounded-2xl object-contain" />
        </div>
      )}
    </div>
  );
};
