import { db } from '../../data/db';
import { make, put } from '../../data/store';

export const journalId = (day: string) => `journal-${day}`;

export async function saveJournal(day: string, text: string) {
  const id = journalId(day);
  const cur = (await db.journal_entries.get(id)) ?? make('journal_entries', { id, date: day, kind: 'day', text: '' });
  if (cur.text === text && !cur.deleted_at) return;
  await put('journal_entries', { ...cur, text, deleted_at: null });
}
