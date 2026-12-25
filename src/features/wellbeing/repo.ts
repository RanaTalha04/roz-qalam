import { db } from '../../data/db';
import { make, put } from '../../data/store';
import type { DailyLog } from '../../data/types';
import { runAutoTicks } from '../habits/repo';

export const dailyId = (day: string) => `daily-${day}`;

async function change(day: string, fn: (d: DailyLog) => Partial<DailyLog>) {
  const id = dailyId(day);
  const cur = (await db.daily_logs.get(id)) ?? make('daily_logs', { id, date: day, water: 0, sleep_hours: null, mood: null });
  await put('daily_logs', { ...cur, ...fn(cur), deleted_at: null });
}

export async function addWater(day: string, delta: number) {
  await change(day, (d) => ({ water: Math.max(0, Math.min(30, d.water + delta)) }));
  await runAutoTicks(day);
}

export async function setSleep(day: string, hours: number | null) {
  await change(day, () => ({ sleep_hours: hours === null ? null : Math.max(0, Math.min(24, Math.round(hours * 2) / 2)) }));
}

export async function setMood(day: string, mood: number | null) {
  await change(day, () => ({ mood }));
}
