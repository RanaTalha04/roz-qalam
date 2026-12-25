import { make, patch, put, remove } from '../../data/store';
import type { Expense } from '../../data/types';

export async function addExpense(fields: Pick<Expense, 'date' | 'paisa' | 'category' | 'note'>) {
  return put('expenses', make('expenses', fields));
}
export async function updateExpense(id: string, changes: Partial<Expense>) {
  await patch('expenses', id, changes);
}
export async function deleteExpense(id: string) {
  await remove('expenses', id);
}
