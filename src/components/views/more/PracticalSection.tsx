import React, { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Calendar, CheckCircle2, Circle, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { useTifli } from '../../../store/tifliStore';
import { ExpenseCategory, ImportantEventType } from '../../../types/tifli';
import { daysUntilDate, todayISO } from '../../../utils/dateUtils';
import { fmt, formatDateLocalized, formatDaysRemainingLocalized } from '../../../i18n';
import { AuthorStamp, BottomSheet, FieldLabel, inputClass } from '../../common/UI';

const expenseColors: Record<ExpenseCategory, string> = {
  milk: '#0E7490',
  diapers: '#7ED6E8',
  medicine: '#15803D',
  doctor: '#A8E6A3',
  other: '#94A3B8',
};

export const PracticalSection: React.FC = () => {
  const { db, language, t, updateDB, makeMeta, showToast } = useTifli();

  // Expenses
  const [expOpen, setExpOpen] = useState(false);
  const [expCat, setExpCat] = useState<ExpenseCategory>('milk');
  const [expAmt, setExpAmt] = useState('');
  const [expDate, setExpDate] = useState(todayISO());
  const [expNote, setExpNote] = useState('');

  // Shopping
  const [shopText, setShopText] = useState('');

  // Events
  const [evOpen, setEvOpen] = useState(false);
  const [evType, setEvType] = useState<ImportantEventType>('doctor');
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState(todayISO());
  const [evNote, setEvNote] = useState('');

  // Free notes
  const [noteText, setNoteText] = useState('');

  const currentMonth = todayISO().slice(0, 7);

  const monthExpenses = useMemo(
    () => db.expenses.filter((e) => e.date.startsWith(currentMonth)),
    [db.expenses, currentMonth]
  );

  const monthTotal = useMemo(
    () => monthExpenses.reduce((sum, e) => sum + e.amountDh, 0),
    [monthExpenses]
  );

  const pieData = useMemo(() => {
    const sums: Record<ExpenseCategory, number> = {
      milk: 0,
      diapers: 0,
      medicine: 0,
      doctor: 0,
      other: 0,
    };
    monthExpenses.forEach((e) => {
      sums[e.category] += e.amountDh;
    });
    return (Object.keys(sums) as ExpenseCategory[])
      .filter((k) => sums[k] > 0)
      .map((k) => ({
        name: t.practical.expenseCategories[k],
        value: sums[k],
        color: expenseColors[k],
      }));
  }, [monthExpenses, t]);

  const saveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(expAmt);
    if (Number.isNaN(amount) || amount <= 0) return;
    updateDB((prev) => ({
      ...prev,
      expenses: [
        {
          ...makeMeta('ex'),
          category: expCat,
          amountDh: amount,
          date: expDate,
          note: expNote.trim() || undefined,
        },
        ...prev.expenses,
      ],
    }));
    setExpAmt('');
    setExpNote('');
    setExpOpen(false);
    showToast(t.practical.expenseSaved);
  };

  const addShopItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopText.trim()) return;
    updateDB((prev) => ({
      ...prev,
      shoppingList: [
        { ...makeMeta('sh'), name: shopText.trim(), bought: false },
        ...prev.shoppingList,
      ],
    }));
    setShopText('');
    showToast(t.practical.shopAdded);
  };

  const toggleShopItem = (id: string) => {
    updateDB((prev) => ({
      ...prev,
      shoppingList: prev.shoppingList.map((i) =>
        i.id === id
          ? {
              ...i,
              bought: !i.bought,
              boughtByRole: !i.bought ? prev.activeParent.role : undefined,
              boughtByName: !i.bought ? prev.activeParent.name : undefined,
              boughtAt: !i.bought ? new Date().toISOString() : undefined,
            }
          : i
      ),
    }));
  };

  const saveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;
    updateDB((prev) => ({
      ...prev,
      events: [
        {
          ...makeMeta('ev'),
          type: evType,
          title: evTitle.trim(),
          date: evDate,
          note: evNote.trim() || undefined,
        },
        ...prev.events,
      ],
    }));
    setEvTitle('');
    setEvNote('');
    setEvOpen(false);
    showToast(t.practical.eventSaved);
  };

  const addNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    updateDB((prev) => ({
      ...prev,
      notes: [
        { ...makeMeta('nt'), date: todayISO(), text: noteText.trim() },
        ...prev.notes,
      ],
    }));
    setNoteText('');
    showToast(t.practical.noteSaved);
  };

  return (
    <div className="space-y-5">
      {/* Expenses */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{t.practical.expensesTitle}</h2>
            <p className="text-sm font-bold text-[#0E7490] mt-0.5 tabular-nums">
              {fmt(t.practical.monthTotal, { total: monthTotal.toLocaleString('fr-MA') })}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setExpDate(todayISO());
              setExpOpen(true);
            }}
            className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#0E7490] text-white font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t.practical.addExpenseBtn}</span>
          </button>
        </div>

        {pieData.length > 0 && (
          <div className="grid sm:grid-cols-2 gap-4 items-center">
            <div className="h-48 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={45}
                    outerRadius={78}
                    paddingAngle={3}
                  >
                    {pieData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => [`${v} ${t.common.dh}`, t.practical.amountTooltip]} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2 text-sm">
              {pieData.map((item) => (
                <div key={item.name} className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 font-semibold text-slate-700">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                    {item.name}
                  </span>
                  <span className="font-bold text-slate-900 tabular-nums">{item.value} {t.common.dh}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="divide-y divide-slate-100">
          {db.expenses.slice(0, 10).map((ex) => (
            <div key={ex.id} className="py-2.5 flex items-center justify-between gap-2">
              <div>
                <p className="font-bold text-sm text-slate-900">
                  {t.practical.expenseCategories[ex.category]} ·{' '}
                  <span className="text-[#0E7490] tabular-nums">{ex.amountDh} {t.common.dh}</span>
                </p>
                <p className="text-xs text-slate-500 tabular-nums">
                  {formatDateLocalized(ex.date, language)} {ex.note ? `· ${ex.note}` : ''}
                </p>
                <AuthorStamp role={ex.addedByRole} name={ex.addedByName} at={ex.addedAt} />
              </div>
              <button
                type="button"
                onClick={() =>
                  updateDB((prev) => ({
                    ...prev,
                    expenses: prev.expenses.filter((x) => x.id !== ex.id),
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
      </section>

      {/* Shared Shopping List */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-4">
        <div className="flex items-center gap-2">
          <ShoppingCart className="w-5 h-5 text-[#15803D]" />
          <h2 className="text-xl font-bold text-slate-900">{t.practical.shoppingTitle}</h2>
        </div>

        <form onSubmit={addShopItem} className="flex gap-2">
          <input
            type="text"
            value={shopText}
            onChange={(e) => setShopText(e.target.value)}
            placeholder={t.practical.shopPlaceholder}
            className={`${inputClass} flex-1`}
          />
          <button
            type="submit"
            className="min-h-[46px] px-4 rounded-2xl bg-[#15803D] text-white font-bold text-sm cursor-pointer whitespace-nowrap"
          >
            {t.practical.addBtn}
          </button>
        </form>

        <div className="divide-y divide-slate-100">
          {db.shoppingList.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-3">{t.practical.emptyShop}</p>
          ) : (
            db.shoppingList.map((item) => (
              <div key={item.id} className="py-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => toggleShopItem(item.id)}
                  className="flex items-center gap-3 flex-1 min-w-0 text-start cursor-pointer min-h-[44px]"
                >
                  {item.bought ? (
                    <CheckCircle2 className="w-6 h-6 text-[#15803D] shrink-0" />
                  ) : (
                    <Circle className="w-6 h-6 text-slate-300 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-bold truncate ${
                        item.bought ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {item.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.bought
                        ? fmt(t.common.boughtBy, {
                            who: item.boughtByRole === 'mama' ? `${t.common.mama} ❤️` : `${t.common.baba} 💙`,
                          })
                        : item.addedByRole === 'mama'
                          ? t.common.addedByMama
                          : t.common.addedByBaba}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateDB((prev) => ({
                      ...prev,
                      shoppingList: prev.shoppingList.filter((x) => x.id !== item.id),
                    }))
                  }
                  className="min-h-[44px] min-w-[44px] rounded-xl text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                  aria-label={t.common.delete}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Important Events */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#0E7490]" />
            <h2 className="text-xl font-bold text-slate-900">{t.practical.eventsTitle}</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setEvDate(todayISO());
              setEvOpen(true);
            }}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#EBF8FB] text-[#0E7490] font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.practical.addEvent}</span>
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {[...db.events]
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((ev) => {
              const diff = daysUntilDate(ev.date);
              return (
                <div key={ev.id} className="py-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {ev.title}{' '}
                      <span className="text-xs font-semibold text-[#0E7490]">
                        · {t.practical.eventTypes[ev.type]}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {formatDateLocalized(ev.date, language)} ·{' '}
                      <strong className={diff <= 3 && diff >= 0 ? 'text-amber-700' : ''}>
                        {formatDaysRemainingLocalized(diff, language)}
                      </strong>
                    </p>
                    <AuthorStamp role={ev.addedByRole} name={ev.addedByName} at={ev.addedAt} />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateDB((prev) => ({
                        ...prev,
                        events: prev.events.filter((x) => x.id !== ev.id),
                      }))
                    }
                    className="min-h-[44px] min-w-[44px] rounded-xl text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                    aria-label={t.common.delete}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
        </div>
      </section>

      {/* Free Notes */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-4">
        <h2 className="text-xl font-bold text-slate-900">{t.practical.notesTitle}</h2>
        <form onSubmit={addNote} className="space-y-2.5">
          <textarea
            rows={2}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder={t.practical.notePlaceholder}
            className={`${inputClass} resize-none`}
          />
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2 rounded-2xl bg-[#0E7490] text-white font-bold text-sm cursor-pointer"
          >
            {t.practical.saveNote}
          </button>
        </form>

        <div className="divide-y divide-slate-100">
          {db.notes.map((n) => (
            <div key={n.id} className="py-3 flex items-start justify-between gap-2">
              <div>
                <p className="text-sm text-slate-900 leading-relaxed">{n.text}</p>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <span className="text-xs text-slate-500 tabular-nums">{formatDateLocalized(n.date, language)}</span>
                  <span className="text-slate-300">·</span>
                  <AuthorStamp role={n.addedByRole} name={n.addedByName} at={n.addedAt} />
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateDB((prev) => ({
                    ...prev,
                    notes: prev.notes.filter((x) => x.id !== n.id),
                  }))
                }
                className="min-h-[40px] min-w-[40px] rounded-xl text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                aria-label={t.common.delete}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Modals */}
      <BottomSheet open={expOpen} onClose={() => setExpOpen(false)} title={t.practical.expenseModalTitle}>
        <form onSubmit={saveExpense} className="space-y-4">
          <div>
            <FieldLabel>{t.common.type}</FieldLabel>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(expenseColors) as ExpenseCategory[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setExpCat(k)}
                  className={`min-h-[44px] rounded-2xl text-sm font-bold border cursor-pointer ${
                    expCat === k
                      ? 'bg-[#EBF8FB] border-[#0E7490] text-[#0E7490]'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  {t.practical.expenseCategories[k]}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>{t.practical.amountDhLabel}</FieldLabel>
              <input type="number" step="0.5" min={1} inputMode="decimal" required value={expAmt} onChange={(e) => setExpAmt(e.target.value)} className={`${inputClass} tabular-nums`} />
            </div>
            <div>
              <FieldLabel>{t.common.date}</FieldLabel>
              <input type="date" required value={expDate} onChange={(e) => setExpDate(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div>
            <FieldLabel>{t.common.note}</FieldLabel>
            <input type="text" value={expNote} onChange={(e) => setExpNote(e.target.value)} className={inputClass} />
          </div>
          <button type="submit" className="w-full min-h-[50px] rounded-2xl bg-[#0E7490] text-white font-bold cursor-pointer">
            {t.practical.saveExpense}
          </button>
        </form>
      </BottomSheet>

      <BottomSheet open={evOpen} onClose={() => setEvOpen(false)} title={t.practical.eventModalTitle}>
        <form onSubmit={saveEvent} className="space-y-4">
          <div>
            <FieldLabel>{t.common.type}</FieldLabel>
            <div className="grid grid-cols-3 gap-2">
              {(['doctor', 'vaccine', 'birthday', 'circumcision', 'other'] as ImportantEventType[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setEvType(k)}
                  className={`min-h-[42px] rounded-2xl text-xs font-bold border cursor-pointer ${
                    evType === k
                      ? 'bg-[#EBF8FB] border-[#0E7490] text-[#0E7490]'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  {t.practical.eventTypes[k]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <FieldLabel>{t.practical.eventTitleLabel}</FieldLabel>
            <input type="text" required value={evTitle} onChange={(e) => setEvTitle(e.target.value)} className={inputClass} placeholder={t.practical.eventTitlePlaceholder} />
          </div>
          <div>
            <FieldLabel>{t.common.date}</FieldLabel>
            <input type="date" required value={evDate} onChange={(e) => setEvDate(e.target.value)} className={inputClass} />
          </div>
          <div>
            <FieldLabel>{t.common.note}</FieldLabel>
            <input type="text" value={evNote} onChange={(e) => setEvNote(e.target.value)} className={inputClass} />
          </div>
          <button type="submit" className="w-full min-h-[50px] rounded-2xl bg-[#0E7490] text-white font-bold cursor-pointer">
            {t.practical.saveEvent}
          </button>
        </form>
      </BottomSheet>
    </div>
  );
};
