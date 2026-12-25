import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan';
import type { PrayerName } from '../../data/types';

/** Lahore, used unless I allow phone location. Change here to set another default city. */
export const LAHORE = { latitude: 31.5204, longitude: 74.3587, label: 'Lahore' };

export interface Coords {
  latitude: number;
  longitude: number;
  label?: string;
}

export interface DayPrayerTimes {
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date; // standard (Shafi'i, Maliki, Hanbali): shadow = 1x
  asrHanafi: Date; // Hanafi: shadow = 2x
  maghrib: Date;
  isha: Date;
}

/**
 * Prayer times for a calendar day, worked out on this device.
 * Method: University of Islamic Sciences, Karachi (Fajr 18°, Isha 18°).
 * `day` is a plain "YYYY-MM-DD" in the user's time zone.
 */
export function prayerTimes(day: string, coords: Coords = LAHORE): DayPrayerTimes {
  const [y, m, d] = day.split('-').map(Number);
  // adhan reads the calendar date from the local parts of this Date.
  const date = new Date(y, m - 1, d, 12);
  const c = new Coordinates(coords.latitude, coords.longitude);
  const std = CalculationMethod.Karachi();
  std.madhab = Madhab.Shafi;
  const han = CalculationMethod.Karachi();
  han.madhab = Madhab.Hanafi;
  const a = new PrayerTimes(c, date, std);
  const b = new PrayerTimes(c, date, han);
  return {
    fajr: a.fajr,
    sunrise: a.sunrise,
    dhuhr: a.dhuhr,
    asr: a.asr,
    asrHanafi: b.asr,
    maghrib: a.maghrib,
    isha: a.isha,
  };
}

export const PRAYER_LABELS: Record<PrayerName, string> = {
  fajr: 'Fajr',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha',
};

/** The next prayer from now, just to gently highlight it. Never used to mark anything late. */
export function nextPrayer(times: DayPrayerTimes, now: Date): PrayerName | null {
  const order: [PrayerName, Date][] = [
    ['fajr', times.fajr],
    ['dhuhr', times.dhuhr],
    ['asr', times.asr],
    ['maghrib', times.maghrib],
    ['isha', times.isha],
  ];
  return order.find(([, t]) => t.getTime() > now.getTime())?.[0] ?? null;
}

export function prayerLogId(day: string, prayer: PrayerName): string {
  return `prayer-${day}-${prayer}`;
}
