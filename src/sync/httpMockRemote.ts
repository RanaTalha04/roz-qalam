import type { TableName } from '../data/types';
import { classifyError, RemoteError, type PullPage, type Remote } from './remote';

/**
 * Talks to scripts/mock-sync-server.mjs, a local stand-in for Supabase.
 * Used by end-to-end tests and for trying sync without an account.
 */
export class HttpMockRemote implements Remote {
  name = 'mock' as const;
  constructor(private base: string) {}
  private get user() {
    return localStorage.getItem('roz-mock-user');
  }
  private async req(path: string, init?: RequestInit) {
    let res: Response;
    try {
      res = await fetch(this.base + path, { ...init, headers: { 'content-type': 'application/json', 'x-user': this.user ?? '', ...(init?.headers ?? {}) } });
    } catch (e) {
      throw classifyError(e);
    }
    if (!res.ok) throw classifyError(new Error(res.statusText), res.status);
    return res;
  }
  async getUserId() {
    return this.user;
  }
  async getEmail() {
    return this.user ? this.user + '@mock.local' : null;
  }
  async signIn(email: string, password: string) {
    if (!password) throw new RemoteError('auth', 'That email or password did not match.');
    localStorage.setItem('roz-mock-user', email.split('@')[0]);
  }
  async signUp(email: string, password: string) {
    await this.signIn(email, password);
    return 'signed-in' as const;
  }
  async signOut() {
    localStorage.removeItem('roz-mock-user');
  }
  async upsert(table: TableName, rows: Record<string, unknown>[]) {
    await this.req(`/upsert/${table}`, { method: 'POST', body: JSON.stringify(rows) });
  }
  async pull(table: TableName, since: string | null, limit: number): Promise<PullPage> {
    const res = await this.req(`/pull/${table}?limit=${limit}${since ? '&since=' + encodeURIComponent(since) : ''}`);
    return res.json();
  }
  async uploadPhoto(path: string, blob: Blob) {
    await this.req(`/photo/${encodeURIComponent(path)}`, { method: 'PUT', body: blob, headers: { 'content-type': blob.type } });
  }
  async downloadPhoto(path: string) {
    return (await this.req(`/photo/${encodeURIComponent(path)}`)).blob();
  }
  async photoUsageBytes() {
    return (await (await this.req('/usage')).json()).bytes as number;
  }
}
