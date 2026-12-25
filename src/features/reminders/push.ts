import { db } from '../../data/db';
import { getMeta, make, now, patch, put, setMeta } from '../../data/store';

export type NotifyState = 'unsupported' | 'default' | 'granted' | 'denied' | 'no-key';

export function notifyState(): NotifyState {
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) return 'unsupported';
  if (!import.meta.env.VITE_VAPID_PUBLIC_KEY) return 'no-key';
  return Notification.permission as NotifyState;
}

export function guessDeviceKind(): 'phone' | 'computer' {
  return /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ? 'phone' : 'computer';
}

function keyToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function b64(buf: ArrayBuffer | null): string {
  if (!buf) return '';
  return btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/** Turn on reminders for this device. Asks for permission only when I press the button. */
export async function enablePush(kind: 'phone' | 'computer'): Promise<NotifyState> {
  const state = notifyState();
  if (state === 'unsupported' || state === 'no-key') return state;
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return perm as NotifyState;
  const reg = await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(import.meta.env.VITE_VAPID_PUBLIC_KEY!) }));
  const id = await getMeta<string | null>('pushSubId', null);
  const existing = id ? await db.push_subscriptions.get(id) : undefined;
  const rec = existing ?? make('push_subscriptions', { endpoint: '', p256dh: '', auth: '', device_kind: kind, label: '' });
  const saved = await put('push_subscriptions', {
    ...rec,
    endpoint: sub.endpoint,
    p256dh: b64(sub.getKey('p256dh')),
    auth: b64(sub.getKey('auth')),
    device_kind: kind,
    label: kind === 'phone' ? 'My phone' : 'My computer',
    deleted_at: null,
  });
  await setMeta('pushSubId', saved.id);
  return 'granted';
}

export async function disablePush(): Promise<void> {
  const reg = await navigator.serviceWorker.getRegistration();
  await (await reg?.pushManager.getSubscription())?.unsubscribe();
  const id = await getMeta<string | null>('pushSubId', null);
  if (id) await patch('push_subscriptions', id, { deleted_at: now().toISOString() });
  await setMeta('pushSubId', null);
}

export async function thisDeviceSubscription() {
  const id = await getMeta<string | null>('pushSubId', null);
  const rec = id ? await db.push_subscriptions.get(id) : undefined;
  return rec && !rec.deleted_at ? rec : null;
}
