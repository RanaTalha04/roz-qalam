import { db } from './db';
import { mergeRecord } from '../sync/merge';
import { SYNCED_TABLES, type Base, type TableName } from './types';
import { nowIso, setMeta } from './store';

// One backup file with everything, photos included.
// The file is NOT locked or encrypted. Anyone who has it can read it.

export const BACKUP_FORMAT = 'roz-qalam-backup';
export const BACKUP_VERSION = 1;

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: number;
  exported_at: string;
  tables: Partial<Record<TableName, Base[]>>;
  photos: Record<string, string>; // vision item id -> data URL
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${blob.type || 'application/octet-stream'};base64,${btoa(bin)}`;
}

export function dataUrlToBlob(url: string): Blob {
  const [head, b64] = url.split(',');
  const type = head.match(/data:([^;]+)/)?.[1] ?? 'application/octet-stream';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

export async function exportBackup(): Promise<BackupFile> {
  const tables: BackupFile['tables'] = {};
  for (const name of SYNCED_TABLES) {
    // Keep deleted records too, so a restore keeps them deleted.
    tables[name] = (await db.table(name).toArray()) as Base[];
  }
  const photos: Record<string, string> = {};
  for (const p of await db.photos.toArray()) photos[p.id] = await blobToDataUrl(p.blob);
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exported_at: nowIso(), tables, photos };
}

export async function exportBackupBlob(): Promise<Blob> {
  const data = await exportBackup();
  await setMeta('lastBackupAt', data.exported_at);
  return new Blob([JSON.stringify(data)], { type: 'application/json' });
}

export function backupFileName(day: string): string {
  return `roz-qalam-backup-${day}.json`;
}

export interface RestoreResult {
  added: number;
  updated: number;
  kept: number;
  photos: number;
}

/**
 * Restore from a backup file. It merges: for each record the newest edit wins,
 * and deleted items stay deleted. Nothing newer on this device is lost.
 * Restored records are queued for sync.
 */
export async function restoreBackup(raw: unknown): Promise<RestoreResult> {
  const file = raw as BackupFile;
  if (!file || file.format !== BACKUP_FORMAT || typeof file.tables !== 'object') {
    throw new Error('This file is not a Roz Qalam backup.');
  }
  if (file.version > BACKUP_VERSION) throw new Error('This backup is from a newer version of the app. Please update the app first.');
  const result: RestoreResult = { added: 0, updated: 0, kept: 0, photos: 0 };
  const known = new Set<string>(SYNCED_TABLES);
  await db.transaction('rw', [...SYNCED_TABLES.map((t) => db.table(t)), db.outbox, db.photos], async () => {
    for (const [name, rows] of Object.entries(file.tables)) {
      if (!known.has(name) || !Array.isArray(rows)) continue;
      const table = db.table(name);
      for (const incoming of rows) {
        if (!incoming || typeof incoming.id !== 'string') continue;
        const local = (await table.get(incoming.id)) as Base | undefined;
        const merged = mergeRecord(local, incoming);
        if (merged === local) {
          result.kept++;
          continue;
        }
        if (local) result.updated++;
        else result.added++;
        await table.put(merged);
        await db.outbox.put({ key: `${name}:${merged.id}`, table: name as TableName, record_id: merged.id, queued_at: nowIso(), attempts: 0, next_try_at: 0 });
      }
    }
    for (const [id, url] of Object.entries(file.photos ?? {})) {
      if (await db.photos.get(id)) continue;
      await db.photos.put({ id, blob: dataUrlToBlob(url), uploaded: false });
      result.photos++;
    }
  });
  return result;
}
