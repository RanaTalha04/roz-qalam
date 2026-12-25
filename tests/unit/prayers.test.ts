import { describe, expect, it } from 'vitest';
import { LAHORE, nextPrayer, prayerTimes } from '../../src/features/prayers/rules';
import { formatTime } from '../../src/lib/time';

const fmt = (d: Date) => formatTime(d, 'Asia/Karachi', false);

describe('prayer times (Karachi method, Lahore)', () => {
  // Reference values are close to published Karachi-method timetables for Lahore.
  it('gives sensible times for a summer day', () => {
    const t = prayerTimes('2026-06-21', LAHORE);
    // Checked: Fajr 3:19, Dhuhr 12:05, Asr 3:44, Maghrib 7:11, Isha 8:50 (PKT)
    expect(fmt(t.fajr)).toBe('03:19');
    const mins = (d: Date) => {
      const [h, m] = fmt(d).split(':').map(Number);
      return h * 60 + m;
    };
    expect(mins(t.fajr)).toBeGreaterThan(3 * 60 + 10);
    expect(mins(t.fajr)).toBeLessThan(3 * 60 + 35);
    expect(mins(t.dhuhr)).toBeGreaterThan(12 * 60);
    expect(mins(t.dhuhr)).toBeLessThan(12 * 60 + 15);
    expect(mins(t.maghrib)).toBeGreaterThan(19 * 60 + 5);
    expect(mins(t.maghrib)).toBeLessThan(19 * 60 + 20);
    expect(mins(t.isha)).toBeGreaterThan(20 * 60 + 35);
    expect(mins(t.isha)).toBeLessThan(21 * 60 + 5);
  });

  it('gives sensible times for a winter day', () => {
    const t = prayerTimes('2026-12-21', LAHORE);
    expect(fmt(t.fajr)).toMatch(/^05:[34]\d$/);
    expect(fmt(t.dhuhr)).toMatch(/^12:0\d$/);
    expect(fmt(t.maghrib)).toMatch(/^17:0\d$/);
  });

  it('Hanafi Asr is later than standard Asr', () => {
    for (const day of ['2026-01-15', '2026-04-15', '2026-07-15', '2026-10-15']) {
      const t = prayerTimes(day);
      const diff = (t.asrHanafi.getTime() - t.asr.getTime()) / 60000;
      expect(diff).toBeGreaterThan(30);
      expect(diff).toBeLessThan(90);
    }
  });

  it('keeps the order of the day', () => {
    const t = prayerTimes('2026-03-10');
    const seq = [t.fajr, t.sunrise, t.dhuhr, t.asr, t.asrHanafi, t.maghrib, t.isha].map((d) => d.getTime());
    expect([...seq].sort((a, b) => a - b)).toEqual(seq);
  });

  it('finds the next prayer without judging missed ones', () => {
    const t = prayerTimes('2026-03-10');
    expect(nextPrayer(t, new Date(t.dhuhr.getTime() + 60_000))).toBe('asr');
    expect(nextPrayer(t, new Date(t.isha.getTime() + 60_000))).toBeNull();
  });
});
