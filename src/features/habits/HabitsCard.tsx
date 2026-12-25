import { useEffect, useState } from 'react';
import { all } from '../../data/store';
import type { Habit, HabitLog, Settings } from '../../data/types';
import { weekDays } from '../../lib/time';
import { Tick } from '../../ui/Tick';
import { useLive } from '../../ui/useLive';
import { addHabit, seedHabits, toggleHabit, updateHabit } from './repo';
import { daysDone } from './rules';

export function HabitsCard({ settings, day }: { settings: Settings; day: string }) {
  const habits = useLive(() => all('habits'), [], [] as Habit[]).filter((h) => !h.archived);
  const logs = useLive(() => all('habit_logs'), [], [] as HabitLog[]);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const week = weekDays(day, settings.week_start);
  useEffect(() => {
    seedHabits(settings.water_goal).catch(() => {});
  }, [settings.water_goal]);

  return (
    <section className="card" aria-labelledby="hb-h">
      <div className="card-head">
        <h2 id="hb-h">Habits</h2>
        <button className="btn quiet small" onClick={() => setAdding((v) => !v)} aria-expanded={adding}>
          {adding ? 'Close' : 'Add habit'}
        </button>
      </div>
      {habits.length === 0 && <p className="empty">No habits yet.</p>}
      <ul className="list">
        {habits.map((h) => {
          const done = logs.some((l) => l.habit_id === h.id && l.date === day && l.done && !l.deleted_at);
          const n = daysDone(logs, h.id, week[0], week[6]);
          return (
            <li key={h.id} className={'item'}>
              {h.kind === 'check' ? (
                <Tick checked={done} onChange={() => toggleHabit(h.id, day)} label={h.name} />
              ) : (
                <Tick checked={done} onChange={() => toggleHabit(h.id, day)} label={`${h.name} (ticks itself at ${h.goal} ${h.kind === 'water' ? 'glasses' : 'minutes'})`} />
              )}
              <span className="text">
                {h.name}
                <span className="small muted" style={{ display: 'block' }}>
                  {n} day{n === 1 ? '' : 's'} this week
                  {h.kind === 'water' && ` · ticks itself at ${h.goal} glasses`}
                  {h.kind === 'focus' && ` · ticks itself after ${h.goal} min focus`}
                </span>
              </span>
              <button className="icon-btn small" aria-label={'Put away ' + h.name} title="Put away (keeps the history)" onClick={() => updateHabit(h, { archived: true })}>
                ✕
              </button>
            </li>
          );
        })}
      </ul>
      {adding && (
        <form
          className="row"
          style={{ marginTop: 8 }}
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim()) return;
            await addHabit(name);
            setName('');
            setAdding(false);
          }}
        >
          <label htmlFor="hb-new" className="sr-only">
            New habit
          </label>
          <input id="hb-new" className="grow" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Read 2 pages" autoFocus />
          <button className="btn" type="submit">
            Add
          </button>
        </form>
      )}
    </section>
  );
}
