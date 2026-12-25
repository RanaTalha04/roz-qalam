export const DEFAULT_FOCUS_MINUTES = 10;

export interface RunningFocus {
  startedAt: string; // UTC ISO
  minutes: number;
  taskId: string | null;
  firstStep: string;
  pausedMs: number; // time spent paused so far
  pausedAt: string | null;
}

/** Milliseconds focused so far, not counting pauses. */
export function elapsedMs(r: RunningFocus, now: Date): number {
  const end = r.pausedAt ? new Date(r.pausedAt).getTime() : now.getTime();
  return Math.max(0, end - new Date(r.startedAt).getTime() - r.pausedMs);
}

export function remainingMs(r: RunningFocus, now: Date): number {
  return Math.max(0, r.minutes * 60_000 - elapsedMs(r, now));
}

/** Whole minutes to record, never more than planned. */
export function focusedMinutes(r: RunningFocus, now: Date): number {
  return Math.min(r.minutes, Math.floor(elapsedMs(r, now) / 60_000));
}

export function formatClock(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
