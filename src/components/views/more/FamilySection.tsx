import React, { useMemo, useState } from 'react';
import { Bell, Check, Contact, Copy, FileText, Images, Link2, LogIn, MessageCircle, Send, Trash2, Users } from 'lucide-react';
import { useTifli } from '../../../store/tifliStore';
import { FamilyMemberRole } from '../../../types/tifli';
import {
  calculateAgeLocalized,
  fmt,
  formatDateLocalized,
  translateMilestoneLabel,
} from '../../../i18n';
import { FieldLabel, inputClass } from '../../common/UI';
import { PrintReportKind } from '../../PrintableReports';

export const FamilySection: React.FC<{
  onOpenPrint: (kind: PrintReportKind) => void;
}> = ({ onOpenPrint }) => {
  const {
    db,
    language,
    t,
    firebaseUser,
    familyId,
    isFamilyOwner,
    outgoingInvites,
    incomingInvites,
    signInWithGoogle,
    sendFamilyInvite,
    revokeOrRemoveInvite,
    acceptIncomingInvite,
    rejectIncomingInvite,
    showToast,
  } = useTifli();

  const [inviteTo, setInviteTo] = useState('');
  const [inviteRole, setInviteRole] = useState<FamilyMemberRole>('mama');
  const [sending, setSending] = useState(false);
  const [inviteErr, setInviteErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [viewer, setViewer] = useState<{ photo: string; caption: string } | null>(null);

  const inviteUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}/?invite=${encodeURIComponent(familyId)}`;
  }, [familyId]);

  const whatsappShareUrl = useMemo(() => {
    const msg = fmt(t.family.whatsappMessage, {
      baby: db.baby.name,
      code: familyId,
      link: inviteUrl,
    });
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }, [db.baby.name, familyId, inviteUrl, t.family.whatsappMessage]);

  // Strictly photos ONLY — ZERO medical info shown in the family album!
  const familyPhotos = useMemo(() => {
    const items: { id: string; photo: string; date: string; caption: string }[] = [];
    db.memories.forEach((m) => {
      if (m.photo) {
        items.push({ id: m.id, photo: m.photo, date: m.date, caption: m.description });
      }
    });
    db.milestones.forEach((ms) => {
      if (ms.photo && ms.date) {
        items.push({
          id: ms.id,
          photo: ms.photo,
          date: ms.date,
          caption: fmt(t.milestones.firstsModalTitle, {
            label: translateMilestoneLabel(ms.key, ms.label, t),
          }),
        });
      }
    });
    return items.sort((a, b) => b.date.localeCompare(a.date));
  }, [db.memories, db.milestones, t]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(familyId);
      setCopied(true);
      showToast(t.family.codeCopiedToast);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(`${t.family.familyCodeLabel} ${familyId}`);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setLinkCopied(true);
      showToast(t.family.linkCopiedToast);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      showToast(inviteUrl);
    }
  };

  const handlePickContact = async () => {
    const nav = navigator as Navigator & {
      contacts?: {
        select: (props: string[], opts?: { multiple?: boolean }) => Promise<Array<{ tel?: string[]; email?: string[] }>>;
      };
    };
    if (!nav.contacts || typeof nav.contacts.select !== 'function') {
      showToast(t.family.contactsNotSupported);
      return;
    }
    try {
      const picked = await nav.contacts.select(['tel', 'email'], { multiple: false });
      const first = picked?.[0];
      const value = first?.tel?.[0] || first?.email?.[0] || '';
      if (value) {
        setInviteTo(value);
      }
    } catch {
      // User dismissed or cancelled picker
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteErr(null);
    setSending(true);
    const res = await sendFamilyInvite(inviteTo, inviteRole);
    setSending(false);
    if (res.ok) {
      setInviteTo('');
    } else if (res.error) {
      setInviteErr(res.error);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Users className="w-5 h-5 text-[#0E7490]" />
        <h2 className="text-xl font-bold text-slate-900">{t.family.title}</h2>
      </div>

      {/* My Account Card */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-2.5">
        <p className="text-sm font-bold text-slate-900">{t.family.myAccount}</p>
        <p className="text-sm text-slate-700">
          {t.family.youAre}{' '}
          <strong className="text-[#0E7490]">
            {db.activeParent.name} {db.activeParent.role === 'mama' ? '❤️' : '💙'}
          </strong>
          {firebaseUser?.email && (
            <span dir="ltr" className="text-slate-500 ms-1.5">
              - {firebaseUser.email}
            </span>
          )}
        </p>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <p className="text-sm text-slate-700">
            {t.family.familyCodeLabel}{' '}
            <strong dir="ltr" className="font-mono text-slate-900 bg-slate-100 px-2 py-0.5 rounded-lg">
              {familyId}
            </strong>
          </p>
          <button
            type="button"
            onClick={handleCopyCode}
            className="min-h-[38px] px-3 rounded-xl bg-[#EBF8FB] text-[#0E7490] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? t.family.copied : t.family.copyCode}</span>
          </button>
        </div>

        {!firebaseUser && (
          <button
            type="button"
            onClick={signInWithGoogle}
            className="mt-2 w-full min-h-[46px] rounded-2xl bg-[#0E7490] text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>{t.family.signInToInvite}</span>
          </button>
        )}
      </section>

      {/* Incoming Invitations */}
      {incomingInvites.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#0E7490]" />
            <span>{fmt(t.family.incomingTitle, { n: incomingInvites.length })}</span>
          </h3>
          {incomingInvites.map((inv) => (
            <div
              key={inv.id}
              className="bg-white rounded-3xl p-5 border-2 border-[#7ED6E8] shadow-xs space-y-3"
            >
              <p className="text-base font-bold text-slate-900">
                {fmt(t.family.wantsToShare, {
                  sender: `${inv.senderName} ${inv.senderRole === 'mama' ? '❤️' : '💙'}`,
                  baby: inv.babyName,
                })}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {fmt(t.family.yourRoleDesc, { role: t.family.roles[inv.role]?.label || '' })}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => acceptIncomingInvite(inv)}
                  className="min-h-[46px] rounded-2xl bg-[#0E7490] text-white font-bold text-sm cursor-pointer"
                >
                  {t.family.acceptBtn}
                </button>
                <button
                  type="button"
                  onClick={() => rejectIncomingInvite(inv)}
                  className="min-h-[46px] rounded-2xl bg-slate-100 text-slate-700 font-bold text-sm cursor-pointer"
                >
                  {t.family.rejectBtn}
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Invite New Person */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-4">
        <h3 className="text-base font-bold text-slate-900">
          {fmt(t.family.inviteCardTitle, { baby: db.baby.name })}
        </h3>

        <form onSubmit={handleSendInvite} className="space-y-3.5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <FieldLabel>{t.family.contactLabel}</FieldLabel>
              <button
                type="button"
                onClick={handlePickContact}
                className="min-h-[34px] px-2.5 rounded-xl bg-[#EBF8FB] text-[#0E7490] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Contact className="w-3.5 h-3.5" />
                <span>{t.family.pickContactBtn}</span>
              </button>
            </div>
            <input
              type="text"
              dir="ltr"
              required
              value={inviteTo}
              onChange={(e) => setInviteTo(e.target.value)}
              placeholder={t.family.contactPlaceholder}
              className={`${inputClass} text-left`}
            />
          </div>

          <div>
            <FieldLabel>{t.family.whoIsLabel}</FieldLabel>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as FamilyMemberRole)}
              className={inputClass}
            >
              <option value="mama">{t.family.roles.mama.description}</option>
              <option value="baba">{t.family.roles.baba.description}</option>
              <option value="grandmother">{t.family.roles.grandmother.description}</option>
              <option value="aunt">{t.family.roles.aunt.description}</option>
              <option value="doctor">{t.family.roles.doctor.description}</option>
            </select>
          </div>

          {inviteErr && (
            <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5">
              {inviteErr}
            </p>
          )}

          <button
            type="submit"
            disabled={sending || !firebaseUser}
            className="w-full min-h-[48px] rounded-2xl bg-[#0E7490] text-white font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#0C637A] disabled:opacity-50 transition cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{sending ? t.family.sending : t.family.sendInviteBtn}</span>
          </button>

          {/* Share Invite Link + WhatsApp */}
          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={handleCopyLink}
              className="min-h-[44px] rounded-2xl bg-[#F4F7F9] border border-slate-200 text-slate-800 font-bold text-xs inline-flex items-center justify-center gap-1.5 hover:border-[#7ED6E8] cursor-pointer"
            >
              {linkCopied ? <Check className="w-4 h-4 text-[#15803D]" /> : <Link2 className="w-4 h-4 text-[#0E7490]" />}
              <span>{linkCopied ? t.family.copied : t.family.copyLinkBtn}</span>
            </button>
            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] rounded-2xl bg-[#EFFBEE] border border-[#A8E6A3] text-[#15803D] font-bold text-xs inline-flex items-center justify-center gap-1.5 hover:bg-[#A8E6A3]/40 transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{t.family.shareWhatsappBtn}</span>
            </a>
          </div>

          <p className="text-xs text-slate-500">{t.family.inviteHint}</p>
        </form>
      </section>

      {/* People Following With You */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-3">
        <h3 className="text-base font-bold text-slate-900">{t.family.membersTitle}</h3>

        {!firebaseUser ? (
          <p className="text-xs text-slate-500 py-2">{t.family.signInToSeeMembers}</p>
        ) : outgoingInvites.length === 0 ? (
          <p className="text-xs text-slate-500 py-2">{t.family.noInvitesYet}</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {outgoingInvites.map((inv) => {
              const roleInfo = t.family.roles[inv.role] || t.family.roles.mama;
              const statusText =
                inv.status === 'accepted'
                  ? t.family.statusAcceptedLong
                  : inv.status === 'rejected'
                    ? t.family.statusRejectedLong
                    : t.family.statusPendingLong;
              const statusStyle =
                inv.status === 'accepted'
                  ? 'bg-[#EFFBEE] text-[#15803D]'
                  : inv.status === 'rejected'
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-amber-50 text-amber-800';

              return (
                <div key={inv.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900">{roleInfo.label}</p>
                    <p dir="ltr" className="text-xs text-slate-500 truncate text-start">
                      {inv.targetContact}
                    </p>
                    <p className="text-xs mt-1 flex items-center gap-2">
                      <span className={`font-bold px-2 py-0.5 rounded-lg ${statusStyle}`}>
                        {inv.status === 'pending'
                          ? t.family.statusPending
                          : inv.status === 'accepted'
                            ? t.family.statusAccepted
                            : t.family.statusRejected}
                      </span>
                      <span className="text-slate-500">{statusText}</span>
                    </p>
                  </div>

                  {isFamilyOwner && (
                    <button
                      type="button"
                      onClick={() => revokeOrRemoveInvite(inv)}
                      className="min-h-[42px] px-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.family.removeBtn}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Doctor PDF Report Card */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-slate-900">{t.family.doctorPdfTitle}</h3>
          <p className="text-xs text-slate-600 mt-1">{t.family.doctorPdfDesc}</p>
        </div>
        <button
          type="button"
          onClick={() => onOpenPrint('doctor')}
          className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#0E7490] text-white font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#0C637A] transition cursor-pointer whitespace-nowrap shrink-0"
        >
          <FileText className="w-4 h-4" />
          <span>{t.family.doctorPdfBtn}</span>
        </button>
      </section>

      {/* Private Family Photo Album (Photos ONLY, NO medical data) */}
      <section className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-4">
        <div className="flex items-center gap-2">
          <Images className="w-5 h-5 text-[#15803D]" />
          <div>
            <h3 className="text-lg font-bold text-slate-900">{t.family.albumTitle}</h3>
            <p className="text-xs text-slate-500">{t.family.albumDesc}</p>
          </div>
        </div>

        {familyPhotos.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-8">{t.family.noPhotos}</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {familyPhotos.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setViewer({ photo: item.photo, caption: item.caption })}
                className="text-start rounded-2xl overflow-hidden bg-slate-50 border border-slate-100 cursor-pointer hover:border-[#7ED6E8] transition"
              >
                <img
                  src={item.photo}
                  alt={item.caption}
                  referrerPolicy="no-referrer"
                  className="w-full aspect-square object-cover"
                />
                <div className="p-2.5">
                  <p className="text-xs font-bold text-slate-900 truncate">{item.caption}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    {formatDateLocalized(item.date, language)} ·{' '}
                    {calculateAgeLocalized(db.baby.birthDate, language, item.date).label}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {viewer && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex flex-col items-center justify-center p-4 gap-3"
          onClick={() => setViewer(null)}
        >
          <img
            src={viewer.photo}
            alt={viewer.caption}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[80vh] rounded-2xl object-contain"
          />
          <p className="text-white text-sm font-bold text-center">{viewer.caption}</p>
        </div>
      )}
    </div>
  );
};
