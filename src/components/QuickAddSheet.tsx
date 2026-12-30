import React from 'react';
import { Baby, Bath, Droplets, Gamepad2, Moon, Smile, Sun, Thermometer, Utensils } from 'lucide-react';
import { useTifli } from '../store/tifliStore';
import { DailyActivityType, MainTab } from '../types/tifli';
import { BottomSheet } from './common/UI';

interface QuickAddSheetProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: MainTab, subTab?: string) => void;
}

export const QuickAddSheet: React.FC<QuickAddSheetProps> = ({ open, onClose, onNavigate }) => {
  const { db, t, updateDB, makeMeta, showToast } = useTifli();
  const activeSleep = db.sleeps.find((s) => !s.endAt);

  const quickFeed = (amountMl: number) => {
    updateDB((prev) => ({
      ...prev,
      feeds: [
        {
          ...makeMeta('fd'),
          time: new Date().toISOString(),
          type: 'formula',
          amountMl,
        },
        ...prev.feeds,
      ],
    }));
    showToast(t.dashboard.feedSaved);
    onClose();
  };

  const quickDiaper = (type: 'wet' | 'poop' | 'both') => {
    updateDB((prev) => ({
      ...prev,
      diapers: [
        {
          ...makeMeta('dp'),
          time: new Date().toISOString(),
          type,
          color: type === 'wet' ? 'yellow' : 'brown',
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
    showToast(t.dashboard.diaperSavedStock);
    onClose();
  };

  const toggleSleep = () => {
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
        sleeps: [{ ...makeMeta('sl'), startAt: new Date().toISOString() }, ...prev.sleeps],
      }));
      showToast(t.dashboard.sleepStartedToast);
    }
    onClose();
  };

  const quickActivity = (type: DailyActivityType) => {
    updateDB((prev) => ({
      ...prev,
      activities: [
        { ...makeMeta('act'), time: new Date().toISOString(), type },
        ...(prev.activities ?? []),
      ],
    }));
    showToast(t.daily.activitySaved);
    onClose();
  };

  const go = (tab: MainTab, subTab?: string) => {
    onNavigate(tab, subTab);
    onClose();
  };

  return (
    <BottomSheet open={open} onClose={onClose} title={t.quickAdd.title}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => quickFeed(150)}
            className="min-h-[58px] rounded-2xl bg-[#EBF8FB] border border-[#7ED6E8] text-[#0E7490] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Baby className="w-5 h-5" />
            <span>{t.quickAdd.feed150}</span>
          </button>

          <button
            type="button"
            onClick={toggleSleep}
            className="min-h-[58px] rounded-2xl bg-slate-100 border border-slate-200 text-slate-800 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            {activeSleep ? <Sun className="w-5 h-5 text-amber-600" /> : <Moon className="w-5 h-5 text-[#0E7490]" />}
            <span>{activeSleep ? t.dashboard.wakeNowBtn : t.dashboard.addSleepBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => quickDiaper('wet')}
            className="min-h-[54px] rounded-2xl bg-[#EBF8FB] text-[#0E7490] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Droplets className="w-4 h-4" />
            <span>{t.diapers.wetBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => quickDiaper('poop')}
            className="min-h-[54px] rounded-2xl bg-[#EFFBEE] text-[#15803D] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Droplets className="w-4 h-4" />
            <span>{t.diapers.poopBtn}</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => quickActivity('bath')}
            className="min-h-[54px] rounded-2xl bg-white border border-slate-200 text-slate-800 font-bold text-xs flex flex-col items-center justify-center gap-1 hover:border-[#7ED6E8] cursor-pointer"
          >
            <Bath className="w-4 h-4 text-[#0E7490]" />
            <span>{t.daily.bath}</span>
          </button>
          <button
            type="button"
            onClick={() => quickActivity('play')}
            className="min-h-[54px] rounded-2xl bg-white border border-slate-200 text-slate-800 font-bold text-xs flex flex-col items-center justify-center gap-1 hover:border-[#7ED6E8] cursor-pointer"
          >
            <Gamepad2 className="w-4 h-4 text-[#15803D]" />
            <span>{t.daily.play}</span>
          </button>
          <button
            type="button"
            onClick={() => quickActivity('laugh')}
            className="min-h-[54px] rounded-2xl bg-white border border-slate-200 text-slate-800 font-bold text-xs flex flex-col items-center justify-center gap-1 hover:border-[#7ED6E8] cursor-pointer"
          >
            <Smile className="w-4 h-4 text-amber-500" />
            <span>{t.daily.laugh}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => go('health', 'fever')}
            className="min-h-[48px] rounded-2xl bg-rose-50 text-rose-700 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Thermometer className="w-4 h-4" />
            <span>{t.dashboard.addFeverBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => go('meals')}
            className="min-h-[48px] rounded-2xl bg-[#EFFBEE] text-[#15803D] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Utensils className="w-4 h-4" />
            <span>{t.nav.meals}</span>
          </button>
        </div>
      </div>
    </BottomSheet>
  );
};
