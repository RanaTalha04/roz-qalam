import { useEffect, useState } from 'react';
import type { Task } from '../../data/types';
import { Sheet } from '../../ui/Sheet';
import { addTask, deleteTask, updateTask } from './repo';

interface Props {
  task: Task | null; // null = new task
  open: boolean;
  defaultDate: string;
  onClose: () => void;
}

export function TaskEditor({ task, open, defaultDate, onClose }: Props) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [easy, setEasy] = useState(false);
  const [top, setTop] = useState(false);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    setTitle(task?.title ?? '');
    setDate(task ? task.date ?? '' : defaultDate);
    setTime(task?.time ?? '');
    setEasy(task?.easy ?? false);
    setTop(task?.top ?? false);
    setNotes(task?.notes ?? '');
  }, [open, task, defaultDate]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const fields = { title: title.trim(), date: date || null, time: time || null, easy, top, notes };
    if (task) await updateTask(task.id, fields);
    else await addTask(fields);
    onClose();
  }

  return (
    <Sheet open={open} title={task ? 'Edit task' : 'New task'} onClose={onClose}>
      <form onSubmit={save}>
        <div className="field">
          <label htmlFor="te-title">What to do</label>
          <input id="te-title" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus required />
        </div>
        <div className="grid2">
          <div className="field">
            <label htmlFor="te-date">Day</label>
            <input id="te-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="te-time">Time (one reminder)</label>
            <input id="te-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
        </div>
        <label className="switch">
          <span>Easy task (shows in low energy mode)</span>
          <input type="checkbox" checked={easy} onChange={(e) => setEasy(e.target.checked)} />
        </label>
        <label className="switch">
          <span>One of today's top 3</span>
          <input type="checkbox" checked={top} onChange={(e) => setTop(e.target.checked)} />
        </label>
        <div className="field">
          <label htmlFor="te-notes">Notes</label>
          <textarea id="te-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} style={{ minHeight: 64 }} />
        </div>
        <div className="row" style={{ justifyContent: 'space-between', marginTop: 8 }}>
          {task ? (
            <button
              type="button"
              className="btn ghost"
              onClick={async () => {
                await deleteTask(task.id);
                onClose();
              }}
            >
              Delete
            </button>
          ) : (
            <span />
          )}
          <button type="submit" className="btn">
            Save
          </button>
        </div>
        {!date && <p className="small muted">No day means "someday". It stays in your Plan list.</p>}
      </form>
    </Sheet>
  );
}
