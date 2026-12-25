import { db } from '../../data/db';
import { nowIso, put } from '../../data/store';
import type { Settings } from '../../data/types';
import { DEFAULT_SETTINGS, SETTINGS_ID } from './defaults';

export function withDefaults(s: Partial<Settings> | undefined): Settings {
  const ts = nowIso();
  return {
    ...DEFAULT_SETTINGS,
    created_at: ts,
    updated_at: '1970-01-01T00:00:00.000Z', // untouched defaults lose to any saved settings
    ...s,
    prayer_reminders: { ...DEFAULT_SETTINGS.prayer_reminders, ...(s?.prayer_reminders ?? {}) },
  } as Settings;
}

export async function getSettings(): Promise<Settings> {
  return withDefaults(await db.settings.get(SETTINGS_ID));
}

export async function saveSettings(changes: Partial<Settings>): Promise<Settings> {
  const current = await getSettings();
  return put('settings', { ...current, ...changes, id: SETTINGS_ID });
}
