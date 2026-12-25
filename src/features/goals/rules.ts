import type { DailyLog, FocusSession, Goal, HabitLog, Task } from '../../data/types';
import { daysDone } from '../habits/rules';

export interface GoalData {
  tasks: Task[];
  focus: FocusSession[];
  daily: DailyLog[];
  habitLogs: HabitLog[];
}

export interface GoalProgress {
  value: number;
  target: number;
  pct: number; // 0..100
  unit: string;
}

const inRange = (day: string | null | undefined, g: Goal) => !!day && day >= g.start_date && (!g.end_date || day <= g.end_date);

/** Progress is counted from what I already log. No extra typing. */
export function goalProgress(g: Goal, d: GoalData): GoalProgress {
  let value = 0;
  let target = g.target;
  let unit = '';
  if (g.kind === 'steps') {
    const steps = g.steps ?? [];
    value = steps.filter((s) => s.done).length;
    target = steps.length;
    unit = 'steps';
  } else if (g.kind === 'habit') {
    value = g.habit_id ? daysDone(d.habitLogs, g.habit_id, g.start_date, g.end_date ?? '9999-12-31') : 0;
    unit = 'days';
  } else {
    switch (g.source) {
      case 'tasks_done':
        value = d.tasks.filter((t) => !t.deleted_at && t.done_at && inRange(t.done_at.slice(0, 10), g)).length;
        unit = 'tasks';
        break;
      case 'focus_minutes':
        value = d.focus.filter((f) => !f.deleted_at && inRange(f.date, g)).reduce((n, f) => n + f.minutes, 0);
        unit = 'minutes';
        break;
      case 'water':
        value = d.daily.filter((x) => !x.deleted_at && inRange(x.date, g)).reduce((n, x) => n + x.water, 0);
        unit = 'glasses';
        break;
      case 'habit_days':
        value = g.habit_id ? daysDone(d.habitLogs, g.habit_id, g.start_date, g.end_date ?? '9999-12-31') : 0;
        unit = 'days';
        break;
    }
  }
  const pct = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0;
  return { value, target, pct, unit };
}
