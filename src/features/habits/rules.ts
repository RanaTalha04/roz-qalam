import type { Habit, HabitLog } from '../../data/types';

export function habitLogId(habitId: string, day: string): string {
  return `hl-${habitId}-${day}`;
}

/**
 * How many days a habit was done between two days (inclusive).
 * There is no streak: a missed day never resets anything.
 */
export function daysDone(logs: HabitLog[], habitId: string, from: string, to: string): number {
  const days = new Set(logs.filter((l) => l.habit_id === habitId && l.done && !l.deleted_at && l.date >= from && l.date <= to).map((l) => l.date));
  return days.size;
}

export function totalDaysDone(logs: HabitLog[], habitId: string): number {
  return new Set(logs.filter((l) => l.habit_id === habitId && l.done && !l.deleted_at).map((l) => l.date)).size;
}

export interface DayAmounts {
  water: number;
  focusMinutes: number;
}

/** Which habits are met by themselves today (water and focus habits). */
export function autoMet(habit: Habit, amounts: DayAmounts): boolean | null {
  if (habit.kind === 'water') return amounts.water >= Math.max(1, habit.goal);
  if (habit.kind === 'focus') return amounts.focusMinutes >= Math.max(1, habit.goal);
  return null; // a normal habit is ticked by hand
}

/**
 * The changes needed so water and focus habits tick themselves.
 * A hand tick is never removed; an automatic tick is removed if the goal is no longer met
 * (for example, I pressed + water by mistake and took it back).
 */
export function autoTickChanges(habits: Habit[], logs: HabitLog[], day: string, amounts: DayAmounts): { habit_id: string; done: boolean }[] {
  const out: { habit_id: string; done: boolean }[] = [];
  for (const h of habits) {
    if (h.deleted_at || h.archived) continue;
    const met = autoMet(h, amounts);
    if (met === null) continue;
    const log = logs.find((l) => l.habit_id === h.id && l.date === day && !l.deleted_at);
    if (met && !log?.done) out.push({ habit_id: h.id, done: true });
    if (!met && log?.done && log.auto) out.push({ habit_id: h.id, done: false });
  }
  return out;
}
