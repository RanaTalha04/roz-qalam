import type { Settings } from '../../data/types';

export const SETTINGS_ID = 'settings';

/** Expense categories. Change the list here (or in Settings) to add your own. */
export const DEFAULT_CATEGORIES = ['Food', 'Transport', 'Bills', 'Shopping', 'Health', 'Family', 'Study', 'Fun', 'Other'];

export const DEFAULT_SETTINGS: Omit<Settings, 'created_at' | 'updated_at'> = {
  id: SETTINGS_ID,
  user_id: null,
  deleted_at: null,
  language: 'en',
  currency: 'PKR',
  timezone: 'Asia/Karachi',
  hour12: true,
  week_start: 1,
  hide_private_in_notifications: true,
  hide_task_names: false,
  push_to_computer: false,
  weekly_backup_nudge: true,
  prayer_reminders: { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false },
  use_device_location: false,
  categories: DEFAULT_CATEGORIES,
  water_goal: 8,
  theme: 'auto',
};
