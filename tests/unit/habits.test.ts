import { describe, expect, it } from 'vitest';
import { autoTickChanges, daysDone } from '../../src/features/habits/rules';
import { addHabit, toggleHabit } from '../../src/features/habits/repo';
import { addWater } from '../../src/features/wellbeing/repo';
import type { Habit, HabitLog } from '../../src/data/types';
import { fixClock, freshDb } from './helpers';

const base = { user_id: null, created_at: '', updated_at: '', deleted_at: null };
const log = (date: string, done = true, auto = false): HabitLog => ({ ...base, id: 'l' + date, habit_id: 'h', date, done, auto });
const habit = (kind: Habit['kind'], goal = 0): Habit => ({ ...base, id: 'h', name: 'x', kind, goal, archived: false });

describe('habits', () => {
  it('counts days done; a missed day never resets progress', () => {
    const logs = [log('2026-03-01'), log('2026-03-02'), log('2026-03-04'), log('2026-03-05')];
    expect(daysDone(logs, 'h', '2026-03-01', '2026-03-07')).toBe(4);
    // Missing 3 March did not take anything away.
    expect(daysDone(logs, 'h', '2026-03-04', '2026-03-05')).toBe(2);
  });
  it('ignores unticked and deleted logs', () => {
    expect(daysDone([log('2026-03-01', false), { ...log('2026-03-02'), deleted_at: 'x' }], 'h', '2026-03-01', '2026-03-31')).toBe(0);
  });
  it('water habit ticks itself when the goal is met', () => {
    expect(autoTickChanges([habit('water', 8)], [], '2026-03-01', { water: 7, focusMinutes: 0 })).toEqual([]);
    expect(autoTickChanges([habit('water', 8)], [], '2026-03-01', { water: 8, focusMinutes: 0 })).toEqual([{ habit_id: 'h', done: true }]);
  });
  it('focus habit ticks itself when minutes are met', () => {
    expect(autoTickChanges([habit('focus', 10)], [], '2026-03-01', { water: 0, focusMinutes: 12 })).toEqual([{ habit_id: 'h', done: true }]);
  });
  it('removes only automatic ticks, never my own', () => {
    expect(autoTickChanges([habit('water', 8)], [log('2026-03-01', true, true)], '2026-03-01', { water: 7, focusMinutes: 0 })).toEqual([{ habit_id: 'h', done: false }]);
    expect(autoTickChanges([habit('water', 8)], [log('2026-03-01', true, false)], '2026-03-01', { water: 7, focusMinutes: 0 })).toEqual([]);
  });
  it('water taps tick the habit in the database', async () => {
    const db = freshDb();
    fixClock('2026-03-10T04:00:00Z');
    const h = await addHabit('Water', 'water', 2);
    await addWater('2026-03-10', 1);
    expect((await db.habit_logs.toArray()).filter((l) => l.done)).toHaveLength(0);
    await addWater('2026-03-10', 1);
    const logs = await db.habit_logs.toArray();
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ habit_id: h.id, done: true, auto: true });
    const c = await addHabit('Walk');
    await toggleHabit(c.id, '2026-03-10');
    await toggleHabit(c.id, '2026-03-10');
    expect((await db.habit_logs.get(`hl-${c.id}-2026-03-10`))?.done).toBe(false);
  });
});
