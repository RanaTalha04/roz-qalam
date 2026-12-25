import { useEffect, useState } from 'react';
import { useOnline } from './hooks';
import { useSyncStatus } from '../features/sync/useSyncStatus';

export function StatusBanner() {
  const online = useOnline();
  const sync = useSyncStatus();
  const [full, setFull] = useState(false);
  useEffect(() => {
    const on = () => setFull(true);
    window.addEventListener('roz-storage-full', on);
    return () => window.removeEventListener('roz-storage-full', on);
  }, []);
  return (
    <div aria-live="polite">
      {full && (
        <div className="banner soft" role="alert">
          <span>
            This device is out of space, so the last change was not saved. Free some space on your phone, or remove a few vision board photos, then try again.
          </span>
          <button className="icon-btn" onClick={() => setFull(false)} aria-label="Hide message">
            ✕
          </button>
        </div>
      )}
      {!online ? (
        <div className="banner" role="status">
          You are offline. Everything still works and is saved on this device.
        </div>
      ) : sync.state === 'paused' ? (
        <div className="banner" role="status">
          Sync is paused. Your notes are safe on this device. See "Sync" in the Me tab for help.
        </div>
      ) : sync.state === 'error' ? (
        <div className="banner" role="status">
          Sync had a problem and will try again by itself. Your notes are safe on this device.
        </div>
      ) : null}
    </div>
  );
}
