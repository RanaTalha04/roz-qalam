import { describe, expect, it } from 'vitest';
import { planTaskReminder } from '../../src/features/reminders/rules';
import { planPrayerReminders } from '../../src/features/reminders/prayerRules';
import { prayerTimes } from '../../src/features/prayers/rules';
import { syncPrayerReminders } from '../../src/features/reminders/repo';
import { withDefaults } from '../../src/features/settings/repo';
import type { Reminder } from '../../src/data/types';
import { fixClock, freshDb, task } from './helpers';

const opts = { tz: 'Asia/Karachi', hideTaskNames: false, now: new Date('2026-03-10T04:00:00Z') };
const rem = (over: Partial<Reminder> = {}): Reminder => ({
  id: 'rem-task-t', user_id: null, created_at: '', updated_at: '', deleted_at: null,
  kind: 'task', ref_id: 't', fire_at: '2026-03-10T12:00:00.000Z', title: 'Task', sent_at: null, ...over,
});

describe('task reminder rules', () => {
  it('a new task with a time gets one reminder at that time (UTC)', () => {
    const p = planTaskReminder(undefined, task({ id: 't', time: '17:00' }), undefined, opts);
    expect(p).toEqual({ action: 'upsert', fire_at: '2026-03-10T12:00:00.000Z', title: 'Task' });
  });
  it('no time, no reminder', () => {
    expect(planTaskReminder(undefined, task(), undefined, opts).action).toBe('none');
  });
  it('a task that moved by itself keeps its one reminder (no second one)', () => {
    const prev = task({ id: 't', time: '17:00', date: '2026-03-10' });
    const sent = rem({ sent_at: '2026-03-10T12:00:01Z' });
    // Same date/time as last saved by me: nothing new.
    expect(planTaskReminder(prev, { ...prev, title: 'Task' }, sent, opts).action).toBe('none');
  });
  it('choosing a new time myself makes one reminder at the new time', () => {
    const prev = task({ id: 't', time: '17:00' });
    const p = planTaskReminder(prev, { ...prev, time: '18:15' }, rem({ sent_at: '2026-03-10T12:00:01Z' }), opts);
    expect(p).toEqual({ action: 'upsert', fire_at: '2026-03-10T13:15:00.000Z', title: 'Task' });
  });
  it('done or deleted cancels it', () => {
    const prev = task({ id: 't', time: '17:00' });
    expect(planTaskReminder(prev, { ...prev, done_at: 'x' }, rem(), opts)).toEqual({ action: 'cancel', id: 'rem-task-t' });
    expect(planTaskReminder(prev, { ...prev, deleted_at: 'x' }, rem(), opts)).toEqual({ action: 'cancel', id: 'rem-task-t' });
  });
  it('a time already past gets no reminder', () => {
    expect(planTaskReminder(undefined, task({ time: '06:00' }), undefined, opts).action).toBe('none');
  });
  it('can hide the task name', () => {
    const p = planTaskReminder(undefined, task({ title: 'See doctor', time: '17:00' }), undefined, { ...opts, hideTaskNames: true });
    expect(p).toMatchObject({ title: 'A task is due' });
  });
});

describe('prayer reminders', () => {
  const off = { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false };
  const days = [{ day: '2026-03-10', times: prayerTimes('2026-03-10') }];
  it('are off by default', () => {
    expect(planPrayerReminders(off, days, new Date('2026-03-09T00:00:00Z'))).toEqual([]);
  });
  it('one switch per prayer; Asr uses the Hanafi time', () => {
    const r = planPrayerReminders({ ...off, asr: true }, days, new Date('2026-03-09T00:00:00Z'));
    expect(r).toHaveLength(1);
    expect(r[0].fire_at).toBe(days[0].times.asrHanafi.toISOString());
  });
  it('turning a switch off cancels future ones', async () => {
    const db = freshDb();
    fixClock('2026-03-10T00:00:00Z');
    await syncPrayerReminders(withDefaults({ prayer_reminders: { ...off, isha: true } }));
    expect((await db.reminders.toArray()).filter((r) => !r.deleted_at)).toHaveLength(7);
    await syncPrayerReminders(withDefaults({ prayer_reminders: { ...off, isha: true } }));
    expect(await db.reminders.count()).toBe(7); // running twice adds nothing
    await syncPrayerReminders(withDefaults({ prayer_reminders: off }));
    expect((await db.reminders.toArray()).filter((r) => !r.deleted_at)).toHaveLength(0);
  });
});
