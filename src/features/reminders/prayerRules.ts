import { PRAYERS, type PrayerName } from '../../data/types';
import { PRAYER_LABELS, type DayPrayerTimes } from '../prayers/rules';

export interface PlannedPrayerReminder {
  id: string;
  ref_id: string;
  fire_at: string;
  title: string;
}

export function prayerReminderId(day: string, p: PrayerName): string {
  return `rem-prayer-${day}-${p}`;
}

/**
 * Prayer reminders wanted for the coming days. Off by default; one switch per prayer.
 * Asr uses the Hanafi time (the later one), so the reminder never comes too early for anyone.
 */
export function planPrayerReminders(
  enabled: Record<PrayerName, boolean>,
  days: { day: string; times: DayPrayerTimes }[],
  now: Date,
): PlannedPrayerReminder[] {
  const out: PlannedPrayerReminder[] = [];
  for (const { day, times } of days) {
    for (const p of PRAYERS) {
      if (!enabled[p]) continue;
      const at = p === 'asr' ? times.asrHanafi : times[p];
      if (at.getTime() <= now.getTime()) continue;
      out.push({ id: prayerReminderId(day, p), ref_id: `${day}:${p}`, fire_at: at.toISOString(), title: `${PRAYER_LABELS[p]} time` });
    }
  }
  return out;
}
