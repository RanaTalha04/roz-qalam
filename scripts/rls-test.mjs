// Checks that row-level security and private photo storage keep each account's data private.
// Runs against LOCAL Supabase (npx supabase start). Makes two throwaway test users.
// Usage: npm run test:rls
import { createClient } from '@supabase/supabase-js';
import { execSync } from 'node:child_process';

const env = Object.fromEntries(
  execSync('npx supabase status -o env', { encoding: 'utf8' })
    .split('\n')
    .map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2]]),
);
const url = env.API_URL;
const anon = env.ANON_KEY ?? env.PUBLISHABLE_KEY;
const service = env.SERVICE_ROLE_KEY ?? env.SECRET_KEY;
if (!url || !anon || !service) throw new Error('Local Supabase is not running. Run: npx supabase start');
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error('Refusing to run against a non-local project.');

const admin = createClient(url, service, { auth: { persistSession: false } });
let failures = 0;
const check = (ok, what) => {
  console.log((ok ? '  ok   ' : '  FAIL ') + what);
  if (!ok) failures++;
};

async function user(tag) {
  const email = `rls-${tag}-${Date.now()}@test.local`;
  const password = 'test-password-' + Math.random().toString(36).slice(2);
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const c = createClient(url, anon, { auth: { persistSession: false } });
  const { error: e2 } = await c.auth.signInWithPassword({ email, password });
  if (e2) throw e2;
  return { id: data.user.id, c };
}

const now = new Date().toISOString();
const base = (uid, id) => ({ id, user_id: uid, created_at: now, updated_at: now, deleted_at: null });

const A = await user('a');
const B = await user('b');
console.log('Row-level security, two test users');

const tables = {
  tasks: { title: 'A secret task', date: '2026-03-10', time: null, easy: false, top: false, done_at: null, rolled_from: null, notes: '' },
  journal_entries: { date: '2026-03-10', kind: 'day', text: 'A private journal line' },
  expenses: { date: '2026-03-10', paisa: 25000, category: 'Food', note: 'lunch' },
  reminders: { kind: 'task', ref_id: 't1', fire_at: now, title: 'Secret', sent_at: null },
};
for (const [t, fields] of Object.entries(tables)) {
  const { error } = await A.c.from(t).upsert({ ...base(A.id, 'r1'), ...fields }, { onConflict: 'user_id,id' });
  check(!error, `A can save own ${t}` + (error ? ` (${error.message})` : ''));
  const { data: seen } = await B.c.from(t).select('*');
  check((seen ?? []).length === 0, `B cannot read A's ${t}`);
  const { data: upd } = await B.c.from(t).update({ deleted_at: now }).eq('user_id', A.id).select();
  check((upd ?? []).length === 0, `B cannot change A's ${t}`);
  const { error: insErr } = await B.c.from(t).insert({ ...base(A.id, 'r2'), ...fields });
  check(!!insErr, `B cannot write rows as A in ${t}`);
  const { data: del } = await B.c.from(t).delete().eq('user_id', A.id).select();
  check((del ?? []).length === 0, `B cannot delete A's ${t}`);
}
const { data: anonSeen } = await createClient(url, anon, { auth: { persistSession: false } }).from('tasks').select('*');
check((anonSeen ?? []).length === 0, 'Logged-out visitor cannot read any tasks');

// The app cannot set sent_at itself (server-owned).
await A.c.from('reminders').update({ sent_at: now }).eq('id', 'r1');
const { data: rem } = await A.c.from('reminders').select('sent_at').eq('id', 'r1').single();
check(rem?.sent_at === null, 'App cannot mark its own reminder as sent');

console.log('Private photo storage');
const img = new Blob([new Uint8Array([255, 216, 255, 0, 1, 2])], { type: 'image/jpeg' });
const up = await A.c.storage.from('vision').upload(`${A.id}/p1.jpg`, img, { upsert: true, contentType: 'image/jpeg' });
check(!up.error, 'A can upload to own folder' + (up.error ? ` (${up.error.message})` : ''));
const bRead = await B.c.storage.from('vision').download(`${A.id}/p1.jpg`);
check(!!bRead.error, "B cannot download A's photo");
const bUp = await B.c.storage.from('vision').upload(`${A.id}/evil.jpg`, img, { contentType: 'image/jpeg' });
check(!!bUp.error, "B cannot upload into A's folder");
const bList = await B.c.storage.from('vision').list(A.id);
check((bList.data ?? []).length === 0, "B cannot list A's photos");
const pub = await fetch(`${url}/storage/v1/object/public/vision/${A.id}/p1.jpg`);
check(!pub.ok, 'Photos have no public link');

await admin.auth.admin.deleteUser(A.id);
await admin.auth.admin.deleteUser(B.id);
console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll security checks passed.');
process.exit(failures ? 1 : 0);
