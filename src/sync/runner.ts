import { liveQuery } from 'dexie';
import { db } from '../data/db';
import { syncOnce } from './engine';
import type { Remote } from './remote';
import { setSyncStatus } from './status';

let remotePromise: Promise<Remote | null> | null = null;

/** Picks the server from settings in .env. No settings = this device only. */
export function getRemote(): Promise<Remote | null> {
  if (!remotePromise) {
    remotePromise = (async () => {
      const env = import.meta.env;
      if (env.VITE_SYNC_MODE === 'mock') {
        const { HttpMockRemote } = await import('./httpMockRemote');
        return new HttpMockRemote(env.VITE_MOCK_URL || 'http://localhost:8787');
      }
      if (env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY) {
        // Loaded only when needed, so the Today page opens fast.
        const { SupabaseRemote } = await import('./supabaseRemote');
        return new SupabaseRemote(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY);
      }
      return null;
    })();
  }
  return remotePromise;
}

export async function syncNow() {
  const remote = await getRemote();
  if (!remote) {
    setSyncStatus({ state: 'off', pending: await db.outbox.count() });
    return null;
  }
  if (!navigator.onLine) {
    setSyncStatus({ state: 'offline', pending: await db.outbox.count() });
    return null;
  }
  return syncOnce(remote);
}

let started = false;
/** Sync on start, when back online, every minute while open, and soon after each change. */
export function startSync() {
  if (started) return;
  started = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const soon = (ms = 2500) => {
    clearTimeout(timer);
    timer = setTimeout(() => syncNow().catch(() => {}), ms);
  };
  soon(800);
  window.addEventListener('online', () => soon(500));
  window.addEventListener('offline', () => setSyncStatus({ state: 'offline' }));
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && soon(500));
  setInterval(() => document.visibilityState === 'visible' && soon(0), 60_000);
  liveQuery(() => db.outbox.count()).subscribe((n) => {
    setSyncStatus({ pending: n });
    if (n > 0) soon();
  });
}
