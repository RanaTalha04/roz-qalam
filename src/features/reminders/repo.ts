import { db } from '../../data/db';
import { make, now, patch, put } from '../../data/store';
import type { Settings } from '../../data/types';
import { addDays, today } from '../../lib/time';
import { currentCoords } from '../prayers/repo';
import { prayerTimes } from '../prayers/rules';
import { planPrayerReminders } from './prayerRules';

const DAYS_AHEAD = 7;

/** Keep prayer reminders for the next 7 days in line with the switches. Runs on app open. */
export async function syncPrayerReminders(s: Settings): Promise<void> {
  const coords = await currentCoords(s.use_device_location);
  const start = today(s.timezone, now());
  const days = Array.from({ length: DAYS_AHEAD }, (_, i) => {
    const day = addDays(start, i);
    return { day, times: prayerTimes(day, coords) };
  });
  const wanted = planPrayerReminders(s.prayer_reminders, days, now());
  const wantedIds = new Set(wanted.map((w) => w.id));
  const existing = (await db.reminders.toArray()).filter((r) => r.kind === 'prayer');
  const byId = new Map(existing.map((r) => [r.id, r]));
  for (const w of wanted) {
    const e = byId.get(w.id);
    if (e && !e.deleted_at && e.fire_at === w.fire_at) continue;
    const base = e ?? make('reminders', { kind: 'prayer', ref_id: w.ref_id, fire_at: w.fire_at, title: w.title, sent_at: null });
    await put('reminders', { ...base, id: w.id, fire_at: w.fire_at, title: w.title, deleted_at: null });
  }
  // Switched off: cancel future ones that were not sent yet.
  for (const e of existing) {
    if (!e.deleted_at && !wantedIds.has(e.id) && new Date(e.fire_at).getTime() > now().getTime()) {
      await patch('reminders', e.id, { deleted_at: now().toISOString() });
    }
  }
}
