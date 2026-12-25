// Supabase Edge Function: sends one Web Push per due reminder.
// Called only by the database (private.dispatch_due_reminders) with a shared secret.
// It never logs reminder text, journal text, money or passwords.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import webpush from 'npm:web-push@3.6.7';

const SECRET = Deno.env.get('SEND_PUSH_SECRET') ?? '';
const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC_KEY') ?? '';
const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY') ?? '';
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:owner@example.com';

webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

interface Claimed {
  user_id: string;
  id: string;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST' || !SECRET || req.headers.get('x-roz-secret') !== SECRET) {
    return new Response('no', { status: 401 });
  }
  const { reminders } = (await req.json()) as { reminders: Claimed[] };
  let sent = 0;
  let skipped = 0;
  for (const c of reminders ?? []) {
    // Mark as sent FIRST, only if nobody else did. This is what prevents duplicates.
    const { data: rem } = await admin
      .from('reminders')
      .update({ sent_at: new Date().toISOString() })
      .eq('user_id', c.user_id)
      .eq('id', c.id)
      .is('sent_at', null)
      .is('deleted_at', null)
      .select('kind, ref_id, title')
      .maybeSingle();
    if (!rem) {
      skipped++;
      continue;
    }
    if (rem.kind === 'task') {
      // Cancelled if the task is done or deleted.
      const { data: task } = await admin.from('tasks').select('done_at, deleted_at').eq('user_id', c.user_id).eq('id', rem.ref_id).maybeSingle();
      if (!task || task.done_at || task.deleted_at) {
        skipped++;
        continue;
      }
    }
    const { data: settings } = await admin.from('settings').select('push_to_computer, hide_task_names').eq('user_id', c.user_id).maybeSingle();
    const { data: subs } = await admin.from('push_subscriptions').select('id, endpoint, p256dh, auth, device_kind').eq('user_id', c.user_id).is('deleted_at', null);
    const targets = (subs ?? []).filter((s) => s.device_kind === 'phone' || settings?.push_to_computer);
    const body = rem.kind === 'task' && settings?.hide_task_names ? 'A task is due' : rem.title;
    const payload = JSON.stringify({ title: rem.kind === 'prayer' ? 'Prayer time' : 'Roz Qalam', body, tag: c.id, url: '/#/today' });
    for (const s of targets) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600, urgency: 'high' });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) {
          // The browser removed this subscription. Stop using it.
          await admin.from('push_subscriptions').update({ deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('user_id', c.user_id).eq('id', s.id);
        }
        console.log('push failed', code ?? 'network'); // no content in logs
      }
    }
  }
  return Response.json({ sent, skipped });
});
