import { useEffect, useState } from 'react';
import { all, getMeta, setMeta } from '../../data/store';
import type { Settings, Task } from '../../data/types';
import { formatDay } from '../../lib/time';
import { useLive } from '../../ui/useLive';
import { QuickAdd } from '../tasks/QuickAdd';
import { TaskEditor } from '../tasks/TaskEditor';
import { TaskItem } from '../tasks/TaskItem';
import { lowEnergyPick, tasksForDay, topThree } from '../tasks/rules';
import { hasUnsyncedReminder, useOutboxKeys } from '../sync/useOutbox';
import { PrayerCard } from '../prayers/PrayerCard';
import { WellbeingCard } from '../wellbeing/WellbeingCard';
import { HabitsCard } from '../habits/HabitsCard';
import { Nudges } from './Nudges';

export function TodayPage({ settings, day }: { settings: Settings; day: string }) {
  const tasks = useLive(() => all('tasks'), [], [] as Task[]);
  const outbox = useOutboxKeys();
  const [editing, setEditing] = useState<Task | null>(null);
  const [open, setOpen] = useState(false);
  const [lowEnergy, setLowEnergy] = useState(false);

  useEffect(() => {
    getMeta('lowEnergy', false).then(setLowEnergy);
  }, []);
  function toggleLow() {
    setLowEnergy((v) => {
      setMeta('lowEnergy', !v);
      return !v;
    });
  }

  const edit = (t: Task | null) => {
    setEditing(t);
    setOpen(true);
  };
  const dayTasks = tasksForDay(tasks, day);
  const top = topThree(tasks, day);
  const topIds = new Set(top.map((t) => t.id));
  const timed = dayTasks.filter((t) => t.time && !topIds.has(t.id));
  const other = dayTasks.filter((t) => !t.time && !topIds.has(t.id));
  const easy = lowEnergyPick(tasks, day);
  const doneCount = dayTasks.filter((t) => t.done_at).length;
  const item = (t: Task) => <TaskItem key={t.id} task={t} settings={settings} onEdit={edit} unsynced={hasUnsyncedReminder(outbox, t.id)} />;

  return (
    <>
      <header className="card-head" style={{ marginBottom: 12 }}>
        <div>
          <h1>Today</h1>
          <p className="muted">{formatDay(day)}</p>
        </div>
        <button type="button" className="btn ghost small" aria-pressed={lowEnergy} onClick={toggleLow}>
          {lowEnergy ? 'Low energy: on' : 'Low energy'}
        </button>
      </header>

      <Nudges settings={settings} day={day} />

      {lowEnergy ? (
        <section className="card" aria-labelledby="le-h">
          <h2 id="le-h">Just these, if you can</h2>
          {easy.length ? (
            <ul className="list">{easy.map(item)}</ul>
          ) : (
            <p className="empty">No easy tasks right now. Resting is fine too. You can mark a task as easy when you edit it.</p>
          )}
          <p className="small muted">Other tasks are hidden, not changed. Turn off low energy to see them.</p>
        </section>
      ) : (
        <>
          <PrayerCard settings={settings} day={day} />

          <section className="card" aria-labelledby="top-h">
            <div className="card-head">
              <h2 id="top-h">Top 3</h2>
              {dayTasks.length > 0 && (
                <span className="small muted">
                  {doneCount} of {dayTasks.length} done
                </span>
              )}
            </div>
            {top.length ? <ul className="list">{top.map(item)}</ul> : <p className="empty">Nothing planned yet. Add one small thing below.</p>}
            <QuickAdd date={day} />
          </section>

          {(timed.length > 0 || other.length > 0) && (
            <section className="card" aria-labelledby="tt-h">
              <h2 id="tt-h">Timetable</h2>
              {timed.length > 0 && <ul className="list">{timed.map(item)}</ul>}
              {other.length > 0 && (
                <>
                  <h3>Any time today</h3>
                  <ul className="list">{other.map(item)}</ul>
                </>
              )}
            </section>
          )}

          <HabitsCard settings={settings} day={day} />
          <WellbeingCard settings={settings} day={day} />
        </>
      )}

      <TaskEditor open={open} task={editing} defaultDate={day} onClose={() => setOpen(false)} />
    </>
  );
}
