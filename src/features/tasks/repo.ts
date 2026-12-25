import { db } from '../../data/db';
import { all, getMeta, make, now, patch, put, setMeta } from '../../data/store';
import type { Reminder, Task } from '../../data/types';
import { today } from '../../lib/time';
import { planTaskReminder, reminderId } from '../reminders/rules';
import { getSettings } from '../settings/repo';
import { rollOver } from './rules';

export type TaskInput = Partial<Pick<Task, 'title' | 'date' | 'time' | 'easy' | 'top' | 'notes'>>;

async function applyReminder(prev: Task | undefined, next: Task) {
  const s = await getSettings();
  const id = reminderId(next.id);
  const existing = await db.reminders.get(id);
  const plan = planTaskReminder(prev, next, existing, { tz: s.timezone, hideTaskNames: s.hide_task_names, now: now() });
  if (plan.action === 'cancel') {
    await patch('reminders', plan.id, { deleted_at: now().toISOString() });
  } else if (plan.action === 'upsert') {
    const base: Reminder = existing ?? make('reminders', { kind: 'task', ref_id: next.id, fire_at: plan.fire_at, title: plan.title, sent_at: null });
    // sent_at is owned by the server; the server resets it when fire_at changes.
    await put('reminders', { ...base, id, fire_at: plan.fire_at, title: plan.title, deleted_at: null, sent_at: base.fire_at === plan.fire_at ? base.sent_at : null });
  }
}

export async function addTask(input: TaskInput & { title: string }): Promise<Task> {
  const s = await getSettings();
  const task = make('tasks', {
    title: input.title.trim(),
    date: input.date === undefined ? today(s.timezone, now()) : input.date,
    time: input.time ?? null,
    easy: input.easy ?? false,
    top: input.top ?? false,
    notes: input.notes ?? '',
    done_at: null,
    rolled_from: null,
  });
  const saved = await put('tasks', task);
  await applyReminder(undefined, saved);
  return saved;
}

export async function updateTask(id: string, changes: TaskInput): Promise<void> {
  const prev = await db.tasks.get(id);
  if (!prev) return;
  const next = await patch('tasks', id, changes);
  if (next) await applyReminder(prev, next);
}

export async function toggleDone(id: string): Promise<void> {
  const prev = await db.tasks.get(id);
  if (!prev) return;
  const next = await patch('tasks', id, { done_at: prev.done_at ? null : now().toISOString() });
  if (next) await applyReminder(prev, next);
}

export async function deleteTask(id: string): Promise<void> {
  const prev = await db.tasks.get(id);
  if (!prev) return;
  const next = await patch('tasks', id, { deleted_at: now().toISOString() });
  if (next) await applyReminder(prev, next);
}

/** Move unfinished past tasks to today. Runs on app open and at midnight. No reminders change. */
export async function runRollOver(): Promise<number> {
  const s = await getSettings();
  const day = today(s.timezone, now());
  const last = await getMeta<string>('lastRollOver', '');
  const moved = rollOver(await all('tasks'), day);
  for (const t of moved) await patch('tasks', t.id, { date: t.date, rolled_from: t.rolled_from });
  if (last !== day) await setMeta('lastRollOver', day);
  return moved.length;
}
