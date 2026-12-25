import { useState } from 'react';
import { all, make, put, remove } from '../../data/store';
import type { DailyLog, FocusSession, Goal, GoalKind, GoalSource, Habit, HabitLog, Task } from '../../data/types';
import { newId } from '../../lib/id';
import { Icon } from '../../ui/Icon';
import { Tick } from '../../ui/Tick';
import { useLive } from '../../ui/useLive';
import { goalProgress } from './rules';

const SOURCES: { v: GoalSource; label: string }[] = [
  { v: 'tasks_done', label: 'Tasks finished' },
  { v: 'focus_minutes', label: 'Focus minutes' },
  { v: 'water', label: 'Glasses of water' },
];

export function GoalsCard({ day }: { day: string }) {
  const goals = useLive(() => all('goals'), [], [] as Goal[]);
  const habits = useLive(() => all('habits'), [], [] as Habit[]);
  const data = {
    tasks: useLive(() => all('tasks'), [], [] as Task[]),
    focus: useLive(() => all('focus_sessions'), [], [] as FocusSession[]),
    daily: useLive(() => all('daily_logs'), [], [] as DailyLog[]),
    habitLogs: useLive(() => all('habit_logs'), [], [] as HabitLog[]),
  };
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ title: '', kind: 'steps' as GoalKind, steps: '', target: 10, source: 'tasks_done' as GoalSource, habit_id: '', end_date: '' });

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) return;
    await put(
      'goals',
      make('goals', {
        title: form.title.trim(),
        kind: form.kind,
        steps: form.kind === 'steps' ? form.steps.split('\n').map((t) => t.trim()).filter(Boolean).map((text) => ({ id: newId(), text, done: false })) : [],
        target: form.kind === 'steps' ? 0 : Math.max(1, form.target),
        source: form.kind === 'number' ? form.source : null,
        habit_id: form.kind === 'habit' ? form.habit_id || habits[0]?.id || null : null,
        start_date: day,
        end_date: form.end_date || null,
      }),
    );
    setForm({ ...form, title: '', steps: '' });
    setAdding(false);
  }

  return (
    <section className="card" aria-labelledby="gl-h">
      <div className="card-head">
        <h2 id="gl-h">Goals</h2>
        <button className="btn small ghost" onClick={() => setAdding((v) => !v)} aria-expanded={adding}>
          {adding ? 'Close' : 'New goal'}
        </button>
      </div>
      {adding && (
        <form onSubmit={add} style={{ marginBottom: 12 }}>
          <div className="field">
            <label htmlFor="gl-title">Goal</label>
            <input id="gl-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Finish my course" required />
          </div>
          <div className="field">
            <label htmlFor="gl-kind">Measure by</label>
            <select id="gl-kind" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as GoalKind })}>
              <option value="steps">Steps I tick off</option>
              <option value="number">A number (counted for me)</option>
              <option value="habit">A habit (days done)</option>
            </select>
          </div>
          {form.kind === 'steps' && (
            <div className="field">
              <label htmlFor="gl-steps">Steps, one per line</label>
              <textarea id="gl-steps" rows={3} value={form.steps} onChange={(e) => setForm({ ...form, steps: e.target.value })} />
            </div>
          )}
          {form.kind === 'number' && (
            <div className="grid2">
              <div className="field">
                <label htmlFor="gl-src">Count</label>
                <select id="gl-src" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value as GoalSource })}>
                  {SOURCES.map((s) => (
                    <option key={s.v} value={s.v}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="gl-target">Target</label>
                <input id="gl-target" type="number" min={1} value={form.target} onChange={(e) => setForm({ ...form, target: Number(e.target.value) })} />
              </div>
            </div>
          )}
          {form.kind === 'habit' && (
            <div className="grid2">
              <div className="field">
                <label htmlFor="gl-habit">Habit</label>
                <select id="gl-habit" value={form.habit_id} onChange={(e) => setForm({ ...form, habit_id: e.target.value })}>
                  {habits.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="gl-days">Days</label>
                <input id="gl-days" type="number" min={1} value={form.target} onChange={(e) => setForm({ ...form, target: Number(e.target.value) })} />
              </div>
            </div>
          )}
          <div className="field">
            <label htmlFor="gl-end">By (optional)</label>
            <input id="gl-end" type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
          </div>
          <button className="btn" type="submit">
            Save goal
          </button>
        </form>
      )}
      {goals.length === 0 && !adding && <p className="empty">No goals yet. One small goal is enough.</p>}
      <ul className="list">
        {goals.map((g) => {
          const p = goalProgress(g, data);
          return (
            <li key={g.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--rule)' }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong>{g.title}</strong>
                <button className="icon-btn" aria-label={'Remove goal ' + g.title} onClick={() => remove('goals', g.id)}>
                  <Icon name="trash" />
                </button>
              </div>
              <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.pct} aria-label={g.title}>
                <span style={{ width: p.pct + '%' }} />
              </div>
              <p className="small muted" style={{ marginTop: 4 }}>
                {p.value} of {p.target} {p.unit}
              </p>
              {g.kind === 'steps' && (
                <ul className="list">
                  {g.steps.map((s) => (
                    <li key={s.id} className={'item' + (s.done ? ' done' : '')} style={{ minHeight: 44 }}>
                      <Tick checked={s.done} label={s.text} onChange={() => put('goals', { ...g, steps: g.steps.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)) })} />
                      <span className="text title">{s.text}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
