import React from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { fmt } from '../i18n';
import { useTifli } from '../store/tifliStore';
import { MainTab, SmartAlert } from '../types/tifli';
import { BottomSheet } from './common/UI';

interface AlertsDrawerProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: MainTab, subTab?: string) => void;
}

export const AlertsDrawer: React.FC<AlertsDrawerProps> = ({ open, onClose, onNavigate }) => {
  const { alerts, addToShoppingQuick, t } = useTifli();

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
    </BottomSheet>
  );
};
