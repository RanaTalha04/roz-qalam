import { describe, expect, it } from 'vitest';
import { goalProgress } from '../../src/features/goals/rules';
import { weekStats } from '../../src/features/review/stats';
import type { Goal } from '../../src/data/types';
import { task } from './helpers';

const base = { user_id: null, created_at: '', updated_at: '', deleted_at: null };
const goal = (over: Partial<Goal>): Goal => ({ ...base, id: 'g', title: 'g', kind: 'number', steps: [], target: 10, source: null, habit_id: null, start_date: '2026-03-01', end_date: null, ...over });
const empty = { tasks: [], focus: [], daily: [], habitLogs: [] };

describe('goals', () => {
  it('steps goal counts done steps', () => {
    const g = goal({ kind: 'steps', steps: [{ id: '1', text: 'a', done: true }, { id: '2', text: 'b', done: false }] });
    expect(goalProgress(g, empty)).toMatchObject({ value: 1, target: 2, pct: 50 });
  });
  it('number goal counts finished tasks since the start day', () => {
    const tasks = [task({ done_at: '2026-03-02T10:00:00Z' }), task({ done_at: '2026-02-20T10:00:00Z' }), task()];
    expect(goalProgress(goal({ source: 'tasks_done', target: 4 }), { ...empty, tasks })).toMatchObject({ value: 1, pct: 25 });
  });
  it('number goal can count focus minutes', () => {
    const focus = [{ ...base, id: 'f', task_id: null, first_step: '', started_at: '', minutes: 25, planned_minutes: 25, date: '2026-03-05' }];
    expect(goalProgress(goal({ source: 'focus_minutes', target: 100 }), { ...empty, focus }).value).toBe(25);
  });
  it('habit goal counts days done, never more than 100%', () => {
    const habitLogs = ['2026-03-01', '2026-03-02', '2026-03-03'].map((d) => ({ ...base, id: d, habit_id: 'h', date: d, done: true, auto: false }));
    expect(goalProgress(goal({ kind: 'habit', habit_id: 'h', target: 2 }), { ...empty, habitLogs })).toMatchObject({ value: 3, pct: 100 });
  });
});

describe('weekly chart numbers', () => {
  it('counts planned and finished per day', () => {
    const tasks = [task({ date: '2026-03-02' }), task({ date: '2026-03-02', done_at: 'x' }), task({ date: '2026-03-03', deleted_at: 'x' })];
    const s = weekStats(['2026-03-02', '2026-03-03'], tasks, [], []);
    expect(s[0]).toMatchObject({ planned: 2, finished: 1 });
    expect(s[1]).toMatchObject({ planned: 0, finished: 0 });
  });
});
