import { db } from '../data/db';
import { getMeta, nowIso, patch, setMeta } from '../data/store';
import { SYNCED_TABLES, type Base, type OutboxItem, type TableName } from '../data/types';
import { mergeRecord } from './merge';
import { RemoteError, type Remote } from './remote';
import { setSyncStatus } from './status';

const PAGE = 500;
const BATCH = 200;

/** Fields the server owns. The app never sends them, so it cannot overwrite them. */
const SERVER_OWNED: Partial<Record<TableName, string[]>> = { reminders: ['sent_at'] };

export function backoffMs(attempts: number): number {
  return Math.min(5000 * 2 ** Math.max(0, attempts - 1), 30 * 60 * 1000);
}

export function toRemoteRow(table: TableName, record: Base, userId: string): Record<string, unknown> {
  const row: Record<string, unknown> = { ...record, user_id: userId };
  for (const f of SERVER_OWNED[table] ?? []) delete row[f];
  delete row.server_updated_at;
  return row;
}

let running: Promise<SyncResult> | null = null;

export interface SyncResult {
  pushed: number;
  pulled: number;
  failed: number;
  state: 'idle' | 'off' | 'paused' | 'offline' | 'error';
}

/** One full sync: send queued changes, then fetch what changed. Safe to call often. */
export function syncOnce(remote: Remote): Promise<SyncResult> {
  if (!running) running = doSync(remote).finally(() => (running = null));
  return running;
}

async function doSync(remote: Remote): Promise<SyncResult> {
  const result: SyncResult = { pushed: 0, pulled: 0, failed: 0, state: 'idle' };
  const userId = await remote.getUserId().catch(() => null);
  if (!userId) {
    setSyncStatus({ state: 'off', pending: await db.outbox.count() });
    return { ...result, state: 'off' };
  }
  setSyncStatus({ state: 'syncing' });
  try {
    await pushPhotos(remote, userId);
    result.pushed = await push(remote, userId);
    result.pulled = await pull(remote);
    await pullPhotos(remote);
    const ts = nowIso();
    await setMeta('lastSyncedAt', ts);
    setSyncStatus({ state: 'idle', lastSyncedAt: ts, pending: await db.outbox.count() });
  } catch (e) {
    const kind = e instanceof RemoteError ? e.kind : 'other';
    result.state = kind === 'auth' ? 'off' : kind === 'offline' ? 'offline' : kind === 'paused' ? 'paused' : 'error';
    result.failed = await db.outbox.count();
    setSyncStatus({ state: result.state, pending: result.failed, message: e instanceof Error ? e.message : undefined });
  }
  return result;
}

async function push(remote: Remote, userId: string): Promise<number> {
  const now = Date.now();
  const due = (await db.outbox.toArray()).filter((o) => o.next_try_at <= now);
  const byTable = new Map<TableName, OutboxItem[]>();
  for (const o of due) byTable.set(o.table, [...(byTable.get(o.table) ?? []), o]);
  let pushed = 0;
  // Settings first, then the rest in a fixed order.
  for (const table of SYNCED_TABLES) {
    const items = byTable.get(table);
    if (!items) continue;
    for (let i = 0; i < items.length; i += BATCH) {
      const chunk = items.slice(i, i + BATCH);
      const records: Base[] = [];
      for (const o of chunk) {
        const r = (await db.table(table).get(o.record_id)) as Base | undefined;
        if (r) records.push(r);
        else await db.outbox.delete(o.key);
      }
      if (!records.length) continue;
      try {
        // Upsert by id: sending the same change twice gives the same result, so retries never repeat a change.
        await remote.upsert(table, records.map((r) => toRemoteRow(table, r, userId)));
      } catch (e) {
        await db.transaction('rw', db.outbox, async () => {
          for (const o of chunk) {
            const cur = await db.outbox.get(o.key);
            if (cur) await db.outbox.put({ ...cur, attempts: cur.attempts + 1, next_try_at: Date.now() + backoffMs(cur.attempts + 1) });
          }
        });
        throw e;
      }
      // Only clear the queue entry if the record did not change while we were sending.
      await db.transaction('rw', [db.table(table), db.outbox], async () => {
        for (const sent of records) {
          const cur = (await db.table(table).get(sent.id)) as Base | undefined;
          if (cur && cur.updated_at === sent.updated_at) {
            await db.outbox.delete(`${table}:${sent.id}`);
            if (!cur.user_id) await db.table(table).put({ ...cur, user_id: userId });
          }
        }
      });
      pushed += records.length;
    }
  }
  return pushed;
}

async function pull(remote: Remote): Promise<number> {
  let pulled = 0;
  for (const table of SYNCED_TABLES) {
    let since = await getMeta<string | null>(`pull:${table}`, null);
    for (;;) {
      const page = await remote.pull(table, since, PAGE);
      if (page.rows.length) {
        await db.transaction('rw', [db.table(table), db.outbox], async () => {
          for (const incoming of page.rows) {
            const { server_updated_at: _s, ...rec } = incoming;
            const local = (await db.table(table).get(rec.id)) as Base | undefined;
            const merged = mergeRecord(local, rec as Base);
            if (merged !== local) {
              // Keep server-owned fields fresh even when our copy wins.
              await db.table(table).put(merged);
              pulled++;
            } else if (local && table === 'reminders' && (rec as { sent_at?: string }).sent_at) {
              await db.table(table).put({ ...local, sent_at: (rec as { sent_at?: string }).sent_at });
            }
          }
        });
      }
      if (page.cursor) {
        since = page.cursor;
        await setMeta(`pull:${table}`, since);
      }
      if (page.rows.length < PAGE) break;
    }
  }
  return pulled;
}

export function photoPath(userId: string, id: string): string {
  return `${userId}/${id}.jpg`;
}

async function pushPhotos(remote: Remote, userId: string) {
  const pending = (await db.photos.toArray()).filter((p) => !p.uploaded);
  for (const p of pending) {
    const item = await db.vision_items.get(p.id);
    if (!item || item.deleted_at) continue;
    const path = photoPath(userId, p.id);
    await remote.uploadPhoto(path, p.blob);
    await db.photos.update(p.id, { uploaded: true });
    if (item.photo_path !== path) await patch('vision_items', item.id, { photo_path: path });
  }
}

async function pullPhotos(remote: Remote) {
  const items = (await db.vision_items.toArray()).filter((v) => !v.deleted_at && v.kind === 'photo' && v.photo_path);
  for (const v of items) {
    if (await db.photos.get(v.id)) continue;
    try {
      const blob = await remote.downloadPhoto(v.photo_path!);
      await db.photos.put({ id: v.id, blob, uploaded: true });
    } catch {
      // Try again next time.
    }
  }
}

/** Forget sync cursors, e.g. after logging into a different account. */
export async function resetSyncCursors() {
  for (const t of SYNCED_TABLES) await db.meta.delete(`pull:${t}`);
}
