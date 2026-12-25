import { useEffect, useRef, useState } from 'react';
import { all, byIndex } from '../../data/store';
import type { FocusSession, Settings, Task } from '../../data/types';
import { Icon } from '../../ui/Icon';
import { useLive } from '../../ui/useLive';
import { toggleDone } from '../tasks/repo';
import { isOpen, tasksForDay } from '../tasks/rules';
import { finishFocus, getRunning, pauseFocus, startFocus } from './repo';
import { DEFAULT_FOCUS_MINUTES, formatClock, remainingMs, type RunningFocus } from './rules';

export default function FocusTimer({ day }: { settings: Settings; day: string }) {
  const tasks = useLive(() => all('tasks'), [], [] as Task[]);
  const sessions = useLive(() => byIndex('focus_sessions', 'date', day), [day], [] as FocusSession[]);
  const [running, setRunning] = useState<RunningFocus | null>(null);
  const [minutes, setMinutes] = useState(DEFAULT_FOCUS_MINUTES);
  const [taskId, setTaskId] = useState('');
  const [firstStep, setFirstStep] = useState('');
  const [left, setLeft] = useState(0);
  const [finished, setFinished] = useState<{ minutes: number; taskId: string | null } | null>(null);
  const finishing = useRef(false);

  useEffect(() => {
    getRunning().then(setRunning);
  }, []);

  useEffect(() => {
    if (!running) return;
    const tick = async () => {
      const ms = remainingMs(running, new Date());
      setLeft(ms);
      if (ms <= 0 && !finishing.current) {
        finishing.current = true;
        const m = await finishFocus(running, day);
        setFinished({ minutes: m, taskId: running.taskId });
        setRunning(null);
        finishing.current = false;
        navigator.vibrate?.(200);
      }
    };
    tick();
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
  }, [running, day]);

  const options = tasksForDay(tasks, day).filter(isOpen);
  const focusTask = tasks.find((t) => t.id === (running?.taskId ?? finished?.taskId));
  const todayMinutes = sessions.reduce((n, s) => n + s.minutes, 0);

  return (
    <section className="card" aria-labelledby="fc-h">
      <h2 id="fc-h">Focus</h2>
      {running ? (
        <>
          {focusTask && <p>Working on: <strong>{focusTask.title}</strong></p>}
          {running.firstStep && <p className="small">First step: {running.firstStep}</p>}
          <div className="timer" role="timer" aria-live="off" aria-label={`${formatClock(left)} left`}>
            {formatClock(left)}
          </div>
          {running.pausedAt && <p className="small muted" style={{ textAlign: 'center' }}>Paused</p>}
          <div className="row" style={{ justifyContent: 'center' }}>
            <button className="btn ghost" onClick={async () => setRunning(await pauseFocus(running))}>
              <Icon name={running.pausedAt ? 'play' : 'pause'} /> {running.pausedAt ? 'Go on' : 'Pause'}
            </button>
            <button
              className="btn"
              onClick={async () => {
                const m = await finishFocus(running, day);
                setFinished({ minutes: m, taskId: running.taskId });
                setRunning(null);
              }}
            >
              Stop here
            </button>
          </div>
          <p className="small muted" style={{ textAlign: 'center', marginTop: 8 }}>
            Stopping early is fine. Every minute counts.
          </p>
        </>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setFinished(null);
            setRunning(await startFocus(minutes, taskId || null, firstStep));
          }}
        >
          {finished && (
            <div className="banner soft" role="status">
              <span style={{ flex: 1 }}>
                {finished.minutes > 0 ? `Nice. ${finished.minutes} minute${finished.minutes === 1 ? '' : 's'} of focus saved.` : 'Stopped. Starting is the hard part, and you did it.'}
              </span>
              {focusTask && !focusTask.done_at && (
                <button type="button" className="btn small" onClick={() => toggleDone(focusTask.id)}>
                  Mark task done
                </button>
              )}
            </div>
          )}
          <div className="field">
            <label htmlFor="fc-task">One task (optional)</label>
            <select id="fc-task" value={taskId} onChange={(e) => setTaskId(e.target.value)}>
              <option value="">Just focus</option>
              {options.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="fc-step">A small first step (optional)</label>
            <input id="fc-step" value={firstStep} onChange={(e) => setFirstStep(e.target.value)} placeholder="e.g. open the notes and read one page" />
          </div>
          <span className="label" id="fc-min-label">
            Minutes
          </span>
          <div className="scale" role="group" aria-labelledby="fc-min-label" style={{ marginBottom: 12 }}>
            {[5, 10, 15, 25].map((m) => (
              <button key={m} type="button" aria-pressed={minutes === m} onClick={() => setMinutes(m)}>
                {m}
              </button>
            ))}
          </div>
          <button className="btn" type="submit" style={{ width: '100%' }}>
            <Icon name="play" /> Start {minutes} minutes
          </button>
          <p className="small muted" style={{ marginTop: 8 }}>
            Today: {todayMinutes} minute{todayMinutes === 1 ? '' : 's'} of focus.
          </p>
        </form>
      )}
    </section>
  );
}
