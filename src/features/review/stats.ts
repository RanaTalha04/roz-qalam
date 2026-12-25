import type { DailyLog, Expense, Habit, HabitLog, Task } from '../../data/types';
import { daysDone } from '../habits/rules';

export interface DayStat {
  day: string;
  planned: number;
  finished: number;
  water: number;
  sleep: number | null;
  spentPaisa: number;
}

/** Numbers for the weekly charts. A task counts as planned for the day it ended up on. */
export function weekStats(days: string[], tasks: Task[], daily: DailyLog[], expenses: Expense[]): DayStat[] {
  return days.map((day) => {
    const dayTasks = tasks.filter((t) => !t.deleted_at && t.date === day);
    const d = daily.find((x) => x.date === day && !x.deleted_at);
    return {
      day,
      planned: dayTasks.length,
      finished: dayTasks.filter((t) => t.done_at).length,
      water: d?.water ?? 0,
      sleep: d?.sleep_hours ?? null,
      spentPaisa: expenses.filter((e) => !e.deleted_at && e.date === day).reduce((n, e) => n + e.paisa, 0),
    };
  });
}

export function habitWeek(habits: Habit[], logs: HabitLog[], days: string[]) {
  return habits.filter((h) => !h.deleted_at && !h.archived).map((h) => ({ habit: h, done: daysDone(logs, h.id, days[0], days[days.length - 1]) }));
}

export function average(nums: (number | null)[]): number | null {
  const v = nums.filter((n): n is number => n !== null);
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
}
