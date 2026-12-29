import React, { useEffect, useState } from 'react';
import { Cloud, CloudOff, LogIn, LogOut, RefreshCw, Trash2, UserPlus } from 'lucide-react';
import { useTifli } from '../../../store/tifliStore';
import { formatTimeHM } from '../../../utils/dateUtils';
import { fmt } from '../../../i18n';
import { FieldLabel, inputClass } from '../../common/UI';

export const FamilySyncCard: React.FC = () => {
  const {
    t,
    firebaseUser,
    familyId,
    syncStatus,
    syncError,
    lastSyncedAt,
    isFamilyOwner,
    allowedEmails,
    signInWithGoogle,
    signOutFirebase,
    connectOrCreateFamily,
    addPartnerEmail,
    removePartnerEmail,
    syncNow,
  } = useTifli();

  const [codeInput, setCodeInput] = useState(familyId);
  const [partnerEmail, setPartnerEmail] = useState('');

  useEffect(() => {
    setCodeInput(familyId);
  }, [familyId]);

  const statusLabel: Record<typeof syncStatus, { text: string; color: string }> = {
    offline_local: { text: t.sync.offlineLocal, color: 'text-slate-600' },
    connecting: { text: t.sync.connecting, color: 'text-[#0E7490]' },
    syncing: { text: t.sync.syncing, color: 'text-[#0E7490]' },
    synced: { text: t.sync.synced, color: 'text-[#15803D]' },
    need_invite: { text: t.sync.needInvite, color: 'text-amber-700' },
    error: { text: t.sync.error, color: 'text-rose-600' },
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    await connectOrCreateFamily(codeInput);
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerEmail.trim()) return;
    await addPartnerEmail(partnerEmail);
    setPartnerEmail('');
  };

  return (
    <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {firebaseUser ? (
            <Cloud className="w-5 h-5 text-[#0E7490] shrink-0" />
          ) : (
            <CloudOff className="w-5 h-5 text-slate-400 shrink-0" />
          )}
          <div>
            <h2 className="text-lg font-bold text-slate-900">{t.sync.title}</h2>
            <p className={`text-xs font-semibold mt-0.5 ${statusLabel[syncStatus].color}`}>
              {statusLabel[syncStatus].text}
              {lastSyncedAt && syncStatus === 'synced' && (
                <span className="text-slate-400 font-normal tabular-nums ms-1.5">
                  {fmt(t.sync.lastSync, { t: formatTimeHM(new Date(lastSyncedAt).toISOString()) })}
                </span>
              )}
            </p>
          </div>
        </div>
      </div>

      {syncError && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 text-xs font-semibold text-amber-900 leading-relaxed">
          {syncError}
        </div>
      )}

      {!firebaseUser ? (
        <div className="space-y-3">
          <p className="text-xs text-slate-600 leading-relaxed">{t.sync.introText}</p>
          <button
            type="button"
            onClick={signInWithGoogle}
            className="w-full min-h-[48px] rounded-2xl bg-[#0E7490] text-white font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#0C637A] transition cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>{t.sync.signInGoogle}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-100">
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate">
                {firebaseUser.displayName || t.sync.googleAccount}
              </p>
              <p className="text-xs text-slate-500 truncate">{firebaseUser.email}</p>
            </div>
            <button
              type="button"
              onClick={signOutFirebase}
              className="min-h-[40px] px-3 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t.sync.signOut}</span>
            </button>
          </div>

          <form onSubmit={handleConnect} className="space-y-2.5">
            <FieldLabel>{t.sync.familyCodeLabel}</FieldLabel>
            <div className="flex gap-2">
              <input
                type="text"
                dir="ltr"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="famille-amir-2025"
                className={`${inputClass} flex-1 font-mono text-left`}
              />
              <button
                type="submit"
                className="min-h-[46px] px-4 rounded-2xl bg-[#0E7490] text-white font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                {t.sync.connectCreate}
              </button>
            </div>
          </form>

          <button
            type="button"
            onClick={syncNow}
            className="w-full min-h-[46px] rounded-2xl bg-[#EFFBEE] text-[#15803D] font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#A8E6A3]/45 transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
            <span>{t.sync.syncNow}</span>
          </button>

          {isFamilyOwner && (
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{t.sync.invitePartnerTitle}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{t.sync.invitePartnerDesc}</p>
              </div>
              <form onSubmit={handleInvite} className="flex gap-2">
                <input
                  type="email"
                  dir="ltr"
                  value={partnerEmail}
                  onChange={(e) => setPartnerEmail(e.target.value)}
                  placeholder="partner@gmail.com"
                  className={`${inputClass} flex-1 text-left`}
                />
                <button
                  type="submit"
                  className="min-h-[46px] px-4 rounded-2xl bg-slate-900 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{t.sync.addBtn}</span>
                </button>
              </form>

              {allowedEmails.length > 0 && (
                <div className="divide-y divide-slate-100">
                  {allowedEmails.map((em) => (
                    <div key={em} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <span dir="ltr" className="font-semibold text-slate-700 truncate">
                        {em}
                      </span>
                      <button
                        type="button"
                        onClick={() => removePartnerEmail(em)}
                        className="min-h-[38px] min-w-[38px] rounded-xl text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                        aria-label={t.common.delete}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <p className="text-[11px] text-slate-400 leading-relaxed">{t.sync.photosLocalNote}</p>
        </div>
      )}
    </section>
  );
};
