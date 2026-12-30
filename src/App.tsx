import React, { useState } from 'react';
import {
  Bell,
  Clock,
  Droplets,
  HeartPulse,
  Home,
  LayoutGrid,
  Plus,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { AlertsDrawer } from './components/AlertsDrawer';
import { AssistantDrawer } from './components/AssistantDrawer';
import { LanguageSwitcher } from './components/common/LanguageSwitcher';
import { OfflineIndicator, PWAInstallButton } from './components/common/UI';
import { OnboardingModal } from './components/OnboardingModal';
import { PrintableReportModal, PrintReportKind } from './components/PrintableReports';
import { QuickAddSheet } from './components/QuickAddSheet';
import { DailyView } from './components/views/DailyView';
import { DashboardView } from './components/views/DashboardView';
import { DiapersView } from './components/views/DiapersView';
import { HealthSubTab, HealthView } from './components/views/HealthView';
import { MealsView } from './components/views/MealsView';
import { MoreSubTab, MoreView } from './components/views/MoreView';
import { fmt, getTranslations, isValidLanguage } from './i18n';
import { TIFLI_STORAGE_KEY, TifliProvider, useTifli } from './store/tifliStore';
import { AppLanguage, MainTab } from './types/tifli';

const NAV_ITEMS: { id: MainTab; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', icon: Home },
  { id: 'health', icon: HeartPulse },
  { id: 'daily', icon: Clock },
  { id: 'diapers', icon: Droplets },
  { id: 'meals', icon: Utensils },
  { id: 'more', icon: LayoutGrid },
];

const TifliShell: React.FC = () => {
  const { db, t, alerts, toastMessage, syncStatus, incomingInvites } = useTifli();
  const [activeTab, setActiveTab] = useState<MainTab>('dashboard');
  const [healthSubTab, setHealthSubTab] = useState<HealthSubTab | undefined>(undefined);
  const [moreSubTab, setMoreSubTab] = useState<MoreSubTab | undefined>(undefined);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [printKind, setPrintKind] = useState<PrintReportKind>(null);

  const navigate = (tab: MainTab, subTab?: string) => {
    setActiveTab(tab);
    if (tab === 'health' && subTab) {
      setHealthSubTab(subTab as HealthSubTab);
    }
    if (tab === 'more' && subTab) {
      setMoreSubTab(subTab as MoreSubTab);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const hasDanger = alerts.some((a) => a.severity === 'danger');

  return (
    <div className="min-h-screen bg-[#F4F7F9] text-slate-900 flex flex-col">
      {/* Compact Sticky Top Bar (56px) */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200/70 no-print">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="text-xl font-bold font-display text-[#0E7490] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.appName}
          </button>

          {/* Zone 2: Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-6" aria-label={t.nav.mainAria}>
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`py-1.5 text-sm font-bold whitespace-nowrap shrink-0 border-b-2 transition cursor-pointer ${
                    active
                      ? 'text-[#0E7490] border-[#0E7490]'
                      : 'text-slate-600 border-transparent hover:text-slate-900'
                  }`}
                >
                  {t.nav[item.id]}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Language Switcher + Install Button + Assistant + Smart Alerts Bell */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <LanguageSwitcher />
            <PWAInstallButton variant="header" />
            <button
              type="button"
              onClick={() => setAssistantOpen(true)}
              className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[#0E7490] bg-[#EBF8FB] hover:bg-[#7ED6E8]/30 transition cursor-pointer shrink-0"
              aria-label={t.assistant.buttonLabel}
              title={t.assistant.buttonLabel}
            >
              <Sparkles className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setAlertsOpen(true)}
              className="relative min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0"
              aria-label={fmt(t.header.alertsAria, { n: alerts.length })}
            >
              <Bell className="w-5 h-5" />
              {alerts.length > 0 && (
                <span
                  className={`absolute top-1.5 end-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[11px] font-bold text-white flex items-center justify-center tabular-nums ${
                    hasDanger ? 'bg-rose-600' : 'bg-amber-600'
                  }`}
                >
                  {alerts.length}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4 pb-24 lg:pb-10 no-print">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            {t.header.loggedInAs}{' '}
            <strong className="text-slate-800">
              {db.activeParent.name} {db.activeParent.role === 'mama' ? '❤️' : '💙'}
            </strong>
            <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
            <button
              type="button"
              onClick={() => navigate('more', 'family')}
              className={`font-semibold hover:underline cursor-pointer ${
                syncStatus === 'synced' ? 'text-[#15803D]' : 'text-slate-500'
              }`}
            >
              {syncStatus === 'synced'
                ? t.header.syncActive
                : syncStatus === 'syncing'
                  ? t.header.syncing
                  : t.header.familyShare}
            </button>
          </span>
          <button
            type="button"
            onClick={() => navigate('more', 'settings')}
            className="text-[#0E7490] font-semibold hover:underline cursor-pointer"
          >
            {t.header.switchAccount}
          </button>
        </div>

        {incomingInvites.length > 0 && !(activeTab === 'more' && moreSubTab === 'family') && (
          <button
            type="button"
            onClick={() => navigate('more', 'family')}
            className="mb-4 w-full text-start rounded-2xl bg-[#EBF8FB] border-2 border-[#7ED6E8] p-3.5 flex items-center justify-between gap-3 cursor-pointer"
          >
            <span className="text-sm font-bold text-[#0E7490]">
              {fmt(t.header.incomingInviteBanner, { n: incomingInvites.length })}
            </span>
            <span className="text-xs font-bold text-white bg-[#0E7490] px-3 py-1.5 rounded-xl shrink-0">
              {t.header.viewInvite}
            </span>
          </button>
        )}

        {activeTab === 'dashboard' && <DashboardView onNavigate={navigate} />}
        {activeTab === 'health' && (
          <HealthView initialSubTab={healthSubTab} onOpenPrint={(k) => setPrintKind(k)} />
        )}
        {activeTab === 'daily' && <DailyView />}
        {activeTab === 'diapers' && <DiapersView />}
        {activeTab === 'meals' && <MealsView />}
        {activeTab === 'more' && (
          <MoreView initialSubTab={moreSubTab} onOpenPrint={(k) => setPrintKind(k)} />
        )}
      </main>

      {/* Fixed Mobile Bottom Navigation (6 tabs) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/80 pb-safe no-print"
        aria-label={t.nav.bottomAria}
      >
        <div className="grid grid-cols-6 h-16 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                  active ? 'text-[#0E7490]' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.5]' : 'stroke-2'}`} />
                <span className={`text-[10px] leading-tight whitespace-nowrap ${active ? 'font-bold' : 'font-medium'}`}>
                  {t.nav[item.id]}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white text-sm font-semibold px-5 py-3 rounded-2xl shadow-xl whitespace-nowrap max-w-[92vw] truncate no-print"
        >
          {toastMessage}
        </div>
      )}

      <OfflineIndicator />

      {/* Floating Quick Add "+" Button (bottom-left) */}
      {!assistantOpen && !quickAddOpen && (
        <button
          type="button"
          onClick={() => setQuickAddOpen(true)}
          aria-label={t.quickAdd.buttonLabel}
          title={t.quickAdd.buttonLabel}
          className="fixed left-4 bottom-20 lg:left-6 lg:bottom-6 z-40 h-14 px-4 rounded-full bg-[#0E7490] text-white shadow-lg hover:bg-[#0C637A] active:scale-95 transition flex items-center justify-center gap-1.5 font-bold text-sm cursor-pointer no-print"
        >
          <Plus className="w-5 h-5" />
          <span className="hidden sm:inline">{t.quickAdd.buttonLabel}</span>
        </button>
      )}

      {/* Floating Assistant Button (bottom-right) */}
      {!assistantOpen && (
        <button
          type="button"
          onClick={() => setAssistantOpen(true)}
          aria-label={t.assistant.buttonLabel}
          title={t.assistant.buttonLabel}
          className="fixed right-4 bottom-20 lg:right-6 lg:bottom-6 z-40 w-14 h-14 rounded-full bg-white border-2 border-[#7ED6E8] shadow-lg hover:bg-[#EBF8FB] active:scale-95 transition flex items-center justify-center text-2xl cursor-pointer no-print"
        >
          <span role="img" aria-hidden="true">🤖</span>
        </button>
      )}

      <QuickAddSheet open={quickAddOpen} onClose={() => setQuickAddOpen(false)} onNavigate={navigate} />
      <AlertsDrawer open={alertsOpen} onClose={() => setAlertsOpen(false)} onNavigate={navigate} />
      <AssistantDrawer open={assistantOpen} onClose={() => setAssistantOpen(false)} />
      <PrintableReportModal kind={printKind} onClose={() => setPrintKind(null)} />
      <OnboardingModal />
    </div>
  );
};

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      let lang: AppLanguage = 'ar';
      try {
        const raw = localStorage.getItem(TIFLI_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (isValidLanguage(parsed?.language)) lang = parsed.language;
        }
      } catch {
        // ignore
      }
      const errT = getTranslations(lang);
      return (
        <div className="min-h-screen bg-[#F4F7F9] flex items-center justify-center p-6 text-center">
          <div className="bg-white rounded-3xl p-6 max-w-sm shadow-sm space-y-3">
            <h1 className="text-lg font-bold text-slate-900">{errT.errorBoundary.title}</h1>
            <p className="text-sm text-slate-600">{errT.errorBoundary.desc}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[46px] px-6 rounded-2xl bg-[#0E7490] text-white font-bold text-sm cursor-pointer"
            >
              {errT.errorBoundary.reload}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <TifliProvider>
        <TifliShell />
      </TifliProvider>
    </AppErrorBoundary>
  );
}
