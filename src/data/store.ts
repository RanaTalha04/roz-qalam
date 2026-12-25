import { db } from './db';
import type { Base, OutboxItem, TableMap, TableName } from './types';
import { newId } from '../lib/id';

// The only way screens and rules change data: write to IndexedDB first,
// and add the record to the sync queue in the same transaction.

let clock = () => new Date();
/** Tests can control time. */
export function setClock(fn: () => Date) {
  clock = fn;
}
export function nowIso(): string {
  return clock().toISOString();
}
export function now(): Date {
  return clock();
}

/** Tell the screen when the device storage is full, so it can show a simple message. */
function reportWriteError(e: unknown): never {
  const name = (e as { name?: string; inner?: { name?: string } })?.inner?.name ?? (e as { name?: string })?.name;
  if (typeof window !== 'undefined' && name === 'QuotaExceededError') {
    window.dispatchEvent(new CustomEvent('roz-storage-full'));
  }
  throw e;
}

function table<T extends TableName>(name: T) {
  return db.table<TableMap[T], string>(name);
}

/** Make a new record with base fields filled in. */
export function make<T extends TableName>(
  _name: T,
  fields: Omit<TableMap[T], keyof Base> & Partial<Base>,
): TableMap[T] {
  const ts = nowIso();
  return {
    id: newId(),
    user_id: null,
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
    ...fields,
  } as TableMap[T];
}

function outboxRow(name: TableName, id: string): OutboxItem {
  return { key: `${name}:${id}`, table: name, record_id: id, queued_at: nowIso(), attempts: 0, next_try_at: 0 };
}

/** Save a whole record (insert or replace). updated_at is always refreshed. */
export async function put<T extends TableName>(name: T, record: TableMap[T]): Promise<TableMap[T]> {
  const saved = { ...record, updated_at: nowIso() } as TableMap[T];
  await db
    .transaction('rw', [table(name), db.outbox], async () => {
      await table(name).put(saved);
      await db.outbox.put(outboxRow(name, saved.id));
    })
    .catch(reportWriteError);
  return saved;
}

/** Change some fields of a record. */
export async function patch<T extends TableName>(
  name: T,
  id: string,
  changes: Partial<TableMap[T]>,
): Promise<TableMap[T] | undefined> {
  let result: TableMap[T] | undefined;
  await db.transaction('rw', [table(name), db.outbox], async () => {
    const current = await table(name).get(id);
    if (!current) return;
    result = { ...current, ...changes, updated_at: nowIso() } as TableMap[T];
    await table(name).put(result);
    await db.outbox.put(outboxRow(name, id));
  }).catch(reportWriteError);
  return result;
}

/** Soft delete: the record stays with deleted_at set, so the delete can sync. */
export async function remove(name: TableName, id: string): Promise<void> {
  const ts = nowIso();
  await patch(name, id, { deleted_at: ts } as Partial<Base>);
}

/** All records of a table that are not deleted. */
export async function all<T extends TableName>(name: T): Promise<TableMap[T][]> {
  const rows = await table(name).toArray();
  return rows.filter((r) => !r.deleted_at);
}

export async function byIndex<T extends TableName>(name: T, index: string, value: string): Promise<TableMap[T][]> {
  const rows = await table(name).where(index).equals(value).toArray();
  return rows.filter((r) => !r.deleted_at);
}

export async function getMeta<V>(key: string, fallback: V): Promise<V> {
  const row = await db.meta.get(key);
  return row ? (row.value as V) : fallback;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value });
}
