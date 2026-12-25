import { getMeta, make, now, put, setMeta } from '../../data/store';
import { runAutoTicks } from '../habits/repo';
import { focusedMinutes, type RunningFocus } from './rules';

const KEY = 'focusRunning';

export const getRunning = () => getMeta<RunningFocus | null>(KEY, null);

export async function startFocus(minutes: number, taskId: string | null, firstStep: string) {
  const r: RunningFocus = { startedAt: now().toISOString(), minutes, taskId, firstStep: firstStep.trim(), pausedMs: 0, pausedAt: null };
  await setMeta(KEY, r);
  return r;
}

export async function pauseFocus(r: RunningFocus): Promise<RunningFocus> {
  const next = r.pausedAt
    ? { ...r, pausedMs: r.pausedMs + (now().getTime() - new Date(r.pausedAt).getTime()), pausedAt: null }
    : { ...r, pausedAt: now().toISOString() };
  await setMeta(KEY, next);
  return next;
}

/** Stop the timer and save the minutes focused (if any). */
export async function finishFocus(r: RunningFocus, day: string): Promise<number> {
  const minutes = focusedMinutes(r, now());
  await setMeta(KEY, null);
  if (minutes > 0) {
    await put('focus_sessions', make('focus_sessions', { task_id: r.taskId, first_step: r.firstStep, started_at: r.startedAt, minutes, planned_minutes: r.minutes, date: day }));
    await runAutoTicks(day);
  }
  return minutes;
}
