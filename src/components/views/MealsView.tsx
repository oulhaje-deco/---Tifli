import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Utensils } from 'lucide-react';
import { fmt, formatDateLocalized } from '../../i18n';
import { useTifli } from '../../store/tifliStore';
import { MealCompletion, MealSlot, NewFoodStatus } from '../../types/tifli';
import { daysUntilDate, todayISO } from '../../utils/dateUtils';
import { AuthorStamp, BottomSheet, FieldLabel, inputClass } from '../common/UI';

const SLOT_IDS: MealSlot[] = ['breakfast', 'lunch', 'snack', 'dinner'];

const foodStatusStyles: Record<NewFoodStatus, string> = {
  safe: 'bg-[#EFFBEE] text-[#15803D]',
  monitoring: 'bg-amber-50 text-amber-800',
  allergy: 'bg-rose-50 text-rose-700',
};

export const MealsView: React.FC = () => {
  const { db, language, t, updateDB, makeMeta, showToast } = useTifli();
  const [selectedDate, setSelectedDate] = useState(todayISO());

  // Meal edit sheet
  const [mealSheetOpen, setMealSheetOpen] = useState(false);
  const [activeSlot, setActiveSlot] = useState<MealSlot>('breakfast');
  const [mealFood, setMealFood] = useState('');
  const [mealCompletion, setMealCompletion] = useState<MealCompletion>('finished');
  const [mealNote, setMealNote] = useState('');

  // Puree sheet
  const [pureeOpen, setPureeOpen] = useState(false);
  const [pureeName, setPureeName] = useState('');
  const [pureeDate, setPureeDate] = useState(todayISO());
  const [pureeNote, setPureeNote] = useState('');

  // New food sheet
  const [newFoodOpen, setNewFoodOpen] = useState(false);
  const [nfName, setNfName] = useState('');
  const [nfDate, setNfDate] = useState(todayISO());
  const [nfStatus, setNfStatus] = useState<NewFoodStatus>('monitoring');
  const [nfNote, setNfNote] = useState('');

  const dayMeals = useMemo(
    () => db.meals.filter((m) => m.date === selectedDate),
    [db.meals, selectedDate]
  );

  const openMealSlot = (slot: MealSlot) => {
    const existing = dayMeals.find((m) => m.slot === slot);
    setActiveSlot(slot);
    setMealFood(existing?.food || '');
    setMealCompletion(existing?.completion || 'finished');
    setMealNote(existing?.note || '');
    setMealSheetOpen(true);
  };

  const saveMeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mealFood.trim()) return;
    updateDB((prev) => {
      const rest = prev.meals.filter(
        (m) => !(m.date === selectedDate && m.slot === activeSlot)
      );
      return {
        ...prev,
        meals: [
          {
            ...makeMeta('ml'),
            date: selectedDate,
            slot: activeSlot,
            food: mealFood.trim(),
            completion: mealCompletion,
            note: mealNote.trim() || undefined,
          },
          ...rest,
        ],
      };
    });
    setMealSheetOpen(false);
    showToast(t.meals.mealSaved);
  };

  const savePuree = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pureeName.trim()) return;
    updateDB((prev) => ({
      ...prev,
      purees: [
        {
          ...makeMeta('pr'),
          name: pureeName.trim(),
          preparedDate: pureeDate,
          note: pureeNote.trim() || undefined,
        },
        ...prev.purees,
      ],
    }));
    setPureeName('');
    setPureeNote('');
    setPureeOpen(false);
    showToast(t.meals.pureeSavedToast);
  };

  const addQuickPureePreset = (name: string) => {
    updateDB((prev) => ({
      ...prev,
      purees: [
        {
          ...makeMeta('pr'),
          name,
          preparedDate: todayISO(),
          note: t.meals.preparedTodayNote,
        },
        ...prev.purees,
      ],
    }));
    showToast(fmt(t.meals.pureeSavedToast, { name }));
  };

  const saveNewFood = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nfName.trim()) return;
    updateDB((prev) => ({
      ...prev,
      newFoods: [
        {
          ...makeMeta('nf'),
          name: nfName.trim(),
          date: nfDate,
          status: nfStatus,
          note: nfNote.trim() || undefined,
        },
        ...prev.newFoods,
      ],
    }));
    setNfName('');
    setNfNote('');
    setNewFoodOpen(false);
    showToast(t.meals.foodSaved);
  };

  const vegPresets = [t.meals.vegs.pumpkin, t.meals.vegs.carrot, t.meals.vegs.zucchini];

  return (
    <div className="space-y-5">
      {/* Daily Meals */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Utensils className="w-5 h-5 text-[#0E7490]" />
            <h2 className="text-xl font-bold text-slate-900">{t.meals.todayMeals}</h2>
          </div>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="min-h-[42px] px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold tabular-nums"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          {SLOT_IDS.map((slotId) => {
            const record = dayMeals.find((m) => m.slot === slotId);
            const compStyle =
              record?.completion === 'finished'
                ? 'bg-[#EFFBEE] text-[#15803D]'
                : record?.completion === 'partial'
                  ? 'bg-amber-50 text-amber-800'
                  : 'bg-rose-50 text-rose-700';

            return (
              <button
                key={slotId}
                type="button"
                onClick={() => openMealSlot(slotId)}
                className="text-start rounded-2xl p-4 bg-slate-50 border border-slate-100 hover:border-[#7ED6E8] transition cursor-pointer flex flex-col justify-between min-h-[104px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-base text-slate-900">{t.meals.slots[slotId]}</span>
                  {record ? (
                    <span className={`text-xs font-bold px-2.5 py-0.5 rounded-lg ${compStyle}`}>
                      {t.meals.completions[record.completion]}
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-[#0E7490]">{t.meals.addShort}</span>
                  )}
                </div>
                {record ? (
                  <div className="mt-2">
                    <p className="text-sm text-slate-800">{record.food}</p>
                    <AuthorStamp role={record.addedByRole} name={record.addedByName} at={record.addedAt} className="mt-1" />
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 mt-2">{t.meals.tapToLog}</p>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Purees Section */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{t.meals.pureesTitle}</h2>
            <p className="text-xs text-slate-500">{t.meals.pureesHint}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setPureeDate(todayISO());
              setPureeOpen(true);
            }}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0E7490] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t.meals.otherPuree}</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {vegPresets.map((veg) => (
            <button
              key={veg}
              type="button"
              onClick={() => addQuickPureePreset(veg)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#EFFBEE] text-[#15803D] font-bold text-xs hover:bg-[#A8E6A3]/45 transition cursor-pointer"
            >
              {fmt(t.meals.preparedTodayBtn, { veg })}
            </button>
          ))}
        </div>

        {db.purees.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-3">{t.meals.noPurees}</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {db.purees.map((p) => {
              const ageDays = -daysUntilDate(p.preparedDate);
              const expired = ageDays > 2;
              const lastDay = ageDays === 2;
              const expLabel = expired
                ? t.meals.expired
                : lastDay
                  ? t.meals.lastDay
                  : fmt(t.meals.freshDays, { n: 2 - ageDays });
              const expColor = expired
                ? 'text-rose-700 bg-rose-50'
                : lastDay
                  ? 'text-amber-800 bg-amber-50'
                  : 'text-[#15803D] bg-[#EFFBEE]';

              return (
                <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{p.name}</span>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-lg ${expColor}`}>
                        {expLabel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {fmt(t.meals.preparedDate, { date: formatDateLocalized(p.preparedDate, language) })}
                    </p>
                    <AuthorStamp role={p.addedByRole} name={p.addedByName} at={p.addedAt} />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateDB((prev) => ({
                        ...prev,
                        purees: prev.purees.filter((x) => x.id !== p.id),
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

      {/* New Foods Section */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">{t.meals.newFoodsTitle}</h2>
          <button
            type="button"
            onClick={() => {
              setNfDate(todayISO());
              setNewFoodOpen(true);
            }}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#EBF8FB] text-[#0E7490] text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t.meals.addFood}</span>
          </button>
        </div>

        {db.newFoods.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-3">{t.meals.noNewFoods}</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {db.newFoods.map((nf) => (
              <div key={nf.id} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">{nf.name}</span>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-lg ${foodStatusStyles[nf.status]}`}>
                      {t.meals.foodStatuses[nf.status]}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">{formatDateLocalized(nf.date, language)}</p>
                  {nf.note && <p className="text-xs text-slate-600 mt-0.5">{nf.note}</p>}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {(['safe', 'monitoring', 'allergy'] as NewFoodStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() =>
                          updateDB((prev) => ({
                            ...prev,
                            newFoods: prev.newFoods.map((item) =>
                              item.id === nf.id ? { ...item, status: st } : item
                            ),
                          }))
                        }
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                          nf.status === st
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {t.meals.foodStatuses[st]}
                      </button>
                    ))}
                  </div>
                  <div className="mt-1">
                    <AuthorStamp role={nf.addedByRole} name={nf.addedByName} at={nf.addedAt} />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateDB((prev) => ({
                      ...prev,
                      newFoods: prev.newFoods.filter((x) => x.id !== nf.id),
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

      {/* Sheets */}
      <BottomSheet
        open={mealSheetOpen}
        onClose={() => setMealSheetOpen(false)}
        title={fmt(t.meals.mealModalTitle, { slot: t.meals.slots[activeSlot] })}
      >
        <form onSubmit={saveMeal} className="space-y-4">
          <div>
            <FieldLabel>{t.meals.whatAte}</FieldLabel>
            <input type="text" required value={mealFood} onChange={(e) => setMealFood(e.target.value)} className={inputClass} placeholder={t.meals.whatAtePlaceholder} />
          </div>
          <div>
            <FieldLabel>{t.meals.didFinish}</FieldLabel>
            <div className="grid grid-cols-3 gap-2">
              {(['finished', 'partial', 'refused'] as MealCompletion[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setMealCompletion(c)}
                  className={`min-h-[46px] rounded-2xl text-sm font-bold border cursor-pointer ${
                    mealCompletion === c
                      ? 'bg-[#EFFBEE] border-[#15803D] text-[#15803D]'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  {t.meals.completions[c]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <FieldLabel>{t.common.note}</FieldLabel>
            <input type="text" value={mealNote} onChange={(e) => setMealNote(e.target.value)} className={inputClass} />
          </div>
          <button type="submit" className="w-full min-h-[50px] rounded-2xl bg-[#0E7490] text-white font-bold cursor-pointer">
            {t.meals.saveMeal}
          </button>
        </form>
      </BottomSheet>

      <BottomSheet open={pureeOpen} onClose={() => setPureeOpen(false)} title={t.meals.pureeModalTitle}>
        <form onSubmit={savePuree} className="space-y-4">
          <div>
            <FieldLabel>{t.meals.pureeName}</FieldLabel>
            <input type="text" required value={pureeName} onChange={(e) => setPureeName(e.target.value)} className={inputClass} placeholder={t.meals.pureeNamePlaceholder} />
          </div>
          <div>
            <FieldLabel>{t.common.date}</FieldLabel>
            <input type="date" required value={pureeDate} onChange={(e) => setPureeDate(e.target.value)} className={inputClass} />
          </div>
          <div>
            <FieldLabel>{t.common.note}</FieldLabel>
            <input type="text" value={pureeNote} onChange={(e) => setPureeNote(e.target.value)} className={inputClass} />
          </div>
          <button type="submit" className="w-full min-h-[50px] rounded-2xl bg-[#0E7490] text-white font-bold cursor-pointer">
            {t.meals.savePuree}
          </button>
        </form>
      </BottomSheet>

      <BottomSheet open={newFoodOpen} onClose={() => setNewFoodOpen(false)} title={t.meals.newFoodModalTitle}>
        <form onSubmit={saveNewFood} className="space-y-4">
          <div>
            <FieldLabel>{t.meals.foodName}</FieldLabel>
            <input type="text" required value={nfName} onChange={(e) => setNfName(e.target.value)} className={inputClass} placeholder={t.meals.foodNamePlaceholder} />
          </div>
          <div>
            <FieldLabel>{t.common.date}</FieldLabel>
            <input type="date" required value={nfDate} onChange={(e) => setNfDate(e.target.value)} className={inputClass} />
          </div>
          <div>
            <FieldLabel>{t.common.status}</FieldLabel>
            <div className="grid grid-cols-3 gap-2">
              {(['safe', 'monitoring', 'allergy'] as NewFoodStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setNfStatus(st)}
                  className={`min-h-[46px] rounded-2xl text-xs font-bold border cursor-pointer ${
                    nfStatus === st
                      ? 'bg-[#EBF8FB] border-[#0E7490] text-[#0E7490]'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  {t.meals.foodStatuses[st]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <FieldLabel>{t.common.note}</FieldLabel>
            <input type="text" value={nfNote} onChange={(e) => setNfNote(e.target.value)} className={inputClass} />
          </div>
          <button type="submit" className="w-full min-h-[50px] rounded-2xl bg-[#0E7490] text-white font-bold cursor-pointer">
            {t.meals.saveFood}
          </button>
        </form>
      </BottomSheet>
    </div>
  );
};
