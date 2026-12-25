// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { syncOnce, backoffMs } from '../../src/sync/engine';
import { MemoryRemote } from '../../src/sync/memoryRemote';
import { addTask, deleteTask, updateTask } from '../../src/features/tasks/repo';
import { fixClock, freshDb } from './helpers';

async function forceDue(db: ReturnType<typeof freshDb>) {
  await db.outbox.toCollection().modify({ next_try_at: 0 });
}

describe('sync', () => {
  it('sends queued changes and clears the queue', async () => {
    const db = freshDb();
    fixClock('2026-03-10T04:00:00Z');
    const remote = new MemoryRemote();
    const t = await addTask({ title: 'Read 5 pages' });
    expect(await db.outbox.count()).toBeGreaterThan(0);
    const r = await syncOnce(remote);
    expect(r.state).toBe('idle');
    expect(await db.outbox.count()).toBe(0);
    expect(remote.get('tasks', t.id)?.title).toBe('Read 5 pages');
    expect(remote.get('tasks', t.id)?.user_id).toBe('user-a');
    expect((await db.tasks.get(t.id))?.user_id).toBe('user-a');
  });

  it('keeps changes when sync fails, then retries without losing or repeating them', async () => {
    const db = freshDb();
    fixClock('2026-03-10T04:00:00Z');
    const remote = new MemoryRemote();
    const t = await addTask({ title: 'Draft' });
    await updateTask(t.id, { title: 'Draft 2' });
    expect(await db.outbox.count()).toBe(1); // one queue entry per record, not per edit

    remote.failNext = 1;
    const r1 = await syncOnce(remote);
    expect(r1.state).toBe('paused');
    const item = (await db.outbox.toArray())[0];
    expect(item.attempts).toBe(1);
    expect(item.next_try_at).toBeGreaterThan(Date.now());
    expect(remote.get('tasks', t.id)).toBeUndefined();

    // Not due yet: nothing is sent.
    await syncOnce(remote);
    expect(remote.get('tasks', t.id)).toBeUndefined();

    await forceDue(db);
    const r2 = await syncOnce(remote);
    expect(r2.state).toBe('idle');
    expect(remote.get('tasks', t.id)?.title).toBe('Draft 2');
    expect(remote.table('tasks').size).toBe(1);
    expect(await db.outbox.count()).toBe(0);
  });

  it('sending the same change twice does not duplicate it', async () => {
    const db = freshDb();
    fixClock('2026-03-10T04:00:00Z');
    const remote = new MemoryRemote();
    const t = await addTask({ title: 'Once' });
    await syncOnce(remote);
    // Simulate a lost reply: queue the same record again.
    await db.outbox.put({ key: `tasks:${t.id}`, table: 'tasks', record_id: t.id, queued_at: '', attempts: 0, next_try_at: 0 });
    await syncOnce(remote);
    expect(remote.table('tasks').size).toBe(1);
  });

  it('pulls edits from another device; newest edit wins', async () => {
    const db = freshDb();
    const clock = fixClock('2026-03-10T04:00:00Z');
    const remote = new MemoryRemote();
    const t = await addTask({ title: 'Mine' });
    await syncOnce(remote);
    remote.serverEdit('tasks', t.id, { title: 'From laptop', updated_at: '2026-03-10T05:00:00.000Z' });
    await syncOnce(remote);
    expect((await db.tasks.get(t.id))?.title).toBe('From laptop');

    // An older edit from elsewhere loses to my newer local edit.
    clock.set('2026-03-10T06:00:00Z');
    await updateTask(t.id, { title: 'Phone, newer' });
    remote.serverEdit('tasks', t.id, { title: 'Old laptop edit', updated_at: '2026-03-10T05:30:00.000Z' });
    await syncOnce(remote);
    expect((await db.tasks.get(t.id))?.title).toBe('Phone, newer');
    expect(remote.get('tasks', t.id)?.title).toBe('Phone, newer');
  });

  it('deleted items stay deleted across devices', async () => {
    const db = freshDb();
    const clock = fixClock('2026-03-10T04:00:00Z');
    const remote = new MemoryRemote();
    const t = await addTask({ title: 'Gone soon' });
    await syncOnce(remote);
    await deleteTask(t.id);
    // Another device edits it later, but the delete still wins.
    clock.set('2026-03-10T05:00:00Z');
    remote.serverEdit('tasks', t.id, { title: 'Edited elsewhere', updated_at: '2026-03-10T09:00:00.000Z' });
    await syncOnce(remote);
    expect((await db.tasks.get(t.id))?.deleted_at).not.toBeNull();
    expect(remote.get('tasks', t.id)?.deleted_at).not.toBeNull();
  });

  it('does nothing when logged out, and keeps the queue', async () => {
    const db = freshDb();
    fixClock('2026-03-10T04:00:00Z');
    await addTask({ title: 'Local only' });
    const r = await syncOnce(new MemoryRemote(null));
    expect(r.state).toBe('off');
    expect(await db.outbox.count()).toBe(1);
  });

  it('backs off gently, up to 30 minutes', () => {
    expect(backoffMs(1)).toBe(5000);
    expect(backoffMs(2)).toBe(10000);
    expect(backoffMs(50)).toBe(30 * 60 * 1000);
  });
});
