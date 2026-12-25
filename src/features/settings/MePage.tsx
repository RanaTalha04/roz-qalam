import { useEffect, useState } from 'react';
import type { Settings } from '../../data/types';
import { GoalsCard } from '../goals/GoalsCard';
import { RemindersCard } from '../reminders/RemindersCard';
import { ChartsCard } from '../review/ChartsCard';
import { ReviewCard } from '../review/ReviewCard';
import { AccountCard } from '../sync/AccountCard';
import { VisionCard } from '../vision/VisionCard';
import { BackupCard } from './BackupCard';
import { SettingsCard } from './SettingsCard';

const SECTIONS = [
  { id: 'goals', label: 'Goals', hint: 'Small steps to big things' },
  { id: 'charts', label: 'Charts', hint: 'Your week in pictures' },
  { id: 'vision', label: 'Vision board', hint: 'Your photos and words' },
  { id: 'review', label: 'Weekly review', hint: 'A few short steps, best on Sunday' },
  { id: 'reminders', label: 'Reminders', hint: 'Notifications and prayer reminders' },
  { id: 'settings', label: 'Settings', hint: 'Clock, week, place, categories' },
  { id: 'sync', label: 'Sync and login', hint: 'Use more than one device' },
  { id: 'backup', label: 'Backup', hint: 'Save everything to one file' },
] as const;

function readSection(): string | null {
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  return parts[0] === 'me' && parts[1] ? parts[1] : null;
}

export default function MePage({ settings, day }: { settings: Settings; day: string }) {
  const [section, setSection] = useState(readSection);
  useEffect(() => {
    const on = () => setSection(readSection());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const current = SECTIONS.find((s) => s.id === section);

  if (!current) {
    return (
      <>
        <h1>Me</h1>
        <nav aria-label="Me sections">
          <ul className="list card" style={{ padding: '4px 14px' }}>
            {SECTIONS.map((s) => (
              <li key={s.id} className="item">
                <a href={`#/me/${s.id}`} className="text" style={{ color: 'inherit', textDecoration: 'none', padding: '8px 0', display: 'block' }}>
                  <strong style={{ color: 'var(--ink-blue)' }}>{s.label}</strong>
                  <span className="small muted" style={{ display: 'block' }}>
                    {s.hint}
                  </span>
                </a>
                <span aria-hidden="true" className="muted">
                  ›
                </span>
              </li>
            ))}
          </ul>
        </nav>
        <p className="small muted">Roz Qalam keeps everything on this device first. No ads and no tracking.</p>
      </>
    );
  }

  return (
    <>
      <a href="#/me" className="btn quiet small" style={{ paddingLeft: 0 }}>
        ‹ Me
      </a>
      <h1>{current.label}</h1>
      {current.id === 'goals' && <GoalsCard day={day} />}
      {current.id === 'charts' && <ChartsCard settings={settings} day={day} />}
      {current.id === 'vision' && <VisionCard />}
      {current.id === 'review' && <ReviewCard settings={settings} day={day} />}
      {current.id === 'reminders' && <RemindersCard settings={settings} />}
      {current.id === 'settings' && <SettingsCard settings={settings} />}
      {current.id === 'sync' && <AccountCard />}
      {current.id === 'backup' && <BackupCard day={day} />}
    </>
  );
}
