import { useEffect, useState } from 'react';
import { PRAYERS, type Settings } from '../../data/types';
import { useLive } from '../../ui/useLive';
import { PRAYER_LABELS } from '../prayers/rules';
import { saveSettings } from '../settings/repo';
import { disablePush, enablePush, guessDeviceKind, notifyState, thisDeviceSubscription, type NotifyState } from './push';

export function RemindersCard({ settings }: { settings: Settings }) {
  const [state, setState] = useState<NotifyState>(() => notifyState());
  const [busy, setBusy] = useState(false);
  const sub = useLive(() => thisDeviceSubscription(), [], null as Awaited<ReturnType<typeof thisDeviceSubscription>>);
  const kind = guessDeviceKind();
  useEffect(() => setState(notifyState()), [sub]);

  return (
    <section className="card" aria-labelledby="rem-h" id="reminders">
      <h2 id="rem-h">Reminders</h2>
      <p className="small muted">Each task with a time gets one gentle reminder. Nothing repeats.</p>

      {state === 'unsupported' && <p className="small">This browser cannot show reminders when the app is closed. Chrome on Android works best.</p>}
      {state === 'no-key' && <p className="small">Reminders are not set up yet (no push key). See SETUP.md, step 5.</p>}
      {state === 'denied' && (
        <p className="small" role="status">
          Notifications are blocked for this app. To allow them: open the browser menu, tap the lock or site settings next to the address, then Notifications → Allow. On Android you can also check Settings → Apps → Chrome → Notifications.
        </p>
      )}
      {(state === 'default' || state === 'granted') && (
        <div className="row" style={{ marginBottom: 8 }}>
          {sub ? (
            <>
              <span className="small">
                On for this {sub.device_kind === 'phone' ? 'phone' : 'computer'}.
              </span>
              <button
                className="btn ghost small"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await disablePush();
                  setBusy(false);
                }}
              >
                Turn off here
              </button>
            </>
          ) : (
            <button
              className="btn small"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setState(await enablePush(kind));
                setBusy(false);
              }}
            >
              Turn on reminders on this {kind}
            </button>
          )}
        </div>
      )}
      {sub && sub.device_kind === 'computer' && !settings.push_to_computer && (
        <p className="small muted">This computer is saved, but reminders only go to your phone. Turn on "Also send to my computer" below.</p>
      )}

      <label className="switch">
        <span>Also send to my computer</span>
        <input type="checkbox" checked={settings.push_to_computer} onChange={(e) => saveSettings({ push_to_computer: e.target.checked })} />
      </label>
      <label className="switch">
        <span>Hide task names in notifications</span>
        <input type="checkbox" checked={settings.hide_task_names} onChange={(e) => saveSettings({ hide_task_names: e.target.checked })} />
      </label>
      <label className="switch">
        <span>Keep journal and money out of notifications</span>
        <input type="checkbox" checked={settings.hide_private_in_notifications} onChange={(e) => saveSettings({ hide_private_in_notifications: e.target.checked })} />
      </label>

      <h3>Prayer reminders</h3>
      <p className="small muted">Off unless you switch one on. The Asr reminder uses the Hanafi time.</p>
      {PRAYERS.map((p) => (
        <label className="switch" key={p}>
          <span>{PRAYER_LABELS[p]}</span>
          <input
            type="checkbox"
            checked={settings.prayer_reminders[p]}
            onChange={(e) => saveSettings({ prayer_reminders: { ...settings.prayer_reminders, [p]: e.target.checked } })}
          />
        </label>
      ))}
    </section>
  );
}
