import { db } from '../../data/db';
import { all, byIndex, getMeta, make, put, setMeta } from '../../data/store';
import type { Habit, HabitKind } from '../../data/types';
import { autoTickChanges, habitLogId } from './rules';

export async function addHabit(name: string, kind: HabitKind = 'check', goal = 0): Promise<Habit> {
  return put('habits', make('habits', { name: name.trim(), kind, goal, archived: false }));
}

export async function updateHabit(h: Habit, changes: Partial<Habit>) {
  await put('habits', { ...h, ...changes });
}

export async function setHabitDone(habitId: string, day: string, done: boolean, auto = false) {
  const id = habitLogId(habitId, day);
  const existing = await db.habit_logs.get(id);
  const base = existing ?? make('habit_logs', { id, habit_id: habitId, date: day, done, auto });
  await put('habit_logs', { ...base, done, auto, deleted_at: null });
}

export async function toggleHabit(habitId: string, day: string) {
  const log = await db.habit_logs.get(habitLogId(habitId, day));
  await setHabitDone(habitId, day, !(log && log.done && !log.deleted_at), false);
}

/** Tick water and focus habits by themselves when their goal is met. */
export async function runAutoTicks(day: string) {
  const habits = await all('habits');
  const logs = await byIndex('habit_logs', 'date', day);
  const daily = await db.daily_logs.get(`daily-${day}`);
  const focus = (await byIndex('focus_sessions', 'date', day)).reduce((n, f) => n + f.minutes, 0);
  for (const c of autoTickChanges(habits, logs, day, { water: daily?.water ?? 0, focusMinutes: focus })) {
    await setHabitDone(c.habit_id, day, c.done, true);
  }
}

/** First run: add a water habit and a focus habit so the page is not empty. */
export async function seedHabits(waterGoal: number) {
  if (await getMeta('habitsSeeded', false)) return;
  await setMeta('habitsSeeded', true);
  if ((await all('habits')).length) return;
  await addHabit('Drink water', 'water', waterGoal);
  await addHabit('Focus a little', 'focus', 10);
}
