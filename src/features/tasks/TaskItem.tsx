import type { Settings, Task } from '../../data/types';
import { formatHHMM, formatDay } from '../../lib/time';
import { Icon } from '../../ui/Icon';
import { Tick } from '../../ui/Tick';
import { toggleDone } from './repo';

export function TaskItem({ task, settings, onEdit, showDate = false, unsynced = false }: { task: Task; settings: Settings; onEdit: (t: Task) => void; showDate?: boolean; unsynced?: boolean }) {
  return (
    <li className={'item' + (task.done_at ? ' done' : '')}>
      <Tick checked={!!task.done_at} onChange={() => toggleDone(task.id)} label={(task.done_at ? 'Not done: ' : 'Done: ') + task.title} />
      <div className="text">
        <span className="title">{task.title}</span>
        <div className="row small" style={{ gap: 4 }}>
          {showDate && task.date && <span className="chip">{formatDay(task.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>}
          {task.time && <span className="chip">{formatHHMM(task.time, settings.hour12)}</span>}
          {task.top && <span className="chip top">Top 3</span>}
          {task.easy && <span className="chip easy">Easy</span>}
          {unsynced && task.time && !task.done_at && <span className="chip" title="This reminder is saved on this device but not sent to the reminder server yet.">Reminder not synced yet</span>}
        </div>
      </div>
      <button type="button" className="icon-btn" onClick={() => onEdit(task)} aria-label={'Edit ' + task.title}>
        <Icon name="edit" />
      </button>
    </li>
  );
}
