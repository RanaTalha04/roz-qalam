// Record shapes shared by every layer. Each synced record has the same base fields.

export interface Base {
  id: string;
  user_id: string | null;
  created_at: string; // UTC ISO
  updated_at: string; // UTC ISO, set on every local edit
  deleted_at: string | null; // set instead of deleting, so deletes sync
}

export interface Task extends Base {
  title: string;
  date: string | null; // plain day, null = someday
  time: string | null; // "HH:MM" local
  easy: boolean;
  top: boolean; // one of today's top 3
  done_at: string | null;
  rolled_from: string | null; // first day it was planned for, if it moved by itself
  notes: string;
}

export type PrayerName = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
export const PRAYERS: PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

export interface PrayerLog extends Base {
  date: string;
  prayer: PrayerName;
  done: boolean;
}

export type HabitKind = 'check' | 'water' | 'focus';
export interface Habit extends Base {
  name: string;
  kind: HabitKind;
  goal: number; // glasses for water, minutes for focus, unused for check
  archived: boolean;
}

export interface HabitLog extends Base {
  habit_id: string;
  date: string;
  done: boolean;
  auto: boolean; // ticked by itself
}

export interface DailyLog extends Base {
  date: string;
  water: number; // glasses
  sleep_hours: number | null;
  mood: number | null; // 1..5
}

export interface Expense extends Base {
  date: string;
  paisa: number;
  category: string;
  note: string;
}

export interface FocusSession extends Base {
  task_id: string | null;
  first_step: string;
  started_at: string;
  minutes: number; // minutes actually focused
  planned_minutes: number;
  date: string;
}

export interface JournalEntry extends Base {
  date: string;
  kind: 'day' | 'review';
  text: string;
}

export type GoalKind = 'steps' | 'number' | 'habit';
export type GoalSource = 'tasks_done' | 'focus_minutes' | 'water' | 'habit_days';
export interface GoalStep {
  id: string;
  text: string;
  done: boolean;
}
export interface Goal extends Base {
  title: string;
  kind: GoalKind;
  steps: GoalStep[];
  target: number;
  source: GoalSource | null; // for number goals
  habit_id: string | null; // for habit goals
  start_date: string;
  end_date: string | null;
}

export interface VisionItem extends Base {
  kind: 'photo' | 'words';
  text: string;
  photo_path: string | null; // path in private storage
  size_bytes: number;
  sort: number;
}

export interface Reminder extends Base {
  kind: 'task' | 'prayer';
  ref_id: string; // task id, or "date:prayer"
  fire_at: string; // UTC ISO
  title: string; // short, already privacy-checked
  sent_at: string | null; // set by the server only
}

export interface PushSubscriptionRecord extends Base {
  endpoint: string;
  p256dh: string;
  auth: string;
  device_kind: 'phone' | 'computer';
  label: string;
}

export interface Settings extends Base {
  language: 'en';
  currency: 'PKR';
  timezone: string;
  hour12: boolean;
  week_start: 0 | 1;
  hide_private_in_notifications: boolean;
  hide_task_names: boolean;
  push_to_computer: boolean;
  weekly_backup_nudge: boolean;
  prayer_reminders: Record<PrayerName, boolean>;
  use_device_location: boolean;
  categories: string[];
  water_goal: number;
  theme: 'paper' | 'night' | 'auto';
}

export interface TableMap {
  tasks: Task;
  prayer_logs: PrayerLog;
  habits: Habit;
  habit_logs: HabitLog;
  daily_logs: DailyLog;
  expenses: Expense;
  focus_sessions: FocusSession;
  journal_entries: JournalEntry;
  goals: Goal;
  vision_items: VisionItem;
  reminders: Reminder;
  push_subscriptions: PushSubscriptionRecord;
  settings: Settings;
}
export type TableName = keyof TableMap;

export const SYNCED_TABLES: TableName[] = [
  'settings',
  'tasks',
  'prayer_logs',
  'habits',
  'habit_logs',
  'daily_logs',
  'expenses',
  'focus_sessions',
  'journal_entries',
  'goals',
  'vision_items',
  'reminders',
  'push_subscriptions',
];

export interface OutboxItem {
  key: string; // "table:id", so one entry per record
  table: TableName;
  record_id: string;
  queued_at: string;
  attempts: number;
  next_try_at: number; // ms epoch
}

export interface MetaRow {
  key: string;
  value: unknown;
}

export interface PhotoRow {
  id: string; // same as vision item id
  blob: Blob;
  uploaded: boolean;
}
