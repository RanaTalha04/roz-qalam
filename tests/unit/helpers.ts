import { useTestDb } from '../../src/data/db';
import { setClock } from '../../src/data/store';
import type { Task } from '../../src/data/types';

let n = 0;
export function freshDb() {
  return useTestDb('test-' + ++n + '-' + Math.random());
}

export function fixClock(iso: string) {
  let t = new Date(iso).getTime();
  setClock(() => new Date(t));
  return {
    advance(ms: number) {
      t += ms;
    },
    set(next: string) {
      t = new Date(next).getTime();
    },
  };
}

export function task(over: Partial<Task> = {}): Task {
  return {
    id: over.id ?? 't' + Math.random().toString(36).slice(2),
    user_id: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    deleted_at: null,
    title: 'Task',
    date: '2026-03-10',
    time: null,
    easy: false,
    top: false,
    done_at: null,
    rolled_from: null,
    notes: '',
    ...over,
  };
}
