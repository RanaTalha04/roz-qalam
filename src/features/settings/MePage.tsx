import type { Settings } from '../../data/types';
import { BackupCard } from './BackupCard';
import { AccountCard } from '../sync/AccountCard';
import { RemindersCard } from '../reminders/RemindersCard';

export default function MePage({ settings, day }: { settings: Settings; day: string }) {
  return (
    <>
      <h1>Me</h1>
      <AccountCard />
      <RemindersCard settings={settings} />
      <BackupCard day={day} />
    </>
  );
}
