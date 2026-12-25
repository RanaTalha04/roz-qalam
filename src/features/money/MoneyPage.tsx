import { useMemo, useState } from 'react';
import { all } from '../../data/store';
import type { Expense, Settings } from '../../data/types';
import { formatPaisa } from '../../lib/money';
import { formatDay, monthOf } from '../../lib/time';
import { Icon } from '../../ui/Icon';
import { useLive } from '../../ui/useLive';
import { addExpense, deleteExpense, updateExpense } from './repo';
import { monthTotal, parseExpense, totalsByCategory } from './rules';

function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

export default function MoneyPage({ settings, day }: { settings: Settings; day: string }) {
  const expenses = useLive(() => all('expenses'), [], [] as Expense[]);
  const [text, setText] = useState('');
  const [catOverride, setCatOverride] = useState<string | null>(null);
  const [month, setMonth] = useState(monthOf(day));
  const [saved, setSaved] = useState('');
  const parsed = useMemo(() => parseExpense(text, settings.categories), [text, settings.categories]);
  const category = catOverride ?? parsed?.category ?? 'Other';

  const totals = totalsByCategory(expenses, month);
  const total = monthTotal(expenses, month);
  const max = Math.max(1, ...totals.map((t) => t.paisa));
  const list = expenses.filter((e) => e.date.startsWith(month)).sort((a, b) => (b.date + b.created_at).localeCompare(a.date + a.created_at));
  const monthName = formatDay(month + '-01', { month: 'long', year: 'numeric' });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!parsed) return;
    // Clear the box first, so typing the next one straight away is never lost.
    setText('');
    setCatOverride(null);
    await addExpense({ date: day, paisa: parsed.paisa, category, note: parsed.note });
    setSaved(`Saved ${formatPaisa(parsed.paisa)} in ${category}.`);
  }

  return (
    <>
      <h1>Money</h1>
      <section className="card" aria-labelledby="mn-add">
        <h2 id="mn-add">Add spending</h2>
        <form onSubmit={save}>
          <div className="row">
            <label htmlFor="mn-text" className="sr-only">
              Amount and what for
            </label>
            <input
              id="mn-text"
              className="grow"
              inputMode="text"
              autoComplete="off"
              value={text}
              placeholder='e.g. "250 lunch"'
              onChange={(e) => {
                setText(e.target.value);
                setCatOverride(null);
                setSaved('');
              }}
            />
            <button className="btn" type="submit" disabled={!parsed}>
              <Icon name="plus" /> Save
            </button>
          </div>
          {parsed && (
            <div className="row small" style={{ marginTop: 8 }} aria-live="polite">
              <span>
                <strong>{formatPaisa(parsed.paisa)}</strong>
                {parsed.note && ` for ${parsed.note}`} in
              </span>
              <label htmlFor="mn-cat" className="sr-only">
                Category
              </label>
              <select id="mn-cat" value={category} onChange={(e) => setCatOverride(e.target.value)} style={{ width: 'auto' }}>
                {settings.categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
          )}
          {text && !parsed && <p className="small muted">Start with the amount, like "250 lunch".</p>}
          {saved && (
            <p className="small" role="status" style={{ marginTop: 6 }}>
              {saved}
            </p>
          )}
        </form>
      </section>

      <section className="card" aria-labelledby="mn-month">
        <div className="card-head">
          <h2 id="mn-month">{monthName}</h2>
          <div className="row">
            <button className="btn small ghost" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month">
              ‹
            </button>
            <button className="btn small ghost" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month" disabled={month >= monthOf(day)}>
              ›
            </button>
          </div>
        </div>
        <p>
          <span className="big-number">{formatPaisa(total)}</span> <span className="muted">spent</span>
        </p>
        {totals.length ? (
          <table className="simple" aria-label={'Spending by category in ' + monthName}>
            <tbody>
              {totals.map((t) => (
                <tr key={t.category}>
                  <th scope="row" style={{ width: '32%' }}>
                    {t.category}
                  </th>
                  <td>
                    <div className="meter" aria-hidden="true">
                      <span style={{ width: `${(t.paisa / max) * 100}%` }} />
                    </div>
                  </td>
                  <td className="num" style={{ width: '30%' }}>
                    {formatPaisa(t.paisa)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="empty">Nothing written down for this month.</p>
        )}
      </section>

      {list.length > 0 && (
        <section className="card" aria-labelledby="mn-list">
          <h2 id="mn-list">Each item</h2>
          <ul className="list">
            {list.map((e) => (
              <li key={e.id} className="item">
                <span className="text">
                  <strong>{formatPaisa(e.paisa)}</strong> {e.note && <span>{e.note}</span>}
                  <span className="small muted" style={{ display: 'block' }}>
                    {formatDay(e.date, { weekday: 'short', day: 'numeric', month: 'short' })}
                  </span>
                </span>
                <label className="sr-only" htmlFor={'cat-' + e.id}>
                  Category
                </label>
                <select id={'cat-' + e.id} value={e.category} onChange={(ev) => updateExpense(e.id, { category: ev.target.value })} style={{ width: 'auto', maxWidth: 130 }}>
                  {[...new Set([...settings.categories, e.category])].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <button className="icon-btn" aria-label={`Delete ${formatPaisa(e.paisa)} ${e.note}`} onClick={() => deleteExpense(e.id)}>
                  <Icon name="trash" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
