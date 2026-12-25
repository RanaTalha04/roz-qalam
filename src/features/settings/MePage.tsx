import type { Settings } from '../../data/types';
import { BackupCard } from './BackupCard';

export default function MePage({ day }: { settings: Settings; day: string }) {
  return (
    <>
      <h1>Me</h1>
      <BackupCard day={day} />
    </>
  );
}
