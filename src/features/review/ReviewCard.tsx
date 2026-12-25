import { useState } from 'react';
import { db } from '../../data/db';
import { all, make, put, setMeta } from '../../data/store';
import type { DailyLog, Expense, Habit, HabitLog, JournalEntry, Settings, Task } from '../../data/types';
import { formatPaisa } from '../../lib/money';
import { addDays, formatDay, startOfWeek, weekDays } from '../../lib/time';
import { useLive } from '../../ui/useLive';
import { addTask } from '../tasks/repo';
import { average, habitWeek, weekStats } from './stats';

/** A few short steps, best on Sunday. Every step can be skipped. */
export function ReviewCard({ settings, day }: { settings: Settings; day: string }) {
  const days = weekDays(day, settings.week_start);
  const weekStart = days[0];
  const reviewId = `review-${weekStart}`;
  const existing = useLive(() => db.journal_entries.get(reviewId), [reviewId], undefined as JournalEntry | undefined);
  const tasks = useLive(() => all('tasks'), [], [] as Task[]);
  const daily = useLive(() => all('daily_logs'), [], [] as DailyLog[]);
  const expenses = useLive(() => all('expenses'), [], [] as Expense[]);
  const habits = useLive(() => all('habits'), [], [] as Habit[]);
  const logs = useLive(() => all('habit_logs'), [], [] as HabitLog[]);
  const [step, setStep] = useState(0);
  const [well, setWell] = useState('');
  const [heavy, setHeavy] = useState('');
  const [next, setNext] = useState(['', '', '']);

  const s = weekStats(days, tasks, daily, expenses);
  const finished = s.reduce((n, x) => n + x.finished, 0);
  const hw = habitWeek(habits, logs, days);
  const sleep = average(s.map((x) => x.sleep));
  const spent = s.reduce((n, x) => n + x.spentPaisa, 0);
  const nextWeek = addDays(startOfWeek(day, settings.week_start), 7);

  async function finish() {
    const text = [`What went well: ${well.trim() || '-'}`, `What felt heavy: ${heavy.trim() || '-'}`, `Next week: ${next.filter((n) => n.trim()).join('; ') || '-'}`].join('\n');
    const base = existing ?? make('journal_entries', { id: reviewId, date: day, kind: 'review', text: '' });
    await put('journal_entries', { ...base, text, date: day, deleted_at: null });
    for (const t of next.map((n) => n.trim()).filter(Boolean)) await addTask({ title: t, date: nextWeek });
    await setMeta('lastReviewDay', day);
    setStep(4);
  }

  const steps = [
    <div key="0">
      <h3>1. Look back</h3>
      <ul>
        <li>You finished {finished} task{finished === 1 ? '' : 's'} this week.</li>
        {hw.map(({ habit, done }) => (
          <li key={habit.id}>
            {habit.name}: {done} day{done === 1 ? '' : 's'}
          </li>
        ))}
        {sleep !== null && <li>You slept about {sleep} hours a night.</li>}
        <li>You spent {formatPaisa(spent)}.</li>
      </ul>
      <p className="small muted">Whatever the numbers say, you showed up. That counts.</p>
    </div>,
    <div key="1" className="field">
      <label htmlFor="rv-well">
        <h3 style={{ margin: 0 }}>2. What went well?</h3>
      </label>
      <textarea id="rv-well" rows={3} value={well} onChange={(e) => setWell(e.target.value)} />
    </div>,
    <div key="2" className="field">
      <label htmlFor="rv-heavy">
        <h3 style={{ margin: 0 }}>3. What felt heavy? (optional)</h3>
      </label>
      <textarea id="rv-heavy" rows={3} value={heavy} onChange={(e) => setHeavy(e.target.value)} />
    </div>,
    <div key="3">
      <h3>4. Up to 3 things for next week</h3>
      <p className="small muted">They will be added to {formatDay(nextWeek, { weekday: 'long', day: 'numeric', month: 'short' })}.</p>
      {next.map((n, i) => (
        <div className="field" key={i}>
          <label htmlFor={'rv-n' + i} className="sr-only">
            Thing {i + 1}
          </label>
          <input id={'rv-n' + i} value={n} onChange={(e) => setNext(next.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`Thing ${i + 1}`} />
        </div>
      ))}
    </div>,
    <div key="4" role="status">
      <h3>Done. Well done for taking a moment.</h3>
      <p className="small">Your review is saved in your journal.</p>
    </div>,
  ];

  return (
    <section className="card" aria-labelledby="rv-h">
      <h2 id="rv-h">Weekly review</h2>
      {existing && step === 0 && <p className="small muted">You already did this week's review. You can do it again if you like.</p>}
      {steps[step]}
      {step < 4 && (
        <div className="row" style={{ justifyContent: 'space-between', marginTop: 8 }}>
          <button className="btn ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
            Back
          </button>
          {step < 3 ? (
            <button className="btn" onClick={() => setStep(step + 1)}>
              Next
            </button>
          ) : (
            <button className="btn" onClick={finish}>
              Finish
            </button>
          )}
        </div>
      )}
    </section>
  );
}
