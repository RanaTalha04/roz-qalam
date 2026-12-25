import type { Expense } from '../../data/types';

/**
 * Words that suggest a category. Add your own words here (lower case).
 * The first category with a matching word wins. Anything else is "Other".
 */
export const CATEGORY_WORDS: Record<string, string[]> = {
  Food: ['lunch', 'dinner', 'breakfast', 'food', 'chai', 'tea', 'coffee', 'snack', 'roti', 'naan', 'biryani', 'pizza', 'burger', 'fruit', 'milk', 'grocery', 'groceries', 'sabzi', 'restaurant', 'foodpanda', 'water'],
  Transport: ['petrol', 'fuel', 'bus', 'metro', 'rickshaw', 'careem', 'uber', 'indrive', 'bykea', 'taxi', 'fare', 'parking', 'train', 'orange line'],
  Bills: ['bill', 'bijli', 'electricity', 'gas', 'internet', 'wifi', 'mobile', 'load', 'package', 'rent', 'water bill', 'sui'],
  Shopping: ['clothes', 'shoes', 'shirt', 'shopping', 'daraz', 'kapray', 'bag'],
  Health: ['medicine', 'doctor', 'pharmacy', 'dawai', 'clinic', 'hospital', 'gym'],
  Family: ['gift', 'eid', 'family', 'ammi', 'abbu', 'charity', 'sadqa', 'zakat'],
  Study: ['book', 'books', 'course', 'fee', 'fees', 'stationery', 'notebook', 'pen', 'printing', 'udemy'],
  Fun: ['movie', 'cinema', 'game', 'netflix', 'spotify', 'outing', 'trip'],
};

export interface ParsedExpense {
  paisa: number;
  note: string;
  category: string;
}

/** Suggest a category for a note. The user can always change it. */
export function suggestCategory(note: string, categories: string[]): string {
  const text = ' ' + note.toLowerCase() + ' ';
  for (const [cat, words] of Object.entries(CATEGORY_WORDS)) {
    if (!categories.includes(cat)) continue;
    if (words.some((w) => text.includes(' ' + w + ' ') || text.includes(' ' + w + 's '))) return cat;
  }
  return categories.includes('Other') ? 'Other' : categories[categories.length - 1] ?? 'Other';
}

/**
 * Read quick money text like "250 lunch", "Rs 1,200 bijli bill", "lunch 250", "1.5k shoes".
 * Returns null if there is no amount.
 */
export function parseExpense(input: string, categories: string[]): ParsedExpense | null {
  const text = input.trim();
  const amountRe = /(?:rs\.?|pkr|₨)?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?\s*(k)?(?:\s*(?:rs|rupees?|\/-))?/i;
  const m = text.match(amountRe);
  if (!m) return null;
  const whole = Number(m[1].replace(/,/g, ''));
  const frac = m[2] ? Number(m[2].padEnd(2, '0')) : 0;
  let paisa = whole * 100 + frac;
  if (m[3]) paisa *= 1000;
  if (!Number.isFinite(paisa) || paisa <= 0) return null;
  const note = (text.slice(0, m.index) + ' ' + text.slice((m.index ?? 0) + m[0].length)).replace(/\s+/g, ' ').trim();
  return { paisa, note, category: suggestCategory(note, categories) };
}

export function totalsByCategory(expenses: Expense[], month: string): { category: string; paisa: number }[] {
  const map = new Map<string, number>();
  for (const e of expenses) {
    if (e.deleted_at || !e.date.startsWith(month)) continue;
    map.set(e.category, (map.get(e.category) ?? 0) + e.paisa);
  }
  return [...map].map(([category, paisa]) => ({ category, paisa })).sort((a, b) => b.paisa - a.paisa);
}

export function monthTotal(expenses: Expense[], month: string): number {
  return totalsByCategory(expenses, month).reduce((n, c) => n + c.paisa, 0);
}
