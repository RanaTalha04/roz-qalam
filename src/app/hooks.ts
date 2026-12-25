import { useEffect, useState } from 'react';
import { db } from '../data/db';
import type { Settings } from '../data/types';
import { today } from '../lib/time';
import { withDefaults } from '../features/settings/repo';
import { useLive } from '../ui/useLive';

const initialSettings = withDefaults(undefined);

export function useSettings(): Settings {
  return useLive(async () => withDefaults(await db.settings.get('settings')), [], initialSettings);
}

/** Today's date in my time zone. Updates itself after midnight. */
export function useToday(tz: string): string {
  const [day, setDay] = useState(() => today(tz));
  useEffect(() => {
    setDay(today(tz));
    const t = setInterval(() => setDay(today(tz)), 30_000);
    return () => clearInterval(t);
  }, [tz]);
  return day;
}

export function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}
