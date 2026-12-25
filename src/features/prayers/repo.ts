import { db } from '../../data/db';
import { getMeta, make, put, setMeta } from '../../data/store';
import type { PrayerName } from '../../data/types';
import { LAHORE, prayerLogId, type Coords } from './rules';

/** Tick or untick a prayer. Any prayer, any time. Nothing is ever marked late. */
export async function togglePrayer(day: string, prayer: PrayerName): Promise<void> {
  const id = prayerLogId(day, prayer);
  const existing = await db.prayer_logs.get(id);
  if (existing) {
    await put('prayer_logs', { ...existing, done: !existing.done, deleted_at: null });
  } else {
    await put('prayer_logs', make('prayer_logs', { id, date: day, prayer, done: true }));
  }
}

// Location stays on this device only. It is kept in the local "meta" table, which never syncs.
export async function getSavedLocation(): Promise<Coords | null> {
  return getMeta<Coords | null>('location', null);
}

export async function clearLocation(): Promise<void> {
  await setMeta('location', null);
}

/** Ask the phone for location. Only called when I press the button. */
export function askDeviceLocation(): Promise<Coords> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('Location is not available on this device.'));
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        // Round to about 1 km. That is plenty for prayer times.
        const c = { latitude: Math.round(pos.coords.latitude * 100) / 100, longitude: Math.round(pos.coords.longitude * 100) / 100, label: 'My location' };
        await setMeta('location', c);
        resolve(c);
      },
      (err) => reject(new Error(err.code === 1 ? 'Location was not allowed. Using Lahore.' : 'Could not find your location. Using Lahore.')),
      { timeout: 15000, maximumAge: 6 * 3600 * 1000 },
    );
  });
}

export async function currentCoords(useDevice: boolean): Promise<Coords> {
  if (!useDevice) return LAHORE;
  return (await getSavedLocation()) ?? LAHORE;
}
