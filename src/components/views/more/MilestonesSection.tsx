import React, { useState } from 'react';
import { Camera, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { BABY_TEETH, ToothDefinition } from '../../../data/moroccoStandards';
import { useTifli } from '../../../store/tifliStore';
import { FirstMilestone, ToothRemedy } from '../../../types/tifli';
import { todayISO } from '../../../utils/dateUtils';
import {
  calculateAgeLocalized,
  fmt,
  formatDateLocalized,
  translateMilestoneLabel,
  translateToothLabel,
} from '../../../i18n';
import { AuthorStamp, BottomSheet, FieldLabel, inputClass, PhotoUploader } from '../../common/UI';

export const MilestonesSection: React.FC = () => {
  const { db, language, t, updateDB, makeMeta, showToast } = useTifli();

  // Teeth sheet
  const [selectedTooth, setSelectedTooth] = useState<ToothDefinition | null>(null);
  const [tDate, setTDate] = useState(todayISO());
  const [tCrying, setTCrying] = useState(false);
  const [tFever, setTFever] = useState(false);
  const [tRemedy, setTRemedy] = useState<ToothRemedy>('teether');
  const [tNote, setTNote] = useState('');

  // Milestone edit sheet
  const [editMs, setEditMs] = useState<FirstMilestone | null>(null);
  const [msDate, setMsDate] = useState(todayISO());
  const [msPhoto, setMsPhoto] = useState('');
  const [msNote, setMsNote] = useState('');

  // Words
  const [wordText, setWordText] = useState('');
  const [wordDate, setWordDate] = useState(todayISO());

  // Memories
  const [memOpen, setMemOpen] = useState(false);
  const [memPhoto, setMemPhoto] = useState('');
  const [memDate, setMemDate] = useState(todayISO());
  const [memDesc, setMemDesc] = useState('');

  const openTooth = (def: ToothDefinition) => {
    const existing = db.teeth.find((t) => t.toothId === def.id);
    setSelectedTooth(def);
    setTDate(existing?.date || todayISO());
    setTCrying(existing?.crying ?? false);
    setTFever(existing?.fever ?? false);
    setTRemedy(existing?.remedy || 'teether');
    setTNote(existing?.note || '');
  };

  const saveTooth = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTooth) return;
    updateDB((prev) => {
      const rest = prev.teeth.filter((t) => t.toothId !== selectedTooth.id);
      return {
        ...prev,
        teeth: [
          {
            ...makeMeta('th'),
            toothId: selectedTooth.id,
            date: tDate,
            crying: tCrying,
            fever: tFever,
            remedy: tRemedy,
            note: tNote.trim() || undefined,
          },
          ...rest,
        ],
      };
    });
    setSelectedTooth(null);
    showToast(t.milestones.toothSaved);
  };

  const removeTooth = () => {
    if (!selectedTooth) return;
    updateDB((prev) => ({
      ...prev,
      teeth: prev.teeth.filter((t) => t.toothId !== selectedTooth.id),
    }));
    setSelectedTooth(null);
    showToast(t.milestones.toothRemoved);
  };

  const openMilestone = (m: FirstMilestone) => {
    setEditMs(m);
    setMsDate(m.date || todayISO());
    setMsPhoto(m.photo || '');
    setMsNote(m.note || '');
  };

  const saveMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editMs) return;
    updateDB((prev) => ({
      ...prev,
      milestones: prev.milestones.map((m) =>
        m.id === editMs.id
          ? {
              ...m,
              achieved: true,
              date: msDate,
              photo: msPhoto || undefined,
              note: msNote.trim() || undefined,
              addedByRole: prev.activeParent.role,
              addedByName: prev.activeParent.name,
              addedAt: new Date().toISOString(),
            }
          : m
      ),
    }));
    setEditMs(null);
    showToast(t.milestones.momentSaved);
  };

  const addWord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wordText.trim()) return;
    updateDB((prev) => ({
      ...prev,
      words: [
        { ...makeMeta('wd'), word: wordText.trim(), date: wordDate },
        ...prev.words,
      ],
    }));
    setWordText('');
    showToast(t.milestones.wordAdded);
  };

  const saveMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memPhoto) {
      showToast(t.milestones.memoryPhotoRequired);
      return;
    }
    updateDB((prev) => ({
      ...prev,
      memories: [
        {
          ...makeMeta('mem'),
          photo: memPhoto,
          date: memDate,
          description: memDesc.trim() || t.milestones.defaultMemoryDesc,
        },
        ...prev.memories,
      ],
    }));
    setMemPhoto('');
    setMemDesc('');
    setMemOpen(false);
    showToast(t.milestones.memorySaved);
  };

  return (
    <div className="space-y-5">
      {/* Teeth Map */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{t.milestones.teethTitle}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {fmt(t.milestones.teethHint, { n: db.teeth.length })}
            </p>
          </div>
          <span className="text-sm font-bold text-[#15803D] tabular-nums">
            {fmt(t.milestones.emergedCount, { n: db.teeth.length })}
          </span>
        </div>

        <div className="bg-[#F4F7F9] rounded-3xl p-3 flex justify-center">
          <svg
            viewBox="0 0 320 270"
            className="w-full max-w-[320px] h-auto select-none"
            aria-label={t.milestones.teethTitle}
          >
            {/* Gums arch */}
            <ellipse cx="160" cy="135" rx="138" ry="120" fill="#FFE4E6" stroke="#FECDD3" strokeWidth="3" />
            <path d="M 35 135 Q 160 120 285 135 Q 160 150 35 135 Z" fill="#FB7185" opacity="0.22" />
            <text x="160" y="102" textAnchor="middle" fill="#64748B" fontSize="12" fontWeight="700">
              {t.milestones.upper}
            </text>
            <text x="160" y="176" textAnchor="middle" fill="#64748B" fontSize="12" fontWeight="700">
              {t.milestones.lower}
            </text>

            {BABY_TEETH.map((tooth) => {
              const emerged = db.teeth.some((item) => item.toothId === tooth.id);
              const label = translateToothLabel(tooth.id, tooth.label, t);
              return (
                <g
                  key={tooth.id}
                  onClick={() => openTooth(tooth)}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={label}
                >
                  <circle
                    cx={tooth.cx}
                    cy={tooth.cy}
                    r={emerged ? 14 : 12}
                    fill={emerged ? '#FFFFFF' : '#FFFFFF'}
                    stroke={emerged ? '#15803D' : '#CBD5E1'}
                    strokeWidth={emerged ? 3 : 2}
                    strokeDasharray={emerged ? undefined : '3 2'}
                  />
                  {emerged && (
                    <circle cx={tooth.cx} cy={tooth.cy} r={5} fill="#A8E6A3" />
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        <div className="flex items-center justify-center gap-5 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-full bg-white border-2 border-[#15803D] inline-block" />
            {t.milestones.emerged}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-full bg-white border-2 border-dashed border-slate-300 inline-block" />
            {t.milestones.notYet}
          </span>
        </div>

        {db.teeth.length > 0 && (
          <div className="divide-y divide-slate-100 pt-2">
            {db.teeth.map((toothItem) => {
              const def = BABY_TEETH.find((d) => d.id === toothItem.toothId);
              return (
                <div key={toothItem.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                  <div>
                    <p className="font-bold text-slate-900">
                      {translateToothLabel(toothItem.toothId, def?.label || toothItem.toothId, t)}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {formatDateLocalized(toothItem.date, language)} · {t.milestones.remedies[toothItem.remedy]}
                      {toothItem.crying ? ` ${t.milestones.crying}` : ''}
                      {toothItem.fever ? ` ${t.milestones.fever}` : ''}
                    </p>
                    <AuthorStamp role={toothItem.addedByRole} name={toothItem.addedByName} at={toothItem.addedAt} />
                  </div>
                  <button
                    type="button"
                    onClick={() => def && openTooth(def)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    {t.common.edit}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* First Milestones */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-4">
        <h2 className="text-xl font-bold text-slate-900">{t.milestones.firstsTitle}</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          {db.milestones.map((m) => {
            const ageAt = m.date ? calculateAgeLocalized(db.baby.birthDate, language, m.date).label : null;
            const msLabel = translateMilestoneLabel(m.key, m.label, t);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => openMilestone(m)}
                className={`text-start rounded-2xl p-4 border transition cursor-pointer flex items-center gap-3 ${
                  m.achieved
                    ? 'bg-[#EFFBEE]/60 border-[#A8E6A3]'
                    : 'bg-slate-50 border-slate-100 hover:border-[#7ED6E8]'
                }`}
              >
                {m.photo ? (
                  <img
                    src={m.photo}
                    alt={msLabel}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-2xl object-cover shrink-0"
                  />
                ) : (
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                      m.achieved ? 'bg-[#15803D] text-white' : 'bg-white text-slate-400 border border-slate-200'
                    }`}
                  >
                    {m.achieved ? <CheckCircle2 className="w-6 h-6" /> : <Camera className="w-5 h-5" />}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-base text-slate-900">{msLabel}</p>
                  {m.achieved && m.date ? (
                    <>
                      <p className="text-xs text-[#15803D] font-semibold tabular-nums">
                        {formatDateLocalized(m.date, language)} · {ageAt}
                      </p>
                      <AuthorStamp role={m.addedByRole} name={m.addedByName} at={m.addedAt} />
                    </>
                  ) : (
                    <p className="text-xs text-slate-500">{t.milestones.firstsTapHint}</p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* New Words */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-4">
        <h2 className="text-xl font-bold text-slate-900">{t.milestones.wordsTitle}</h2>
        <form onSubmit={addWord} className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2">
          <input
            type="text"
            value={wordText}
            onChange={(e) => setWordText(e.target.value)}
            placeholder={t.milestones.wordPlaceholder}
            className={inputClass}
          />
          <input
            type="date"
            value={wordDate}
            onChange={(e) => setWordDate(e.target.value)}
            className={inputClass}
          />
          <button
            type="submit"
            className="min-h-[46px] px-5 rounded-2xl bg-[#0E7490] text-white font-bold text-sm cursor-pointer whitespace-nowrap"
          >
            {t.milestones.addWord}
          </button>
        </form>

        {db.words.length > 0 && (
          <div className="divide-y divide-slate-100">
            {db.words.map((w) => (
              <div key={w.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-base text-slate-900">{w.word}</p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {formatDateLocalized(w.date, language)} · {calculateAgeLocalized(db.baby.birthDate, language, w.date).label}
                  </p>
                  <AuthorStamp role={w.addedByRole} name={w.addedByName} at={w.addedAt} />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateDB((prev) => ({
                      ...prev,
                      words: prev.words.filter((x) => x.id !== w.id),
                    }))
                  }
                  className="min-h-[44px] min-w-[44px] rounded-xl text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                  aria-label={t.common.delete}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Memories Album */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-slate-900">{t.milestones.albumTitle}</h2>
          <button
            type="button"
            onClick={() => {
              setMemDate(todayISO());
              setMemOpen(true);
            }}
            className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#0E7490] text-white font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.milestones.addMemory}</span>
          </button>
        </div>

        {db.memories.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-6">{t.milestones.noMemories}</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {db.memories.map((mem) => (
              <div key={mem.id} className="rounded-3xl overflow-hidden border border-slate-100 bg-slate-50">
                <img
                  src={mem.photo}
                  alt={mem.description}
                  referrerPolicy="no-referrer"
                  className="w-full aspect-4/3 object-cover"
                />
                <div className="p-4 flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{mem.description}</p>
                    <p className="text-xs text-[#0E7490] font-semibold mt-1 tabular-nums">
                      {formatDateLocalized(mem.date, language)} · {calculateAgeLocalized(db.baby.birthDate, language, mem.date).label}
                    </p>
                    <AuthorStamp role={mem.addedByRole} name={mem.addedByName} at={mem.addedAt} />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateDB((prev) => ({
                        ...prev,
                        memories: prev.memories.filter((x) => x.id !== mem.id),
                      }))
                    }
                    className="min-h-[40px] min-w-[40px] rounded-xl text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer shrink-0"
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

      {/* Tooth Sheet */}
      <BottomSheet
        open={!!selectedTooth}
        onClose={() => setSelectedTooth(null)}
        title={
          selectedTooth
            ? translateToothLabel(selectedTooth.id, selectedTooth.label, t)
            : t.milestones.toothModalTitle
        }
      >
        <form onSubmit={saveTooth} className="space-y-4">
          {selectedTooth && (
            <p className="text-xs text-slate-500">
              {fmt(t.milestones.typicalRange, { r: selectedTooth.typicalMonths })}
            </p>
          )}
          <div>
            <FieldLabel>{t.milestones.toothDateLabel}</FieldLabel>
            <input type="date" required value={tDate} onChange={(e) => setTDate(e.target.value)} className={inputClass} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer">
              <input type="checkbox" checked={tCrying} onChange={(e) => setTCrying(e.target.checked)} className="w-4 h-4 accent-[#0E7490]" />
              <span className="text-sm font-semibold">{t.milestones.wasCrying}</span>
            </label>
            <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer">
              <input type="checkbox" checked={tFever} onChange={(e) => setTFever(e.target.checked)} className="w-4 h-4 accent-rose-600" />
              <span className="text-sm font-semibold">{t.milestones.wasFever}</span>
            </label>
          </div>
          <div>
            <FieldLabel>{t.milestones.whatDidYouDo}</FieldLabel>
            <div className="grid grid-cols-2 gap-2">
              {(['teether', 'medicine', 'cold_cloth', 'none'] as ToothRemedy[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setTRemedy(r)}
                  className={`min-h-[44px] rounded-2xl text-sm font-bold border cursor-pointer ${
                    tRemedy === r
                      ? 'bg-[#EBF8FB] border-[#0E7490] text-[#0E7490]'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  {t.milestones.remedies[r]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <FieldLabel>{t.common.note}</FieldLabel>
            <input type="text" value={tNote} onChange={(e) => setTNote(e.target.value)} className={inputClass} />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="flex-1 min-h-[50px] rounded-2xl bg-[#15803D] text-white font-bold cursor-pointer">
              {t.milestones.saveTooth}
            </button>
            {selectedTooth && db.teeth.some((item) => item.toothId === selectedTooth.id) && (
              <button
                type="button"
                onClick={removeTooth}
                className="min-h-[50px] px-4 rounded-2xl bg-rose-50 text-rose-700 font-bold cursor-pointer"
              >
                {t.common.delete}
              </button>
            )}
          </div>
        </form>
      </BottomSheet>

      {/* Milestone Sheet */}
      <BottomSheet
        open={!!editMs}
        onClose={() => setEditMs(null)}
        title={fmt(t.milestones.firstsModalTitle, {
          label: editMs ? translateMilestoneLabel(editMs.key, editMs.label, t) : '',
        })}
      >
        <form onSubmit={saveMilestone} className="space-y-4">
          <div>
            <FieldLabel>{t.common.date}</FieldLabel>
            <input type="date" required value={msDate} onChange={(e) => setMsDate(e.target.value)} className={inputClass} />
            <p className="text-xs text-[#15803D] font-semibold mt-1 tabular-nums">
              {fmt(t.milestones.ageAtDate, { age: calculateAgeLocalized(db.baby.birthDate, language, msDate).label })}
            </p>
          </div>
          <div>
            <FieldLabel>{t.milestones.photoLabel}</FieldLabel>
            <PhotoUploader value={msPhoto} onChange={setMsPhoto} />
          </div>
          <div>
            <FieldLabel>{t.common.note}</FieldLabel>
            <input type="text" value={msNote} onChange={(e) => setMsNote(e.target.value)} className={inputClass} />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="flex-1 min-h-[50px] rounded-2xl bg-[#15803D] text-white font-bold cursor-pointer">
              {t.milestones.saveMoment}
            </button>
            {editMs?.achieved && (
              <button
                type="button"
                onClick={() => {
                  updateDB((prev) => ({
                    ...prev,
                    milestones: prev.milestones.map((m) =>
                      m.id === editMs.id
                        ? { ...m, achieved: false, date: undefined, photo: undefined, note: undefined }
                        : m
                    ),
                  }));
                  setEditMs(null);
                  showToast(t.milestones.momentCleared);
                }}
                className="min-h-[50px] px-4 rounded-2xl bg-rose-50 text-rose-700 font-bold cursor-pointer"
              >
                {t.common.delete}
              </button>
            )}
          </div>
        </form>
      </BottomSheet>

      {/* Memory Sheet */}
      <BottomSheet open={memOpen} onClose={() => setMemOpen(false)} title={t.milestones.memoryModalTitle}>
        <form onSubmit={saveMemory} className="space-y-4">
          <div>
            <FieldLabel>{t.milestones.photoLabel}</FieldLabel>
            <PhotoUploader value={memPhoto} onChange={setMemPhoto} label={t.milestones.pickPhoto} />
          </div>
          <div>
            <FieldLabel>{t.common.date}</FieldLabel>
            <input type="date" required value={memDate} onChange={(e) => setMemDate(e.target.value)} className={inputClass} />
          </div>
          <div>
            <FieldLabel>{t.milestones.descLabel}</FieldLabel>
            <input type="text" required value={memDesc} onChange={(e) => setMemDesc(e.target.value)} className={inputClass} placeholder={t.milestones.descPlaceholder} />
          </div>
          <button type="submit" className="w-full min-h-[50px] rounded-2xl bg-[#0E7490] text-white font-bold cursor-pointer">
            {t.milestones.saveMemory}
          </button>
        </form>
      </BottomSheet>
    </div>
  );
};
