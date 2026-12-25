import { useEffect, useMemo, useState } from 'react';
import { byIndex } from '../../data/store';
import { PRAYERS, type PrayerLog, type Settings } from '../../data/types';
import { formatTime } from '../../lib/time';
import { Tick } from '../../ui/Tick';
import { useLive } from '../../ui/useLive';
import { currentCoords, togglePrayer } from './repo';
import { LAHORE, PRAYER_LABELS, nextPrayer, prayerTimes, type Coords } from './rules';

export function PrayerCard({ settings, day }: { settings: Settings; day: string }) {
  const [coords, setCoords] = useState<Coords>(LAHORE);
  useEffect(() => {
    currentCoords(settings.use_device_location).then(setCoords);
  }, [settings.use_device_location]);
  const times = useMemo(() => prayerTimes(day, coords), [day, coords]);
  const logs = useLive(() => byIndex('prayer_logs', 'date', day), [day], [] as PrayerLog[]);
  const done = new Set(logs.filter((l) => l.done).map((l) => l.prayer));
  const next = nextPrayer(times, new Date());
  const t = (d: Date) => formatTime(d, settings.timezone, settings.hour12);

  return (
    <section className="card" aria-labelledby="pr-h">
      <div className="card-head">
        <h2 id="pr-h">Prayers</h2>
        <span className="small muted">{coords.label ?? 'Custom place'} · Karachi method</span>
      </div>
      <ul className="list">
        {PRAYERS.map((p) => (
          <li key={p} className="item" style={p === next ? { background: 'color-mix(in srgb, var(--tab-today) 14%, transparent)', borderRadius: 8 } : undefined}>
            <Tick checked={done.has(p)} onChange={() => togglePrayer(day, p)} label={PRAYER_LABELS[p] + (done.has(p) ? ' prayed, tap to undo' : '')} />
            <span className="text">
              <strong>{PRAYER_LABELS[p]}</strong>
              {p === next && <span className="small muted"> · next</span>}
            </span>
            <span style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
              {p === 'asr' ? (
                <>
                  {t(times.asr)} <span className="small muted">standard</span>
                  <br />
                  {t(times.asrHanafi)} <span className="small muted">Hanafi</span>
                </>
              ) : (
                t(times[p])
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="small muted" style={{ marginTop: 6 }}>
        Sunrise {t(times.sunrise)}
      </p>
    </section>
  );
}
