import type { Task } from '../../data/types';

export const isOpen = (t: Task) => !t.done_at && !t.deleted_at;

/**
 * Unfinished tasks from earlier days move to today, quietly.
 * Returns only the tasks that need to change. Reminder times are NOT touched:
 * a task that moves by itself never gets a second reminder.
 */
export function rollOver(tasks: Task[], today: string): Task[] {
  return tasks
    .filter((t) => isOpen(t) && t.date !== null && t.date < today)
    .map((t) => ({ ...t, date: today, rolled_from: t.rolled_from ?? t.date }));
}

function byTimeThenCreated(a: Task, b: Task): number {
  const at = a.time ?? '99:99';
  const bt = b.time ?? '99:99';
  if (at !== bt) return at < bt ? -1 : 1;
  return a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0;
}

/** Open tasks for a day, top tasks first, then by time. */
export function tasksForDay(tasks: Task[], day: string): Task[] {
  return tasks
    .filter((t) => !t.deleted_at && t.date === day)
    .sort((a, b) => {
      const ad = a.done_at ? 1 : 0;
      const bd = b.done_at ? 1 : 0;
      if (ad !== bd) return ad - bd;
      if (a.top !== b.top) return a.top ? -1 : 1;
      return byTimeThenCreated(a, b);
    });
}

/**
 * Low energy mode: show only 1 to 3 easy open tasks.
 * It is a view only; no task is changed.
 */
export function lowEnergyPick(tasks: Task[], day: string, max = 3): Task[] {
  const limit = Math.min(Math.max(max, 1), 3);
  return tasks
    .filter((t) => isOpen(t) && t.easy && (t.date === day || t.date === null))
    .sort((a, b) => {
      // Today's tasks before someday tasks.
      if ((a.date === null) !== (b.date === null)) return a.date === null ? 1 : -1;
      return byTimeThenCreated(a, b);
    })
    .slice(0, limit);
}

/** The top 3 for a day. If fewer than 3 are marked, fill with the next open tasks. */
export function topThree(tasks: Task[], day: string): Task[] {
  const open = tasksForDay(tasks, day).filter(isOpen);
  const marked = open.filter((t) => t.top);
  const rest = open.filter((t) => !t.top);
  return [...marked, ...rest].slice(0, 3);
}

/** Can one more task be marked top for this day? */
export function canMarkTop(tasks: Task[], day: string): boolean {
  return tasks.filter((t) => isOpen(t) && t.top && t.date === day).length < 3;
}

/** Quick add text, e.g. "call ammi 5pm" or "buy milk easy". */
export function parseQuickTask(input: string): { title: string; time: string | null; easy: boolean } {
  let text = input.trim();
  let easy = false;
  if (/(^|\s)(easy|!e)$/i.test(text)) {
    easy = true;
    text = text.replace(/(^|\s)(easy|!e)$/i, '').trim();
  }
  let time: string | null = null;
  const m = text.match(/(?:^|\s)(?:at\s)?(\d{1,2})(?::(\d{2}))?\s?(am|pm)$/i) ?? text.match(/(?:^|\s)(?:at\s)?(\d{1,2}):(\d{2})$/);
  if (m) {
    let h = Number(m[1]);
    const min = Number(m[2] ?? 0);
    const ap = m[3]?.toLowerCase();
    if (ap === 'pm' && h < 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    if (h < 24 && min < 60) {
      time = `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
      text = text.slice(0, m.index).trim();
    }
  }
  return { title: text || input.trim(), time, easy };
}
