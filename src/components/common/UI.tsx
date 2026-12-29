import React, { useRef, useState } from 'react';
import { Camera, Download, WifiOff, X } from 'lucide-react';
import { ParentRole } from '../../types/tifli';
import { fileToCompressedDataUrl, formatTimeHM } from '../../utils/dateUtils';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';
import { useTifli } from '../../store/tifliStore';

export const AuthorStamp: React.FC<{
  role?: ParentRole;
  name?: string;
  at?: string;
  className?: string;
}> = ({ role, at, className = '' }) => {
  const { t } = useTifli();
  if (!role) return null;
  const label = role === 'mama' ? t.common.addedByMama : t.common.addedByBaba;
  const time = at ? formatTimeHM(at) : '';
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs text-slate-500 tabular-nums ${className}`}>
      <span>{label}</span>
      {time && (
        <>
          <span aria-hidden="true">·</span>
          <span>{time}</span>
        </>
      )}
    </span>
  );
};

export const BottomSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, children }) => {
  const { t } = useTifli();
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-xs p-0 sm:p-4 no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden pt-3 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-200" />
        </div>
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h3 className="text-lg font-bold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 active:scale-95 transition cursor-pointer"
            aria-label={t.common.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 pb-8">{children}</div>
      </div>
    </div>
  );
};

export const PhotoUploader: React.FC<{
  value?: string;
  onChange: (dataUrl: string) => void;
  label?: string;
  circular?: boolean;
}> = ({ value, onChange, label, circular = false }) => {
  const { t } = useTifli();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const dataUrl = await fileToCompressedDataUrl(file, 720, 0.72);
      onChange(dataUrl);
    } catch {
      setError(t.common.photoReadError);
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        {value ? (
          <img
            src={value}
            alt={t.common.uploadedPhotoAlt}
            referrerPolicy="no-referrer"
            className={`object-cover bg-slate-100 border border-slate-200 ${
              circular ? 'w-16 h-16 rounded-full' : 'w-20 h-20 rounded-2xl'
            }`}
          />
        ) : (
          <div
            className={`bg-[#EBF8FB] text-[#0E7490] flex items-center justify-center ${
              circular ? 'w-16 h-16 rounded-full' : 'w-20 h-20 rounded-2xl'
            }`}
          >
            <Camera className="w-6 h-6" />
          </div>
        )}
        <div className="flex flex-col gap-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#EBF8FB] text-[#0E7490] font-semibold text-sm hover:bg-[#7ED6E8]/35 transition cursor-pointer whitespace-nowrap"
          >
            {busy ? t.common.loading : value ? t.common.changePhoto : label || t.common.uploadPhoto}
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="text-xs text-rose-600 text-start hover:underline cursor-pointer"
            >
              {t.common.deletePhoto}
            </button>
          )}
        </div>
      </div>
      {error && <p className="text-xs text-rose-600">{error}</p>}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFile}
      />
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="bg-white rounded-3xl p-8 text-center border border-slate-100">
    <p className="text-base font-bold text-slate-800">{title}</p>
    <p className="text-sm text-slate-500 mt-1.5">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 min-h-[44px] px-5 py-2.5 rounded-2xl bg-[#0E7490] text-white font-semibold text-sm hover:bg-[#0C637A] transition cursor-pointer"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { t } = useTifli();
  if (isOnline) return null;
  return (
    <div className="fixed bottom-20 start-4 z-40 flex items-center gap-2 rounded-2xl bg-amber-600 text-white px-3.5 py-2 text-xs font-semibold shadow-lg no-print">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>{t.common.offlineBadge}</span>
    </div>
  );
};

export const PWAInstallButton: React.FC<{
  compact?: boolean;
  variant?: 'default' | 'header';
}> = ({ compact = false, variant = 'default' }) => {
  const { t } = useTifli();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Never show when already installed in standalone mode
  if (isInstalled) return null;

  const isHeader = variant === 'header';

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const buttonLabel = isHeader
    ? t.pwa.headerButton
    : isInstallable
      ? t.pwa.installApp
      : isIOS
        ? t.pwa.addToHome
        : t.pwa.installTifli;

  const buttonClass = isHeader
    ? 'min-h-[42px] px-2.5 sm:px-4 py-1.5 rounded-2xl bg-[#7ED6E8]/30 hover:bg-[#7ED6E8]/50 border border-[#7ED6E8] text-[#0E7490] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0'
    : isInstallable
      ? `flex items-center justify-center gap-2 rounded-2xl bg-[#0E7490] text-white font-semibold hover:bg-[#0C637A] transition cursor-pointer whitespace-nowrap ${
          compact ? 'min-h-[40px] px-3 py-1.5 text-xs' : 'min-h-[48px] px-5 py-2.5 text-sm w-full'
        }`
      : `flex items-center justify-center gap-2 rounded-2xl bg-[#EBF8FB] text-[#0E7490] font-semibold hover:bg-[#7ED6E8]/35 transition cursor-pointer whitespace-nowrap ${
          compact ? 'min-h-[40px] px-3 py-1.5 text-xs' : 'min-h-[48px] px-5 py-2.5 text-sm w-full'
        }`;

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        {!isHeader && <Download className="w-4 h-4 shrink-0" />}
        <span>{buttonLabel}</span>
      </button>

      <BottomSheet
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title={isIOS ? t.pwa.addToHome : t.pwa.installTifli}
      >
        <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#EBF8FB]">
            <img
              src="/pwa-192x192.png"
              alt={t.appName}
              className="w-12 h-12 rounded-2xl shrink-0"
            />
            <div>
              <p className="font-bold text-slate-900">{t.appName} - Tifli 👶</p>
              <p className="text-xs text-[#0E7490]">{t.pwa.subtitle}</p>
            </div>
          </div>

          {isIOS ? (
            <div className="space-y-2">
              <p className="font-bold text-slate-900">{t.pwa.iosTitle}</p>
              <p>{t.pwa.iosStep1}</p>
              <p>{t.pwa.iosStep2}</p>
              <p>{t.pwa.iosStep3}</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-3 rounded-2xl bg-[#EFFBEE]">
                <p className="font-bold text-[#15803D]">{t.pwa.androidTitle}</p>
                <p className="text-xs mt-1">{t.pwa.androidStep}</p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <p className="font-bold text-slate-900">{t.pwa.pcTitle}</p>
                <p className="text-xs mt-1">{t.pwa.pcStep}</p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="w-full min-h-[48px] rounded-2xl bg-[#0E7490] text-white font-bold cursor-pointer"
          >
            {t.common.understood}
          </button>
        </div>
      </BottomSheet>
    </>
  );
};

export const FieldLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <label className="block text-sm font-semibold text-slate-700 mb-1.5">{children}</label>
);

export const inputClass =
  'w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#7ED6E8] focus:border-[#0E7490] transition';
