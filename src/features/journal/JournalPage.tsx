import { useEffect, useRef, useState } from 'react';
import { db } from '../../data/db';
import type { DailyLog, JournalEntry, Settings } from '../../data/types';
import { addDays, formatDay } from '../../lib/time';
import { useLive } from '../../ui/useLive';
import { MOODS, MoodPicker } from '../wellbeing/WellbeingCard';
import { dailyId } from '../wellbeing/repo';
import { journalId, saveJournal } from './repo';

export default function JournalPage({ day }: { settings: Settings; day: string }) {
  const [picked, setPicked] = useState(day);
  const log = useLive(() => db.daily_logs.get(dailyId(picked)), [picked], undefined as DailyLog | undefined);
  const recent = useLive(
    async () => (await db.journal_entries.where('date').below(picked).reverse().limit(30).toArray()).filter((e) => !e.deleted_at && e.kind === 'day' && e.text.trim()).slice(0, 10),
    [picked],
    [] as JournalEntry[],
  );
  const moods = useLive(async () => new Map((await db.daily_logs.toArray()).map((d) => [d.date, d.mood])), [], new Map<string, number | null>());
  const [text, setText] = useState('');
  const [savedNote, setSavedNote] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Load the text once per day picked, so typing is never interrupted by a reload.
  useEffect(() => {
    let live = true;
    setText('');
    db.journal_entries.get(journalId(picked)).then((e) => live && setText(e && !e.deleted_at ? e.text : ''));
    return () => {
      live = false;
    };
  }, [picked]);

  function onChange(v: string) {
    setText(v);
    setSavedNote('');
    clearTimeout(timer.current);
    const d = picked;
    timer.current = setTimeout(async () => {
      await saveJournal(d, v);
      setSavedNote('Saved');
    }, 600);
  }

  return (
    <>
      <h1>Journal</h1>
      <section className="card" aria-labelledby="jr-h">
        <div className="card-head">
          <h2 id="jr-h">{picked === day ? 'Today' : formatDay(picked)}</h2>
          <div className="row">
            <button className="btn small ghost" aria-label="Day before" onClick={() => setPicked(addDays(picked, -1))}>
              ‹
            </button>
            {picked !== day && (
              <button className="btn small ghost" onClick={() => setPicked(day)}>
                Today
              </button>
            )}
            <button className="btn small ghost" aria-label="Next day" disabled={picked >= day} onClick={() => setPicked(addDays(picked, 1))}>
              ›
            </button>
          </div>
        </div>
        <span className="label">How do you feel?</span>
        <MoodPicker day={picked} mood={log?.mood ?? null} />
        <div className="field" style={{ marginTop: 12 }}>
          <label htmlFor="jr-text">A few lines</label>
          <textarea id="jr-text" rows={5} value={text} onChange={(e) => onChange(e.target.value)} placeholder="One good thing, one hard thing, anything." />
        </div>
        <p className="small muted" aria-live="polite">
          {savedNote || 'Saves by itself. Only you can read this.'}
        </p>
      </section>

      {recent.length > 0 && (
        <section className="card" aria-labelledby="jr-past">
          <h2 id="jr-past">Earlier pages</h2>
          <ul className="list">
            {recent.map((e) => {
              const m = MOODS.find((x) => x.v === moods.get(e.date));
              return (
                <li key={e.id} className="item">
                  <button className="btn quiet" style={{ justifyContent: 'flex-start', textAlign: 'left', flex: 1, fontWeight: 400 }} onClick={() => setPicked(e.date)}>
                    <span>
                      <strong>{formatDay(e.date, { weekday: 'short', day: 'numeric', month: 'short' })}</strong> {m && <span aria-label={m.label}>{m.face}</span>}
                      <span className="small muted" style={{ display: 'block' }}>
                        {e.text.slice(0, 90)}
                        {e.text.length > 90 ? '…' : ''}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
