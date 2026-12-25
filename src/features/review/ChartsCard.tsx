import { useState } from 'react';
import { all } from '../../data/store';
import type { DailyLog, Expense, Habit, HabitLog, Settings, Task } from '../../data/types';
import { formatPaisa } from '../../lib/money';
import { addDays, formatDay, weekDays } from '../../lib/time';
import { BarChart } from '../../ui/BarChart';
import { useLive } from '../../ui/useLive';
import { average, habitWeek, weekStats } from './stats';

export function ChartsCard({ settings, day }: { settings: Settings; day: string }) {
  const [offset, setOffset] = useState(0);
  const days = weekDays(addDays(day, offset * 7), settings.week_start);
  const tasks = useLive(() => all('tasks'), [], [] as Task[]);
  const daily = useLive(() => all('daily_logs'), [], [] as DailyLog[]);
  const expenses = useLive(() => all('expenses'), [], [] as Expense[]);
  const habits = useLive(() => all('habits'), [], [] as Habit[]);
  const logs = useLive(() => all('habit_logs'), [], [] as HabitLog[]);
  const s = weekStats(days, tasks, daily, expenses);
  const labels = days.map((d) => formatDay(d, { weekday: 'narrow' }));
  const hw = habitWeek(habits, logs, days);
  const sleepAvg = average(s.map((x) => x.sleep));
  const spent = s.reduce((n, x) => n + x.spentPaisa, 0);

  return (
    <section className="card" aria-labelledby="ch-h">
      <div className="card-head">
        <h2 id="ch-h">Week of {formatDay(days[0], { day: 'numeric', month: 'short' })}</h2>
        <div className="row">
          <button className="btn small ghost" aria-label="Week before" onClick={() => setOffset(offset - 1)}>
            ‹
          </button>
          <button className="btn small ghost" aria-label="Next week" disabled={offset >= 0} onClick={() => setOffset(offset + 1)}>
            ›
          </button>
        </div>
      </div>
      <BarChart
        title={`Tasks: ${s.reduce((n, x) => n + x.finished, 0)} finished of ${s.reduce((n, x) => n + x.planned, 0)} planned`}
        labels={labels}
        series={[
          { label: 'Planned', color: 'var(--tab-plan)', values: s.map((x) => x.planned) },
          { label: 'Finished', color: 'var(--ink-green)', values: s.map((x) => x.finished) },
        ]}
      />
      <BarChart title="Water (glasses)" labels={labels} series={[{ label: 'Water', color: '#5b9bd5', values: s.map((x) => x.water) }]} />
      <BarChart title={`Sleep (hours)${sleepAvg !== null ? `, about ${sleepAvg} a night` : ''}`} labels={labels} series={[{ label: 'Sleep', color: 'var(--tab-me)', values: s.map((x) => x.sleep ?? 0) }]} />
      <BarChart
        title={`Spending: ${formatPaisa(spent)} this week`}
        labels={labels}
        series={[{ label: 'Spent', color: 'var(--tab-money)', values: s.map((x) => x.spentPaisa / 100) }]}
        format={(n) => (n >= 1000 ? Math.round(n / 100) / 10 + 'k' : String(Math.round(n)))}
      />
      <span className="label">Habits (days done this week)</span>
      {hw.length ? (
        <table className="simple">
          <tbody>
            {hw.map(({ habit, done }) => (
              <tr key={habit.id}>
                <th scope="row">{habit.name}</th>
                <td>
                  <div className="meter" aria-hidden="true">
                    <span style={{ width: `${(done / 7) * 100}%` }} />
                  </div>
                </td>
                <td className="num">{done} / 7</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="empty">No habits yet.</p>
      )}
    </section>
  );
}
