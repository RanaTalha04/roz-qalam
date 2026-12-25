import { useEffect, useRef, useState } from 'react';
import { db } from '../../data/db';
import { all } from '../../data/store';
import type { PhotoRow, VisionItem } from '../../data/types';
import { Icon } from '../../ui/Icon';
import { useLive } from '../../ui/useLive';
import { formatBytes, STORAGE_LIMIT_BYTES, usage } from './image';
import { addPhoto, addWords, removeVision } from './repo';

function Photo({ id, alt }: { id: string; alt: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const row = useLive(() => db.photos.get(id), [id], undefined as PhotoRow | undefined);
  useEffect(() => {
    if (!row) return;
    const u = URL.createObjectURL(row.blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [row]);
  return url ? <img src={url} alt={alt || 'Vision board photo'} loading="lazy" /> : <div className="empty small">Photo will appear after sync</div>;
}

export function VisionCard() {
  const items = useLive(() => all('vision_items'), [], [] as VisionItem[]).sort((a, b) => a.sort - b.sort);
  const [words, setWords] = useState('');
  const [caption, setCaption] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const used = items.reduce((n, v) => n + (v.kind === 'photo' ? v.size_bytes : 0), 0);
  const u = usage(used);

  return (
    <section className="card" aria-labelledby="vs-h">
      <h2 id="vs-h">Vision board</h2>
      <form
        className="row"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!words.trim()) return;
          await addWords(words);
          setWords('');
        }}
      >
        <label htmlFor="vs-words" className="sr-only">
          Words for the board
        </label>
        <input id="vs-words" className="grow" value={words} onChange={(e) => setWords(e.target.value)} placeholder="Words that move you" />
        <button className="btn" type="submit">
          Add words
        </button>
      </form>
      <div className="row" style={{ marginTop: 8 }}>
        <label htmlFor="vs-cap" className="sr-only">
          Photo caption
        </label>
        <input id="vs-cap" className="grow" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Photo caption (optional)" />
        <button className="btn ghost" type="button" disabled={busy || u.full} onClick={() => fileRef.current?.click()}>
          {busy ? 'Shrinking…' : 'Add photo'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label="Choose a photo"
          data-testid="vision-photo-input"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setBusy(true);
            setMsg('');
            try {
              const item = await addPhoto(f, caption);
              setCaption('');
              setMsg(`Photo saved (${formatBytes(item.size_bytes)}).`);
            } catch (err) {
              setMsg(err instanceof Error ? err.message : 'Could not add this photo.');
            } finally {
              setBusy(false);
              e.target.value = '';
            }
          }}
        />
      </div>
      {msg && (
        <p className="small" role="status">
          {msg}
        </p>
      )}
      <div style={{ margin: '10px 0' }}>
        <div className={'meter' + (u.warn ? ' warn' : '')} role="progressbar" aria-label="Photo space used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(u.ratio * 100)}>
          <span style={{ width: Math.min(100, u.ratio * 100) + '%' }} />
        </div>
        <p className="small muted">
          Photo space: {formatBytes(used)} of {formatBytes(STORAGE_LIMIT_BYTES)} used.
        </p>
        {u.warn && !u.full && <p className="small" role="status">Photo space is over 80% full. You may want to remove a few old photos.</p>}
        {u.full && <p className="small" role="status">Photo space is full. Remove a photo to add a new one.</p>}
      </div>
      {items.length === 0 ? (
        <p className="empty">Add a few words or a photo of what you hope for.</p>
      ) : (
        <div className="vision-grid">
          {items.map((v) => (
            <div key={v.id} className="vision-card">
              {v.kind === 'photo' ? <Photo id={v.id} alt={v.text} /> : null}
              {v.text && <div className="words">{v.text}</div>}
              <button className="icon-btn" style={{ position: 'absolute', top: 2, right: 2, background: 'var(--card)' }} aria-label={'Remove ' + (v.text || 'photo')} onClick={() => removeVision(v.id)}>
                <Icon name="close" size={18} />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
