import type { Reminder, Task } from '../../data/types';
import { localToUtcIso } from '../../lib/time';

export type ReminderPlan =
  | { action: 'none' }
  | { action: 'cancel'; id: string }
  | { action: 'upsert'; fire_at: string; title: string };

export interface ReminderOptions {
  tz: string;
  hideTaskNames: boolean;
  now: Date;
}

export function reminderId(taskId: string): string {
  return `rem-task-${taskId}`;
}

export function reminderTitle(task: Pick<Task, 'title'>, hideTaskNames: boolean): string {
  if (hideTaskNames) return 'A task is due';
  const t = task.title.trim();
  return t.length > 60 ? t.slice(0, 57) + '...' : t;
}

/**
 * Decide what happens to a task's single reminder after the user saves the task.
 * - Done or deleted: cancel it.
 * - The user chose a new date or time themselves: one reminder at the new time.
 * - Anything else (including moving to tomorrow by itself): no new reminder.
 */
export function planTaskReminder(
  prev: Task | undefined,
  next: Task,
  existing: Reminder | undefined,
  opts: ReminderOptions,
): ReminderPlan {
  const live = existing && !existing.deleted_at ? existing : undefined;
  if (next.done_at || next.deleted_at || !next.date || !next.time) {
    return live ? { action: 'cancel', id: live.id } : { action: 'none' };
  }
  const timeChanged = !prev || prev.date !== next.date || prev.time !== next.time;
  const title = reminderTitle(next, opts.hideTaskNames);
  if (!timeChanged) {
    // Only keep the text fresh on a reminder that has not gone out yet.
    if (live && !live.sent_at && live.title !== title) {
      return { action: 'upsert', fire_at: live.fire_at, title };
    }
    return { action: 'none' };
  }
  const fire_at = localToUtcIso(next.date, next.time, opts.tz);
  if (new Date(fire_at).getTime() < opts.now.getTime() - 60_000) {
    // A time already in the past: no reminder.
    return live && !live.sent_at ? { action: 'cancel', id: live.id } : { action: 'none' };
  }
  if (live && live.fire_at === fire_at && live.title === title) return { action: 'none' };
  return { action: 'upsert', fire_at, title };
}

/** Is this reminder still waiting in the sync queue? */
export function isUnsynced(reminderIdValue: string, outboxKeys: Set<string>): boolean {
  return outboxKeys.has(`reminders:${reminderIdValue}`);
}
