import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { TableName } from '../data/types';
import { classifyError, RemoteError, type PullPage, type Remote } from './remote';

const BUCKET = 'vision';

/** The real server. Only the sync layer imports this file. */
export class SupabaseRemote implements Remote {
  name = 'supabase' as const;
  client: SupabaseClient;

  constructor(url: string, anonKey: string) {
    this.client = createClient(url, anonKey, {
      // Stay logged in on my own devices.
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'roz-qalam-auth' },
    });
  }

  async getUserId() {
    const { data } = await this.client.auth.getSession();
    return data.session?.user.id ?? null;
  }
  async getEmail() {
    const { data } = await this.client.auth.getSession();
    return data.session?.user.email ?? null;
  }
  async signIn(email: string, password: string) {
    const { error } = await this.client.auth.signInWithPassword({ email, password });
    if (error) throw new RemoteError(error.status === 400 ? 'auth' : classifyError(error, error.status).kind, friendlyAuth(error.message));
  }
  async signUp(email: string, password: string) {
    const { data, error } = await this.client.auth.signUp({ email, password });
    if (error) throw new RemoteError('auth', friendlyAuth(error.message));
    return data.session ? ('signed-in' as const) : ('check-email' as const);
  }
  async signOut() {
    await this.client.auth.signOut();
  }
  async upsert(table: TableName, rows: Record<string, unknown>[]) {
    try {
      const { error, status } = await this.client.from(table).upsert(rows, { onConflict: 'user_id,id' });
      if (error) throw classifyError(error, status || undefined);
    } catch (e) {
      throw classifyError(e);
    }
  }
  async pull(table: TableName, since: string | null, limit: number): Promise<PullPage> {
    try {
      let q = this.client.from(table).select('*').order('server_updated_at', { ascending: true }).limit(limit);
      if (since) q = q.gt('server_updated_at', since);
      const { data, error, status } = await q;
      if (error) throw classifyError(error, status || undefined);
      const rows = (data ?? []) as PullPage['rows'];
      return { rows, cursor: rows.length ? rows[rows.length - 1].server_updated_at ?? since : since };
    } catch (e) {
      throw classifyError(e);
    }
  }
  async uploadPhoto(path: string, blob: Blob) {
    const { error } = await this.client.storage.from(BUCKET).upload(path, blob, { upsert: true, contentType: blob.type || 'image/jpeg' });
    if (error) throw classifyError(error);
  }
  async downloadPhoto(path: string) {
    const { data, error } = await this.client.storage.from(BUCKET).download(path);
    if (error || !data) throw classifyError(error);
    return data;
  }
  async photoUsageBytes() {
    const uid = await this.getUserId();
    if (!uid) return null;
    const { data, error } = await this.client.storage.from(BUCKET).list(uid, { limit: 1000 });
    if (error || !data) return null;
    return data.reduce((n, f) => n + ((f.metadata as { size?: number } | null)?.size ?? 0), 0);
  }
}

function friendlyAuth(msg: string): string {
  if (/invalid login/i.test(msg)) return 'That email or password did not match.';
  if (/signups? not allowed|disabled/i.test(msg)) return 'New sign-ups are turned off for this app.';
  if (/password/i.test(msg)) return 'Please use a longer password (at least 8 characters).';
  return 'Could not log in right now. Please try again.';
}
