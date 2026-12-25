import { describe, expect, it } from 'vitest';
import { monthTotal, parseExpense, totalsByCategory } from '../../src/features/money/rules';
import { DEFAULT_CATEGORIES } from '../../src/features/settings/defaults';
import { formatPaisa } from '../../src/lib/money';
import type { Expense } from '../../src/data/types';

const cats = DEFAULT_CATEGORIES;

describe('expense typing', () => {
  it('"250 lunch" saves Rs 250 as Food', () => {
    expect(parseExpense('250 lunch', cats)).toEqual({ paisa: 25000, note: 'lunch', category: 'Food' });
  });
  it('reads Rs, commas and the amount at the end', () => {
    expect(parseExpense('Rs 1,200 bijli bill', cats)).toEqual({ paisa: 120000, note: 'bijli bill', category: 'Bills' });
    expect(parseExpense('careem 480', cats)).toEqual({ paisa: 48000, note: 'careem', category: 'Transport' });
  });
  it('reads paisa and k', () => {
    expect(parseExpense('99.5 chai', cats)?.paisa).toBe(9950);
    expect(parseExpense('1.5k shoes', cats)).toEqual({ paisa: 150000, note: 'shoes', category: 'Shopping' });
  });
  it('unknown words go to Other', () => {
    expect(parseExpense('300 something', cats)?.category).toBe('Other');
  });
  it('no amount means nothing to save', () => {
    expect(parseExpense('lunch', cats)).toBeNull();
    expect(parseExpense('0 lunch', cats)).toBeNull();
  });
  it('stores whole paisa, never decimals', () => {
    expect(Number.isInteger(parseExpense('10.07 sweets', cats)!.paisa)).toBe(true);
  });
});

describe('monthly totals', () => {
  const e = (date: string, paisa: number, category: string, deleted = false): Expense => ({
    id: date + paisa, user_id: null, created_at: '', updated_at: '', deleted_at: deleted ? 'x' : null, date, paisa, category, note: '',
  });
  const list = [e('2026-03-01', 25000, 'Food'), e('2026-03-02', 10000, 'Food'), e('2026-03-03', 50000, 'Bills'), e('2026-02-28', 99900, 'Food'), e('2026-03-04', 777, 'Fun', true)];
  it('adds up by category for the month only', () => {
    expect(totalsByCategory(list, '2026-03')).toEqual([{ category: 'Bills', paisa: 50000 }, { category: 'Food', paisa: 35000 }]);
    expect(monthTotal(list, '2026-03')).toBe(85000);
  });
  it('formats rupees', () => {
    expect(formatPaisa(25000)).toBe('Rs 250');
    expect(formatPaisa(120050)).toBe('Rs 1,200.50');
  });
});
