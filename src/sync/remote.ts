import type { Base, TableName } from '../data/types';

// The sync engine only talks to this interface. The real one uses Supabase;
// tests and local runs use stand-ins. Screens never use it directly.

export type RemoteErrorKind = 'offline' | 'paused' | 'auth' | 'other';
export class RemoteError extends Error {
  constructor(public kind: RemoteErrorKind, message: string) {
    super(message);
  }
}

export interface PullPage {
  rows: (Base & { server_updated_at?: string })[];
  cursor: string | null; // newest server_updated_at seen
}

export interface Remote {
  name: 'supabase' | 'mock' | 'memory';
  getUserId(): Promise<string | null>;
  getEmail(): Promise<string | null>;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<'signed-in' | 'check-email'>;
  signOut(): Promise<void>;
  upsert(table: TableName, rows: Record<string, unknown>[]): Promise<void>;
  pull(table: TableName, since: string | null, limit: number): Promise<PullPage>;
  uploadPhoto(path: string, blob: Blob): Promise<void>;
  downloadPhoto(path: string): Promise<Blob>;
  photoUsageBytes(): Promise<number | null>;
}

/** Turn a failed request into a calm, known kind of problem. */
export function classifyError(e: unknown, status?: number): RemoteError {
  if (e instanceof RemoteError) return e;
  const online = typeof navigator === 'undefined' ? true : navigator.onLine;
  if (!online) return new RemoteError('offline', 'You are offline.');
  if (status === 401 || status === 403) return new RemoteError('auth', 'Please log in again.');
  // A paused free project does not answer, or answers with a 5xx/540 code.
  if (status === undefined || status >= 500) return new RemoteError('paused', 'Sync is paused.');
  return new RemoteError('other', 'Sync had a problem.');
}
