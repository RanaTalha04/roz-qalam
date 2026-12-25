import { db } from '../../data/db';
import { useLive } from '../../ui/useLive';

/** Keys ("table:id") of changes saved here but not yet synced. */
export function useOutboxKeys(): Set<string> {
  return useLive(async () => new Set((await db.outbox.toArray()).map((o) => o.key)), [], new Set<string>());
}

export function hasUnsyncedReminder(keys: Set<string>, taskId: string): boolean {
  return keys.has(`reminders:rem-task-${taskId}`);
}
