// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { exportBackup, restoreBackup } from '../../src/data/backup';
import { addTask, deleteTask, toggleDone } from '../../src/features/tasks/repo';
import { mergeRecord } from '../../src/sync/merge';
import { fixClock, freshDb, task } from './helpers';

describe('merge rule', () => {
  it('newest edit wins', () => {
    const a = task({ id: 'x', title: 'old', updated_at: '2026-01-01T00:00:00Z' });
    const b = task({ id: 'x', title: 'new', updated_at: '2026-01-02T00:00:00Z' });
    expect(mergeRecord(a, b).title).toBe('new');
    expect(mergeRecord(b, a).title).toBe('new');
  });
  it('deleted items stay deleted, even against a newer edit', () => {
    const del = task({ id: 'x', deleted_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' });
    const edit = task({ id: 'x', title: 'later edit', updated_at: '2026-02-01T00:00:00Z' });
    expect(mergeRecord(del, edit).deleted_at).not.toBeNull();
    expect(mergeRecord(edit, del).deleted_at).not.toBeNull();
  });
});

describe('backup', () => {
  it('exports everything with photos and restores into an empty device', async () => {
    const db = freshDb();
    fixClock('2026-03-10T04:00:00Z');
    const a = await addTask({ title: 'Buy fruit', time: '18:00' });
    const b = await addTask({ title: 'Old idea' });
    await toggleDone(a.id);
    await deleteTask(b.id);
    await db.photos.put({ id: 'v1', blob: new Blob([new Uint8Array([1, 2, 3, 250])], { type: 'image/jpeg' }), uploaded: true });
    const file = JSON.parse(JSON.stringify(await exportBackup()));
    expect(file.format).toBe('roz-qalam-backup');
    expect(file.tables.tasks).toHaveLength(2);
    expect(file.photos.v1).toMatch(/^data:image\/jpeg;base64,/);

    const db2 = freshDb();
    const res = await restoreBackup(file);
    expect(res.added).toBeGreaterThanOrEqual(3); // 2 tasks + 1 reminder
    expect(res.photos).toBe(1);
    const restoredA = await db2.tasks.get(a.id);
    expect(restoredA?.done_at).not.toBeNull();
    expect((await db2.tasks.get(b.id))?.deleted_at).not.toBeNull();
    const photo = await db2.photos.get('v1');
    expect(new Uint8Array(await photo!.blob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3, 250]));
    // Restored records are queued for sync.
    expect(await db2.outbox.get(`tasks:${a.id}`)).toBeTruthy();
  });

  it('does not overwrite newer local edits, and restoring twice changes nothing', async () => {
    const db = freshDb();
    const clock = fixClock('2026-03-10T04:00:00Z');
    const t = await addTask({ title: 'First' });
    const file = JSON.parse(JSON.stringify(await exportBackup()));
    clock.advance(60_000);
    await db.tasks.update(t.id, { title: 'Newer', updated_at: new Date('2026-03-10T05:00:00Z').toISOString() });
    await restoreBackup(file);
    expect((await db.tasks.get(t.id))?.title).toBe('Newer');
    const again = await restoreBackup(file);
    expect(again.added + again.updated).toBe(0);
  });

  it('refuses a file that is not a backup', async () => {
    freshDb();
    await expect(restoreBackup({ hello: 1 })).rejects.toThrow(/not a Roz Qalam backup/);
  });
});
