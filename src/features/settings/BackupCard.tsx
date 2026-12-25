import { useRef, useState } from 'react';
import { backupFileName, exportBackupBlob, restoreBackup } from '../../data/backup';
import { getMeta } from '../../data/store';
import { formatDay } from '../../lib/time';
import { useLive } from '../../ui/useLive';
import { db } from '../../data/db';

export function BackupCard({ day }: { day: string }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const last = useLive(async () => ((await db.meta.get('lastBackupAt'))?.value as string | undefined) ?? null, [], null as string | null);

  async function download() {
    setBusy(true);
    setMsg('');
    try {
      const blob = await exportBackupBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = backupFileName(day);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setMsg(`Backup saved (${Math.round(blob.size / 1024)} KB). Keep it somewhere safe, like Google Drive or a USB stick.`);
    } catch {
      setMsg('Could not make the backup. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function restore(file: File) {
    setBusy(true);
    setMsg('');
    try {
      const data = JSON.parse(await file.text());
      const r = await restoreBackup(data);
      setMsg(`Restored. ${r.added} added, ${r.updated} updated, ${r.photos} photos. Newer changes on this device were kept.`);
    } catch (e) {
      setMsg(e instanceof Error && e.message.includes('backup') ? e.message : 'This file could not be read. Is it a Roz Qalam backup?');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <section className="card" aria-labelledby="bk-h">
      <h2 id="bk-h">Backup</h2>
      <p className="small">One file with everything, photos included. Last backup: {last ? formatDay(last.slice(0, 10), { day: 'numeric', month: 'long', year: 'numeric' }) : 'not yet'}.</p>
      <p className="small muted">
        The backup file is <strong>not locked</strong>. Anyone who opens it can read your journal, money and tasks. Keep it private.
      </p>
      <div className="row">
        <button type="button" className="btn" onClick={download} disabled={busy}>
          Download backup
        </button>
        <button type="button" className="btn ghost" onClick={() => fileRef.current?.click()} disabled={busy}>
          Restore from file
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          aria-label="Choose backup file"
          data-testid="restore-input"
          onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])}
        />
      </div>
      {msg && (
        <p role="status" className="small" style={{ marginTop: 8 }}>
          {msg}
        </p>
      )}
    </section>
  );
}

export async function backupIsDue(today: string): Promise<boolean> {
  const last = await getMeta<string | null>('lastBackupAt', null);
  const first = await getMeta<string | null>('firstOpenAt', null);
  const since = last ?? first;
  if (!since) return false;
  return (new Date(today).getTime() - new Date(since.slice(0, 10)).getTime()) / 86400000 >= 7;
}
