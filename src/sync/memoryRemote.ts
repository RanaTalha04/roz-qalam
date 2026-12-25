import type { Base, TableName } from '../data/types';
import { RemoteError, type PullPage, type Remote } from './remote';

/**
 * An in-memory stand-in for the server, used by tests.
 * It behaves like the real database: upsert by (user_id, id), a server clock for pulls,
 * and server-owned fields that the app cannot overwrite.
 */
export class MemoryRemote implements Remote {
  name = 'memory' as const;
  tables = new Map<string, Map<string, Record<string, unknown>>>();
  photos = new Map<string, Blob>();
  failNext = 0;
  failKind: 'offline' | 'paused' = 'paused';
  upsertCalls = 0;
  private tick = 0;
  constructor(public userId: string | null = 'user-a') {}

  private maybeFail() {
    if (this.failNext > 0) {
      this.failNext--;
      throw new RemoteError(this.failKind, 'stand-in failure');
    }
  }
  private serverNow(): string {
    this.tick++;
    return new Date(Date.UTC(2030, 0, 1) + this.tick).toISOString();
  }
  table(t: string) {
    if (!this.tables.has(t)) this.tables.set(t, new Map());
    return this.tables.get(t)!;
  }
  async getUserId() {
    return this.userId;
  }
  async getEmail() {
    return this.userId ? `${this.userId}@test.local` : null;
  }
  async signIn() {
    this.userId = 'user-a';
  }
  async signUp() {
    this.userId = 'user-a';
    return 'signed-in' as const;
  }
  async signOut() {
    this.userId = null;
  }
  async upsert(table: TableName, rows: Record<string, unknown>[]) {
    this.maybeFail();
    this.upsertCalls++;
    const t = this.table(table);
    for (const r of rows) {
      if (r.user_id !== this.userId) throw new RemoteError('auth', 'row-level security');
      const key = `${r.user_id}:${r.id}`;
      const old = t.get(key);
      const next: Record<string, unknown> = { ...old, ...r, server_updated_at: this.serverNow() };
      if (table === 'reminders') {
        // Same rule as the database trigger: a new fire time resets sent_at.
        next.sent_at = old && old.fire_at === r.fire_at ? old.sent_at ?? null : null;
      }
      t.set(key, next);
    }
  }
  async pull(table: TableName, since: string | null, limit: number): Promise<PullPage> {
    this.maybeFail();
    const rows = [...this.table(table).values()]
      .filter((r) => r.user_id === this.userId && (!since || (r.server_updated_at as string) > since))
      .sort((a, b) => ((a.server_updated_at as string) < (b.server_updated_at as string) ? -1 : 1))
      .slice(0, limit) as unknown as PullPage['rows'];
    return { rows, cursor: rows.length ? (rows[rows.length - 1].server_updated_at as string) : since };
  }
  async uploadPhoto(path: string, blob: Blob) {
    this.maybeFail();
    this.photos.set(path, blob);
  }
  async downloadPhoto(path: string) {
    const b = this.photos.get(path);
    if (!b) throw new RemoteError('other', 'not found');
    return b;
  }
  async photoUsageBytes() {
    let n = 0;
    for (const b of this.photos.values()) n += b.size;
    return n;
  }
  /** What the server holds for a record. */
  get(table: TableName, id: string): (Base & Record<string, unknown>) | undefined {
    return this.table(table).get(`${this.userId}:${id}`) as (Base & Record<string, unknown>) | undefined;
  }
  /** Simulate an edit made on another device. */
  serverEdit(table: TableName, id: string, changes: Record<string, unknown>) {
    const t = this.table(table);
    const key = `${this.userId}:${id}`;
    t.set(key, { ...t.get(key), ...changes, server_updated_at: this.serverNow() });
  }
}
