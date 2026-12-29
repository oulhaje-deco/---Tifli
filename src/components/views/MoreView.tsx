import React, { useEffect, useState } from 'react';
import { useTifli } from '../../store/tifliStore';
import { PrintReportKind } from '../PrintableReports';
import { FamilySection } from './more/FamilySection';
import { MilestonesSection } from './more/MilestonesSection';
import { PracticalSection } from './more/PracticalSection';
import { SettingsSection } from './more/SettingsSection';

export type MoreSubTab = 'milestones' | 'practical' | 'family' | 'settings';

export const MoreView: React.FC<{
  initialSubTab?: MoreSubTab;
  onOpenPrint: (kind: PrintReportKind) => void;
}> = ({ initialSubTab, onOpenPrint }) => {
  const { t } = useTifli();
  const [subTab, setSubTab] = useState<MoreSubTab>(initialSubTab || 'milestones');

  useEffect(() => {
    if (initialSubTab) setSubTab(initialSubTab);
  }, [initialSubTab]);

  const tabs: { id: MoreSubTab; label: string }[] = [
    { id: 'milestones', label: t.more.subMilestones },
    { id: 'practical', label: t.more.subPractical },
    { id: 'family', label: t.more.subFamily },
    { id: 'settings', label: t.more.subSettings },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-white p-1.5 rounded-2xl border border-slate-100 shadow-xs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
              subTab === tab.id
                ? 'bg-[#0E7490] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {subTab === 'milestones' && <MilestonesSection />}
      {subTab === 'practical' && <PracticalSection />}
      {subTab === 'family' && <FamilySection onOpenPrint={onOpenPrint} />}
      {subTab === 'settings' && <SettingsSection />}
    </div>
  );
};
