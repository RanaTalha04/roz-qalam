import { lazy, Suspense, useEffect, useState } from 'react';
import { TodayPage } from '../features/today/TodayPage';
import { runRollOver } from '../features/tasks/repo';
import { Icon } from '../ui/Icon';
import { useSettings, useToday } from './hooks';
import { StatusBanner } from './StatusBanner';
import { startSync } from '../sync/runner';
import { syncPrayerReminders } from '../features/reminders/repo';

const PlanPage = lazy(() => import('../features/tasks/PlanPage'));
const MoneyPage = lazy(() => import('../features/money/MoneyPage'));
const JournalPage = lazy(() => import('../features/journal/JournalPage'));
const MePage = lazy(() => import('../features/settings/MePage'));

const TABS = [
  { id: 'today', label: 'Today', color: 'var(--tab-today)' },
  { id: 'plan', label: 'Plan', color: 'var(--tab-plan)' },
  { id: 'money', label: 'Money', color: 'var(--tab-money)' },
  { id: 'journal', label: 'Journal', color: 'var(--tab-journal)' },
  { id: 'me', label: 'Me', color: 'var(--tab-me)' },
] as const;
type TabId = (typeof TABS)[number]['id'];

function readTab(): TabId {
  const h = location.hash.replace(/^#\/?/, '').split('/')[0];
  return (TABS.find((t) => t.id === h)?.id ?? 'today') as TabId;
}

export function App() {
  const settings = useSettings();
  const day = useToday(settings.timezone);
  const [tab, setTab] = useState<TabId>(readTab);

  useEffect(() => {
    const on = () => {
      setTab(readTab());
      window.scrollTo(0, 0);
      document.getElementById('main')?.focus({ preventScroll: true });
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  useEffect(() => {
    startSync();
  }, []);

  // Move unfinished tasks to today, quietly, whenever the day changes.
  useEffect(() => {
    runRollOver().catch(() => {});
  }, [day]);

  // Keep prayer reminders for the coming days in line with the switches.
  const prayerKey = JSON.stringify(settings.prayer_reminders) + settings.use_device_location;
  useEffect(() => {
    syncPrayerReminders(settings).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, prayerKey]);

  // Theme: paper, night, or follow the device.
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const night = settings.theme === 'night' || (settings.theme === 'auto' && mq.matches);
      document.documentElement.dataset.theme = night ? 'night' : 'paper';
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [settings.theme]);

  const current = TABS.find((t) => t.id === tab)!;
  useEffect(() => {
    document.title = current.label + ' · Roz Qalam';
  }, [current.label]);

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to page
      </a>
      <main id="main" className="page" tabIndex={-1}>
        <StatusBanner />
        <Suspense fallback={<p className="muted">Opening…</p>}>
          {tab === 'today' && <TodayPage settings={settings} day={day} />}
          {tab === 'plan' && <PlanPage settings={settings} day={day} />}
          {tab === 'money' && <MoneyPage settings={settings} day={day} />}
          {tab === 'journal' && <JournalPage settings={settings} day={day} />}
          {tab === 'me' && <MePage settings={settings} day={day} />}
        </Suspense>
      </main>
      <nav className="tabs" aria-label="Notebook tabs">
        {TABS.map((t) => (
          <a key={t.id} href={'#/' + t.id} className="tab" aria-current={tab === t.id ? 'page' : undefined} style={{ ['--tab-color' as string]: t.color }}>
            <Icon name={t.id} />
            {t.label}
          </a>
        ))}
      </nav>
    </div>
  );
}
