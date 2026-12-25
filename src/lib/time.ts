// Time helpers. Exact moments are stored as UTC ISO strings.
// Calendar days are plain "YYYY-MM-DD" strings in the user's time zone.

export const DEFAULT_TZ = 'Asia/Karachi';

/** Calendar day (YYYY-MM-DD) for a moment, in a time zone. */
export function dayInTz(date: Date, tz: string = DEFAULT_TZ): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function today(tz: string = DEFAULT_TZ, now: Date = new Date()): string {
  return dayInTz(now, tz);
}

/** Offset of a time zone from UTC at a moment, in minutes (Karachi = +300). */
export function tzOffsetMinutes(date: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return Math.round((asUtc - date.getTime()) / 60000);
}

/** Turn a local day + "HH:MM" in a time zone into a UTC ISO string. */
export function localToUtcIso(day: string, time: string, tz: string = DEFAULT_TZ): string {
  const [y, m, d] = day.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const offset = tzOffsetMinutes(new Date(guess), tz);
  let result = guess - offset * 60000;
  // Second pass handles zones with daylight saving changes near the moment.
  const offset2 = tzOffsetMinutes(new Date(result), tz);
  if (offset2 !== offset) result = guess - offset2 * 60000;
  return new Date(result).toISOString();
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

/** 0 = Sunday ... 6 = Saturday, for a plain day. */
export function weekdayOf(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** First day of the week containing `day`. weekStart: 1 = Monday, 0 = Sunday. */
export function startOfWeek(day: string, weekStart: 0 | 1 = 1): string {
  const wd = weekdayOf(day);
  const back = (wd - weekStart + 7) % 7;
  return addDays(day, -back);
}

export function weekDays(day: string, weekStart: 0 | 1 = 1): string[] {
  const start = startOfWeek(day, weekStart);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function formatTime(date: Date, tz: string = DEFAULT_TZ, hour12 = true): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour: hour12 ? 'numeric' : '2-digit',
    minute: '2-digit',
    hour12,
  })
    .format(date)
    .replace(/\s?(am|pm)$/i, (s) => s.toUpperCase());
}

/** Format a plain "HH:MM" for display. */
export function formatHHMM(time: string, hour12 = true): string {
  if (!hour12) return time;
  const [h, m] = time.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatDay(day: string, opts: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', { ...opts, timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function monthOf(day: string): string {
  return day.slice(0, 7);
}
