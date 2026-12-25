import { useState } from 'react';
import { Icon } from '../../ui/Icon';
import { addTask } from './repo';
import { parseQuickTask } from './rules';

/** One line to add a task. "call ammi 5pm" sets a time, "easy" at the end marks it easy. */
export function QuickAdd({ date, placeholder = 'Add a task, e.g. "call ammi 5pm"' }: { date: string | null; placeholder?: string }) {
  const [text, setText] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    const p = parseQuickTask(text);
    await addTask({ ...p, date });
    setText('');
  }
  return (
    <form className="row" onSubmit={submit} style={{ marginTop: 8 }}>
      <label htmlFor={'qa-' + (date ?? 'someday')} className="sr-only">
        Quick add task
      </label>
      <input id={'qa-' + (date ?? 'someday')} className="grow" value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} autoComplete="off" />
      <button type="submit" className="btn" aria-label="Add task">
        <Icon name="plus" /> Add
      </button>
    </form>
  );
}
