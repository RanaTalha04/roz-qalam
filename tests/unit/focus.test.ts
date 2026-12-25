import { describe, expect, it } from 'vitest';
import { focusedMinutes, remainingMs, type RunningFocus } from '../../src/features/focus/rules';
import { finishFocus, pauseFocus, startFocus } from '../../src/features/focus/repo';
import { addHabit } from '../../src/features/habits/repo';
import { fixClock, freshDb } from './helpers';

describe('focus timer', () => {
  const r: RunningFocus = { startedAt: '2026-03-10T04:00:00Z', minutes: 10, taskId: null, firstStep: '', pausedMs: 0, pausedAt: null };
  it('counts down from 10 minutes by default', () => {
    expect(remainingMs(r, new Date('2026-03-10T04:03:00Z'))).toBe(7 * 60_000);
  });
  it('never records more than planned', () => {
    expect(focusedMinutes(r, new Date('2026-03-10T05:00:00Z'))).toBe(10);
  });
  it('pauses do not count, and finishing ticks the focus habit', async () => {
    const db = freshDb();
    const clock = fixClock('2026-03-10T04:00:00Z');
    await addHabit('Focus', 'focus', 5);
    let run = await startFocus(10, null, 'open book');
    clock.advance(3 * 60_000);
    run = await pauseFocus(run);
    clock.advance(30 * 60_000);
    run = await pauseFocus(run);
    clock.advance(3 * 60_000);
    expect(await finishFocus(run, '2026-03-10')).toBe(6);
    expect((await db.focus_sessions.toArray())[0]).toMatchObject({ minutes: 6, first_step: 'open book' });
    expect((await db.habit_logs.toArray())[0]).toMatchObject({ done: true, auto: true });
  });
});
