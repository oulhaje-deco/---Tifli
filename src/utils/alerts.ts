import { fmt, formatDaysRemainingLocalized, getTranslations, translateVaccine } from '../i18n';
import { AppLanguage, SmartAlert, TifliDB } from '../types/tifli';
import { daysUntilDate, getVaccineExpectedDate, hoursSince } from './dateUtils';

export function computeSmartAlerts(db: TifliDB, lang: AppLanguage = 'ar'): SmartAlert[] {
  const t = getTranslations(lang);
  const alerts: SmartAlert[] = [];
  const prefs = {
    feed: db.alertPrefs?.feed ?? true,
    diaper: db.alertPrefs?.diaper ?? true,
    medicine: db.alertPrefs?.medicine ?? true,
    vaccine: db.alertPrefs?.vaccine ?? true,
    fever: db.alertPrefs?.fever ?? true,
  };

  // 1. Danger diaper in last 24h (green or watery)
  if (prefs.diaper) {
    const latestDangerDiaper = [...db.diapers]
      .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
      .find(
        (d) =>
          hoursSince(d.time) <= 24 &&
          (d.color === 'green' || d.consistency === 'watery' || d.status === 'issue')
      );

    if (latestDangerDiaper) {
      alerts.push({
        id: `diaper-danger-${latestDangerDiaper.id}`,
        severity: 'danger',
        title: t.alerts.diaperDangerTitle,
        description:
          latestDangerDiaper.color === 'green'
            ? t.alerts.diaperDangerGreen
            : latestDangerDiaper.consistency === 'watery'
              ? t.alerts.diaperDangerWatery
              : t.alerts.diaperDangerIssue,
        actionLabel: t.alerts.viewDiapers,
        actionType: 'nav',
        targetTab: 'diapers',
      });
    }
  }

  // 2. High fever in last 24h (> 38.5)
  if (prefs.fever) {
    const latestHighFever = [...db.fevers]
      .sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime())
      .find((f) => hoursSince(f.dateTime) <= 24 && f.tempC >= 38.5);
    if (latestHighFever) {
      alerts.push({
        id: `fever-${latestHighFever.id}`,
        severity: 'danger',
        title: fmt(t.alerts.highFeverTitle, { temp: latestHighFever.tempC.toFixed(1) }),
        description: t.alerts.highFeverDesc,
        actionLabel: t.alerts.logFever,
        actionType: 'nav',
        targetTab: 'health',
        targetSubTab: 'fever',
      });
    }
  }

  // 3. Medicines due / overdue
  if (prefs.medicine) {
    const now = Date.now();
    db.medicines
      .filter((m) => m.active)
      .forEach((m) => {
        if (m.nextDueAt) {
          const diffMin = (new Date(m.nextDueAt).getTime() - now) / 60000;
          if (diffMin <= 30) {
            alerts.push({
              id: `med-${m.id}`,
              severity: diffMin < 0 ? 'danger' : 'warning',
              title:
                diffMin < 0
                  ? fmt(t.alerts.medOverdueTitle, { name: m.name })
                  : fmt(t.alerts.medSoonTitle, { name: m.name }),
              description: fmt(t.alerts.medDesc, { dose: m.dose, h: m.intervalHours }),
              actionLabel: t.alerts.medAndDoctor,
              actionType: 'nav',
              targetTab: 'health',
              targetSubTab: 'doctor',
            });
          }
        }
      });
  }

  // 4. Vaccines overdue or within 3 days
  if (prefs.vaccine) {
    db.vaccines
      .filter((v) => !v.done)
      .forEach((v) => {
        const vt = translateVaccine(v, t);
        const expected = getVaccineExpectedDate(db.baby.birthDate, v);
        const diff = daysUntilDate(expected);
        if (diff < 0) {
          alerts.push({
            id: `vac-overdue-${v.id}`,
            severity: 'danger',
            title: fmt(t.alerts.vacOverdueTitle, { stage: vt.stageLabel }),
            description: `${vt.name} — ${formatDaysRemainingLocalized(diff, lang)}`,
            actionLabel: t.alerts.vacSchedule,
            actionType: 'nav',
            targetTab: 'health',
            targetSubTab: 'vaccines',
          });
        } else if (diff <= 3) {
          alerts.push({
            id: `vac-soon-${v.id}`,
            severity: 'warning',
            title: fmt(t.alerts.vacSoonTitle, { stage: vt.stageLabel }),
            description: `${vt.name} — ${formatDaysRemainingLocalized(diff, lang)}`,
            actionLabel: t.alerts.viewVaccine,
            actionType: 'nav',
            targetTab: 'health',
            targetSubTab: 'vaccines',
          });
        }
      });
  }

  // 5. > 3 hours without feeding
  if (prefs.feed && db.feeds.length > 0) {
    const latestFeed = [...db.feeds].sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())[0];
    const hFeed = hoursSince(latestFeed.time);
    if (hFeed >= 3) {
      alerts.push({
        id: 'feed-overdue',
        severity: 'warning',
        title: fmt(t.alerts.feedOverdueTitle, { h: Math.floor(hFeed) }),
        description: t.alerts.feedOverdueDesc,
        actionLabel: t.alerts.addFeed,
        actionType: 'nav',
        targetTab: 'daily',
      });
    }
  }

  // 6. > 4 hours without diaper change
  if (prefs.diaper && db.diapers.length > 0) {
    const latestDiaper = [...db.diapers].sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())[0];
    const hDiaper = hoursSince(latestDiaper.time);
    if (hDiaper >= 4) {
      alerts.push({
        id: 'diaper-overdue',
        severity: 'warning',
        title: fmt(t.alerts.diaperOverdueTitle, { h: Math.floor(hDiaper) }),
        description: t.alerts.diaperOverdueDesc,
        actionLabel: t.alerts.changeDiaper,
        actionType: 'nav',
        targetTab: 'diapers',
      });
    }
  }

  // 7. Low diaper stock
  if (db.diaperStock.remaining <= db.diaperStock.lowThreshold) {
    const alreadyInList = db.shoppingList.some(
      (i) => !i.bought && (i.name.includes('حفاظات') || i.category === 'حفاظات' || i.name.toLowerCase().includes('couche') || i.name.toLowerCase().includes('diaper') || i.name.toLowerCase().includes('pañal') || i.name.toLowerCase().includes('luier') || i.name.toLowerCase().includes('windel') || i.name.toLowerCase().includes('pannolin'))
    );
    alerts.push({
      id: 'stock-diapers',
      severity: db.diaperStock.remaining <= 5 ? 'danger' : 'warning',
      title:
        db.diaperStock.remaining <= 0
          ? t.alerts.diaperStockEmpty
          : fmt(t.alerts.diaperStockLow, { n: db.diaperStock.remaining }),
      description: t.alerts.diaperStockDesc,
      actionLabel: alreadyInList ? t.alerts.alreadyInList : t.alerts.addToShopping,
      actionType: alreadyInList ? 'nav' : 'add_diapers_shop',
      targetTab: alreadyInList ? 'more' : 'diapers',
      targetSubTab: alreadyInList ? 'practical' : undefined,
    });
  }

  // 8. Low milk stock
  if (db.milkStock.cansRemaining <= db.milkStock.lowThreshold) {
    const alreadyInList = db.shoppingList.some(
      (i) => !i.bought && (i.name.includes('حليب') || i.category === 'حليب' || i.name.toLowerCase().includes('lait') || i.name.toLowerCase().includes('formula') || i.name.toLowerCase().includes('leche') || i.name.toLowerCase().includes('melk') || i.name.toLowerCase().includes('milch') || i.name.toLowerCase().includes('latte'))
    );
    alerts.push({
      id: 'stock-milk',
      severity: db.milkStock.cansRemaining <= 0 ? 'danger' : 'warning',
      title:
        db.milkStock.cansRemaining <= 0
          ? t.alerts.milkStockEmpty
          : fmt(t.alerts.milkStockLow, { n: db.milkStock.cansRemaining }),
      description: t.alerts.milkStockDesc,
      actionLabel: alreadyInList ? t.alerts.alreadyInList : t.alerts.addToShopping,
      actionType: alreadyInList ? 'nav' : 'add_milk_shop',
      targetTab: alreadyInList ? 'more' : 'diapers',
      targetSubTab: alreadyInList ? 'practical' : undefined,
    });
  }

  // 9. Expired purees (older than 2 days)
  db.purees.forEach((p) => {
    const days = -daysUntilDate(p.preparedDate);
    if (days >= 2) {
      alerts.push({
        id: `puree-${p.id}`,
        severity: days > 2 ? 'danger' : 'info',
        title:
          days > 2
            ? fmt(t.alerts.pureeExpiredTitle, { name: p.name })
            : fmt(t.alerts.pureeLastDayTitle, { name: p.name }),
        description: fmt(t.alerts.pureeDesc, { n: days }),
        actionLabel: t.alerts.viewMeals,
        actionType: 'nav',
        targetTab: 'meals',
      });
    }
  });

  // 10. Important events within 3 days
  db.events.forEach((e) => {
    const diff = daysUntilDate(e.date);
    if (diff >= 0 && diff <= 3) {
      alerts.push({
        id: `evt-${e.id}`,
        severity: 'info',
        title: fmt(t.alerts.eventSoonTitle, { title: e.title }),
        description: formatDaysRemainingLocalized(diff, lang),
        actionLabel: t.alerts.viewEvents,
        actionType: 'nav',
        targetTab: 'more',
        targetSubTab: 'practical',
      });
    }
  });

  const severityOrder = { danger: 0, warning: 1, info: 2 };
  return alerts.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
}
