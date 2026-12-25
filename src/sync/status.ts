// A tiny shared status for the sync engine, so the screen can show calm messages.
export type SyncState = 'off' | 'idle' | 'syncing' | 'paused' | 'error' | 'offline';
export interface SyncStatus {
  state: SyncState;
  lastSyncedAt: string | null;
  pending: number;
  message?: string;
}

let status: SyncStatus = { state: 'off', lastSyncedAt: null, pending: 0 };
const listeners = new Set<(s: SyncStatus) => void>();

export function getSyncStatus(): SyncStatus {
  return status;
}
export function setSyncStatus(next: Partial<SyncStatus>) {
  status = { ...status, ...next };
  listeners.forEach((l) => l(status));
}
export function onSyncStatus(fn: (s: SyncStatus) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
