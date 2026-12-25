import { beforeEach, describe, expect, it } from 'vitest';
import { canMarkTop, lowEnergyPick, parseQuickTask, rollOver, topThree } from '../../src/features/tasks/rules';
import { addTask, runRollOver, toggleDone, updateTask } from '../../src/features/tasks/repo';
import { all } from '../../src/data/store';
import { fixClock, freshDb, task } from './helpers';

describe('task moving', () => {
  it('moves unfinished past tasks to today and remembers the first day', () => {
    const tasks = [
      task({ id: 'a', date: '2026-03-08' }),
      task({ id: 'b', date: '2026-03-09', done_at: '2026-03-09T10:00:00Z' }),
      task({ id: 'c', date: '2026-03-10' }),
      task({ id: 'd', date: null }),
      task({ id: 'e', date: '2026-03-07', deleted_at: '2026-03-07T10:00:00Z' }),
      task({ id: 'f', date: '2026-03-09', rolled_from: '2026-03-05' }),
    ];
    const moved = rollOver(tasks, '2026-03-10');
    expect(moved.map((t) => t.id)).toEqual(['a', 'f']);
    expect(moved[0]).toMatchObject({ date: '2026-03-10', rolled_from: '2026-03-08' });
    expect(moved[1].rolled_from).toBe('2026-03-05');
  });

  it('keeps the time and makes no new reminder when a task moves by itself', async () => {
    const db = freshDb();
    const clock = fixClock('2026-03-09T04:00:00Z'); // 9 AM in Karachi
    const t = await addTask({ title: 'Call bank', time: '17:00' });
    expect(await db.reminders.count()).toBe(1);
    const firstFire = (await db.reminders.toArray())[0].fire_at;
    clock.set('2026-03-10T04:00:00Z');
    expect(await runRollOver()).toBe(1);
    const moved = await db.tasks.get(t.id);
    expect(moved?.date).toBe('2026-03-10');
    expect(moved?.time).toBe('17:00');
    const rems = await db.reminders.toArray();
    expect(rems).toHaveLength(1);
    expect(rems[0].fire_at).toBe(firstFire);
    // Editing the title only does not make a new reminder either.
    await updateTask(t.id, { title: 'Call the bank' });
    expect((await db.reminders.toArray())[0].fire_at).toBe(firstFire);
  });

  it('a new time chosen by me gets one reminder at the new time', async () => {
    const db = freshDb();
    fixClock('2026-03-10T04:00:00Z');
    const t = await addTask({ title: 'Walk', time: '18:00' });
    await updateTask(t.id, { time: '19:30' });
    const rems = await db.reminders.toArray();
    expect(rems).toHaveLength(1);
    expect(rems[0].fire_at).toBe('2026-03-10T14:30:00.000Z');
    expect(rems[0].sent_at).toBeNull();
  });

  it('cancels the reminder when the task is done', async () => {
    const db = freshDb();
    fixClock('2026-03-10T04:00:00Z');
    const t = await addTask({ title: 'Pay bill', time: '18:00' });
    await toggleDone(t.id);
    const rems = await db.reminders.toArray();
    expect(rems[0].deleted_at).not.toBeNull();
    expect((await all('reminders')).length).toBe(0);
  });
});

describe('low energy mode', () => {
  const day = '2026-03-10';
  const tasks = [
    task({ id: 'hard', easy: false }),
    task({ id: 'e1', easy: true, time: '15:00' }),
    task({ id: 'e2', easy: true, time: '09:00' }),
    task({ id: 'e3', easy: true, date: null }),
    task({ id: 'e4', easy: true }),
    task({ id: 'done', easy: true, done_at: '2026-03-10T01:00:00Z' }),
  ];

  it('shows at most 3 easy open tasks, today before someday', () => {
    expect(lowEnergyPick(tasks, day).map((t) => t.id)).toEqual(['e2', 'e1', 'e4']);
  });

  it('can show just 1', () => {
    expect(lowEnergyPick(tasks, day, 1).map((t) => t.id)).toEqual(['e2']);
  });

  it('does not change any task', () => {
    const copy = JSON.stringify(tasks);
    lowEnergyPick(tasks, day);
    expect(JSON.stringify(tasks)).toBe(copy);
  });

  it('shows nothing when no task is easy', () => {
    expect(lowEnergyPick([task()], day)).toEqual([]);
  });
});

describe('top three and quick add', () => {
  it('fills the top 3 with marked tasks first', () => {
    const list = [task({ id: 'a' }), task({ id: 'b', top: true }), task({ id: 'c' }), task({ id: 'd' })];
    expect(topThree(list, '2026-03-10').map((t) => t.id)[0]).toBe('b');
    expect(topThree(list, '2026-03-10')).toHaveLength(3);
  });

  it('allows only 3 marked top tasks', () => {
    const list = [1, 2, 3].map((i) => task({ id: 'x' + i, top: true }));
    expect(canMarkTop(list, '2026-03-10')).toBe(false);
  });

  it('reads time and easy from quick add text', () => {
    expect(parseQuickTask('call ammi 5pm')).toEqual({ title: 'call ammi', time: '17:00', easy: false });
    expect(parseQuickTask('buy milk easy')).toEqual({ title: 'buy milk', time: null, easy: true });
    expect(parseQuickTask('study at 9:30')).toEqual({ title: 'study', time: '09:30', easy: false });
    expect(parseQuickTask('12am snack')).toEqual({ title: '12am snack', time: null, easy: false });
  });
});

beforeEach(() => fixClock('2026-03-10T04:00:00Z'));
