import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert, SlidersHorizontal } from 'lucide-react';
import { fmt } from '../i18n';
import { useTifli } from '../store/tifliStore';
import { AlertPreferences, MainTab, SmartAlert } from '../types/tifli';
import { BottomSheet } from './common/UI';

interface AlertsDrawerProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: MainTab, subTab?: string) => void;
}

const ALERT_KEYS: (keyof AlertPreferences)[] = ['feed', 'diaper', 'medicine', 'vaccine', 'fever'];

export const AlertsDrawer: React.FC<AlertsDrawerProps> = ({ open, onClose, onNavigate }) => {
  const { db, alerts, addToShoppingQuick, updateDB, t } = useTifli();
  const [showPrefs, setShowPrefs] = useState(false);

  const prefs: AlertPreferences = {
    feed: db.alertPrefs?.feed ?? true,
    diaper: db.alertPrefs?.diaper ?? true,
    medicine: db.alertPrefs?.medicine ?? true,
    vaccine: db.alertPrefs?.vaccine ?? true,
    fever: db.alertPrefs?.fever ?? true,
  };

  const togglePref = (key: keyof AlertPreferences) => {
    updateDB((prev) => ({
      ...prev,
      alertPrefs: {
        feed: prev.alertPrefs?.feed ?? true,
        diaper: prev.alertPrefs?.diaper ?? true,
        medicine: prev.alertPrefs?.medicine ?? true,
        vaccine: prev.alertPrefs?.vaccine ?? true,
        fever: prev.alertPrefs?.fever ?? true,
        [key]: !(prev.alertPrefs?.[key] ?? true),
      },
    }));
  };

  const handleAction = (alert: SmartAlert) => {
    if (alert.actionType === 'add_diapers_shop') {
      addToShoppingQuick(t.alerts.shopDiapersName, t.alerts.shopDiapersCat);
      return;
    }
    if (alert.actionType === 'add_milk_shop') {
      addToShoppingQuick(t.alerts.shopMilkName, t.alerts.shopMilkCat);
      return;
    }
    if (alert.targetTab) {
      onNavigate(alert.targetTab, alert.targetSubTab);
      onClose();
    }
  };

  return (
    <BottomSheet open={open} onClose={onClose} title={fmt(t.alerts.title, { n: alerts.length })}>
      <div className="space-y-4">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowPrefs((v) => !v)}
            className="min-h-[38px] px-3.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-slate-200/70 transition cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{t.alerts.toggleTitle}</span>
          </button>
        </div>

        {showPrefs && (
          <div className="rounded-2xl bg-[#F4F7F9] border border-slate-200/80 p-3.5 space-y-2">
            {ALERT_KEYS.map((key) => {
              const enabled = prefs[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => togglePref(key)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-slate-100 flex items-center justify-between gap-3 cursor-pointer"
                >
                  <span className="text-xs font-bold text-slate-800">{t.alerts.prefLabels[key]}</span>
                  <span
                    className={`w-11 h-6 rounded-full p-0.5 transition flex items-center ${
                      enabled ? 'bg-[#15803D] justify-end' : 'bg-slate-300 justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {alerts.length === 0 ? (
          <div className="py-10 text-center">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#EFFBEE] text-[#15803D] flex items-center justify-center mb-3">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <p className="text-base font-bold text-slate-900">{t.alerts.allGoodTitle}</p>
            <p className="text-sm text-slate-500 mt-1">{t.alerts.allGoodDesc}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {alerts.map((a) => {
              const styles =
                a.severity === 'danger'
                  ? 'bg-rose-50 border-rose-200 text-rose-950'
                  : a.severity === 'warning'
                    ? 'bg-amber-50 border-amber-200 text-amber-950'
                    : 'bg-[#EBF8FB] border-[#7ED6E8]/60 text-slate-900';
              const iconColor =
                a.severity === 'danger'
                  ? 'text-rose-600'
                  : a.severity === 'warning'
                    ? 'text-amber-600'
                    : 'text-[#0E7490]';
              const Icon =
                a.severity === 'danger'
                  ? ShieldAlert
                  : a.severity === 'warning'
                    ? AlertTriangle
                    : Info;

              return (
                <div key={a.id} className={`rounded-2xl border p-4 ${styles}`}>
                  <div className="flex items-start gap-3">
                    <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-bold text-sm leading-snug">{a.title}</h4>
                        <span className="text-xs font-semibold shrink-0 opacity-80">
                          {a.severity === 'danger' ? t.alerts.danger : a.severity === 'warning' ? t.alerts.warning : t.alerts.info}
                        </span>
                      </div>
                      <p className="text-xs mt-1 opacity-85 leading-relaxed">{a.description}</p>
                      {a.actionLabel && (
                        <button
                          type="button"
                          onClick={() => handleAction(a)}
                          className="mt-3 min-h-[40px] px-4 py-1.5 rounded-xl bg-white text-slate-900 text-xs font-bold shadow-xs border border-slate-200/80 hover:bg-slate-50 transition cursor-pointer"
                        >
                          {a.actionLabel}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </BottomSheet>
  );
};
