import { useEffect, useState } from 'react';
import { resetSyncCursors } from '../../sync/engine';
import { RemoteError } from '../../sync/remote';
import { getRemote, syncNow } from '../../sync/runner';
import { useSyncStatus } from './useSyncStatus';

/** Log in with email and password. The session is kept, so I stay logged in on my own devices. */
export function AccountCard() {
  const status = useSyncStatus();
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [form, setForm] = useState({ email: '', password: '' });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const r = await getRemote();
    setConfigured(!!r);
    setEmail(r ? await r.getEmail().catch(() => null) : null);
  }
  useEffect(() => {
    refresh();
  }, []);

  async function act(kind: 'in' | 'up') {
    setBusy(true);
    setMsg('');
    try {
      const r = (await getRemote())!;
      if (kind === 'in') await r.signIn(form.email.trim(), form.password);
      else if ((await r.signUp(form.email.trim(), form.password)) === 'check-email') setMsg('Check your email to confirm, then log in.');
      setForm({ email: '', password: '' });
      await resetSyncCursors();
      await refresh();
      await syncNow();
    } catch (e) {
      setMsg(e instanceof RemoteError ? e.message : 'Could not log in right now. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const last = status.lastSyncedAt ? new Date(status.lastSyncedAt).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit' }) : null;

  return (
    <section className="card" aria-labelledby="acc-h" id="sync">
      <h2 id="acc-h">Sync</h2>
      {configured === false && (
        <p className="small">
          Sync is not set up yet, so everything stays on this device only. That is fine. To use more than one device, follow SETUP.md, then reload the app.
        </p>
      )}
      {configured && email && (
        <>
          <p className="small">
            Logged in as <strong>{email}</strong>.{' '}
            {status.state === 'syncing'
              ? 'Syncing…'
              : status.state === 'paused'
                ? 'Sync is paused. If you use the free Supabase plan, the project may be asleep. See "Resume a paused project" in SETUP.md.'
                : status.state === 'offline'
                  ? 'Offline. Changes will sync when you are back online.'
                  : status.state === 'error'
                    ? 'Sync had a problem. It will try again by itself.'
                    : last
                      ? `Last synced at ${last}.`
                      : ''}
          </p>
          <p className="small muted">{status.pending ? `${status.pending} change${status.pending === 1 ? '' : 's'} waiting to sync.` : 'Everything is synced.'}</p>
          <div className="row">
            <button className="btn ghost small" onClick={() => syncNow()} disabled={busy}>
              Sync now
            </button>
            <button
              className="btn quiet small"
              onClick={async () => {
                await (await getRemote())?.signOut();
                await refresh();
              }}
            >
              Log out
            </button>
          </div>
          <p className="small muted">Logging out keeps your notes on this device.</p>
        </>
      )}
      {configured && !email && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            act('in');
          }}
        >
          <div className="field">
            <label htmlFor="acc-email">Email</label>
            <input id="acc-email" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
          <div className="field">
            <label htmlFor="acc-pw">Password</label>
            <input id="acc-pw" type="password" autoComplete="current-password" minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          </div>
          <div className="row">
            <button className="btn" type="submit" disabled={busy}>
              Log in
            </button>
            <button className="btn ghost" type="button" disabled={busy || !form.email || form.password.length < 8} onClick={() => act('up')}>
              Create my account
            </button>
          </div>
          <p className="small muted">You stay logged in on this device. After making your account, turn off new sign-ups (SETUP.md, step 4).</p>
        </form>
      )}
      {msg && (
        <p role="status" className="small" style={{ marginTop: 8 }}>
          {msg}
        </p>
      )}
    </section>
  );
}
