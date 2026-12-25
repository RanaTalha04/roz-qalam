import Dexie, { type EntityTable } from 'dexie';
import type {
  DailyLog, Expense, FocusSession, Goal, Habit, HabitLog, JournalEntry, MetaRow, OutboxItem, PhotoRow,
  PrayerLog, PushSubscriptionRecord, Reminder, Settings, Task, VisionItem,
} from './types';

// Local database on the device. Each schema change gets a NEW version number below.
// Never edit or remove an old version: Dexie upgrades step by step and keeps all data.
export class RozDB extends Dexie {
  tasks!: EntityTable<Task, 'id'>;
  prayer_logs!: EntityTable<PrayerLog, 'id'>;
  habits!: EntityTable<Habit, 'id'>;
  habit_logs!: EntityTable<HabitLog, 'id'>;
  daily_logs!: EntityTable<DailyLog, 'id'>;
  expenses!: EntityTable<Expense, 'id'>;
  focus_sessions!: EntityTable<FocusSession, 'id'>;
  journal_entries!: EntityTable<JournalEntry, 'id'>;
  goals!: EntityTable<Goal, 'id'>;
  vision_items!: EntityTable<VisionItem, 'id'>;
  reminders!: EntityTable<Reminder, 'id'>;
  push_subscriptions!: EntityTable<PushSubscriptionRecord, 'id'>;
  settings!: EntityTable<Settings, 'id'>;
  outbox!: EntityTable<OutboxItem, 'key'>;
  meta!: EntityTable<MetaRow, 'key'>;
  photos!: EntityTable<PhotoRow, 'id'>;

  constructor(name = 'roz-qalam') {
    super(name);
    this.version(1).stores({
      tasks: 'id, date, updated_at',
      prayer_logs: 'id, date, updated_at',
      habits: 'id, updated_at',
      habit_logs: 'id, habit_id, date, updated_at',
      daily_logs: 'id, date, updated_at',
      expenses: 'id, date, updated_at',
      focus_sessions: 'id, date, updated_at',
      journal_entries: 'id, date, updated_at',
      goals: 'id, updated_at',
      vision_items: 'id, updated_at',
      reminders: 'id, ref_id, updated_at',
      push_subscriptions: 'id, endpoint, updated_at',
      settings: 'id',
      outbox: 'key, next_try_at',
      meta: 'key',
      photos: 'id',
    });
  }
}

export let db = new RozDB();

/** Tests use a fresh database each time. */
export function useTestDb(name: string): RozDB {
  db = new RozDB(name);
  return db;
}
