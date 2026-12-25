import { lazy, Suspense, useState } from 'react';
import { all } from '../../data/store';
import type { Settings, Task } from '../../data/types';
import { addDays, formatDay, formatHHMM, weekDays } from '../../lib/time';
import { useLive } from '../../ui/useLive';
import { hasUnsyncedReminder, useOutboxKeys } from '../sync/useOutbox';
import { QuickAdd } from './QuickAdd';
import { TaskEditor } from './TaskEditor';
import { TaskItem } from './TaskItem';
import { tasksForDay } from './rules';

const FocusTimer = lazy(() => import('../focus/FocusTimer'));

type View = 'tasks' | 'day' | 'week' | 'focus';

export default function PlanPage({ settings, day }: { settings: Settings; day: string }) {
  const tasks = useLive(() => all('tasks'), [], [] as Task[]);
  const outbox = useOutboxKeys();
  const [view, setView] = useState<View>('tasks');
  const [editing, setEditing] = useState<Task | null>(null);
  const [open, setOpen] = useState(false);
  const [pickedDay, setPickedDay] = useState(day);
  const edit = (t: Task | null) => {
    setEditing(t);
    setOpen(true);
  };
  const item = (t: Task, showDate = false) => (
    <TaskItem key={t.id} task={t} settings={settings} onEdit={edit} showDate={showDate} unsynced={hasUnsyncedReminder(outbox, t.id)} />
  );

  const open_ = tasks.filter((t) => !t.done_at);
  const todayList = tasksForDay(tasks, day).filter((t) => !t.done_at);
  const upcoming = open_.filter((t) => t.date && t.date > day).sort((a, b) => (a.date! + (a.time ?? '99')).localeCompare(b.date! + (b.time ?? '99')));
  const someday = open_.filter((t) => !t.date);
  const weekAgo = addDays(day, -7);
  const recentDone = tasks.filter((t) => t.done_at && t.done_at.slice(0, 10) >= weekAgo).sort((a, b) => b.done_at!.localeCompare(a.done_at!));

  return (
    <>
      <h1>Plan</h1>
      <div className="segmented" role="group" aria-label="Plan view" style={{ marginBottom: 14, flexWrap: 'wrap' }}>
        {(['tasks', 'day', 'week', 'focus'] as View[]).map((v) => (
          <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>
            {{ tasks: 'All tasks', day: 'Day', week: 'Week', focus: 'Focus' }[v]}
          </button>
        ))}
      </div>

      {view === 'tasks' && (
        <>
          <section className="card" aria-labelledby="pl-today">
            <h2 id="pl-today">Today</h2>
            {todayList.length ? <ul className="list">{todayList.map((t) => item(t))}</ul> : <p className="empty">Nothing left for today.</p>}
            <QuickAdd date={day} />
          </section>
          <section className="card" aria-labelledby="pl-next">
            <div className="card-head">
              <h2 id="pl-next">Coming up</h2>
              <button type="button" className="btn small ghost" onClick={() => edit(null)}>
                New task with a day
              </button>
            </div>
            {upcoming.length ? <ul className="list">{upcoming.map((t) => item(t, true))}</ul> : <p className="empty">Nothing planned for later days.</p>}
          </section>
          <section className="card" aria-labelledby="pl-some">
            <h2 id="pl-some">Someday</h2>
            {someday.length ? <ul className="list">{someday.map((t) => item(t))}</ul> : <p className="empty">Ideas with no day go here.</p>}
            <QuickAdd date={null} placeholder="Add a someday task" />
          </section>
          {recentDone.length > 0 && (
            <section className="card" aria-labelledby="pl-done">
              <h2 id="pl-done">Done this week</h2>
              <ul className="list">{recentDone.map((t) => item(t, true))}</ul>
            </section>
          )}
        </>
      )}

      {view === 'day' && (
        <section className="card" aria-labelledby="pl-day">
          <div className="card-head">
            <h2 id="pl-day">{formatDay(pickedDay)}</h2>
            <div className="row">
              <button type="button" className="btn small ghost" onClick={() => setPickedDay(addDays(pickedDay, -1))} aria-label="Previous day">
                ‹
              </button>
              <button type="button" className="btn small ghost" onClick={() => setPickedDay(day)}>
                Today
              </button>
              <button type="button" className="btn small ghost" onClick={() => setPickedDay(addDays(pickedDay, 1))} aria-label="Next day">
                ›
              </button>
            </div>
          </div>
          {tasksForDay(tasks, pickedDay).length ? (
            <ul className="list">{tasksForDay(tasks, pickedDay).map((t) => item(t))}</ul>
          ) : (
            <p className="empty">A free day so far.</p>
          )}
          <QuickAdd date={pickedDay} />
        </section>
      )}

      {view === 'week' && (
        <section className="card" aria-labelledby="pl-week">
          <h2 id="pl-week">This week</h2>
          {weekDays(day, settings.week_start).map((d) => {
            const list = tasksForDay(tasks, d);
            return (
              <div key={d} style={{ marginBottom: 10 }}>
                <h3 style={{ color: d === day ? 'var(--ink-red)' : undefined }}>
                  <button type="button" className="btn quiet small" style={{ padding: 0 }} onClick={() => { setPickedDay(d); setView('day'); }}>
                    {formatDay(d, { weekday: 'long', day: 'numeric', month: 'short' })}
                  </button>
                </h3>
                {list.length ? (
                  <ul className="list small">
                    {list.map((t) => (
                      <li key={t.id} className={'item' + (t.done_at ? ' done' : '')} style={{ minHeight: 36 }}>
                        <span className="text title">
                          {t.time ? formatHHMM(t.time, settings.hour12) + ' · ' : ''}
                          {t.title}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="empty small">Free</p>
                )}
              </div>
            );
          })}
        </section>
      )}

      {view === 'focus' && (
        <Suspense fallback={<p className="muted">Opening…</p>}>
          <FocusTimer settings={settings} day={day} />
        </Suspense>
      )}

      <TaskEditor open={open} task={editing} defaultDate={view === 'day' ? pickedDay : day} onClose={() => setOpen(false)} />
    </>
  );
}
