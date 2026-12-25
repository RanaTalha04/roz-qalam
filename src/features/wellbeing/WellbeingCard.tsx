import { db } from '../../data/db';
import type { DailyLog, Settings } from '../../data/types';
import { useLive } from '../../ui/useLive';
import { addWater, dailyId, setMood, setSleep } from './repo';

export const MOODS = [
  { v: 1, face: '😞', label: 'Low' },
  { v: 2, face: '😕', label: 'A bit low' },
  { v: 3, face: '😐', label: 'Okay' },
  { v: 4, face: '🙂', label: 'Good' },
  { v: 5, face: '😄', label: 'Great' },
];

export function MoodPicker({ day, mood }: { day: string; mood: number | null }) {
  return (
    <div className="scale" role="group" aria-label="Mood">
      {MOODS.map((m) => (
        <button key={m.v} type="button" aria-pressed={mood === m.v} aria-label={m.label} title={m.label} onClick={() => setMood(day, mood === m.v ? null : m.v)}>
          <span aria-hidden="true">{m.face}</span>
        </button>
      ))}
    </div>
  );
}

export function WellbeingCard({ settings, day }: { settings: Settings; day: string }) {
  const log = useLive(() => db.daily_logs.get(dailyId(day)), [day], undefined as DailyLog | undefined);
  const water = log?.water ?? 0;
  const goal = settings.water_goal;
  return (
    <section className="card" aria-labelledby="wb-h">
      <h2 id="wb-h">Water, sleep and mood</h2>

      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
        <div>
          <span className="label">Water</span>
          <div aria-live="polite">
            <span className="big-number">{water}</span> <span className="muted">of {goal} glasses</span>
          </div>
        </div>
        <div className="row">
          <button className="btn ghost" onClick={() => addWater(day, -1)} disabled={water === 0} aria-label="One glass less">
            −
          </button>
          <button className="btn" onClick={() => addWater(day, 1)} aria-label="Add one glass of water">
            + Glass
          </button>
        </div>
      </div>

      <div className="field">
        <label htmlFor="wb-sleep">Sleep last night (hours)</label>
        <input
          id="wb-sleep"
          type="number"
          inputMode="decimal"
          min={0}
          max={24}
          step={0.5}
          value={log?.sleep_hours ?? ''}
          placeholder="e.g. 7"
          onChange={(e) => setSleep(day, e.target.value === '' ? null : Number(e.target.value))}
          style={{ maxWidth: 160 }}
        />
      </div>

      <span className="label">Mood</span>
      <MoodPicker day={day} mood={log?.mood ?? null} />
    </section>
  );
}
