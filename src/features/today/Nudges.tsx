import { useEffect, useState } from 'react';
import { getMeta, setMeta } from '../../data/store';
import type { Settings } from '../../data/types';
import { weekdayOf } from '../../lib/time';
import { backupIsDue } from '../settings/BackupCard';

/** Gentle suggestions. Each one can be hidden for the day. */
export function Nudges({ settings, day }: { settings: Settings; day: string }) {
  const [backup, setBackup] = useState(false);
  const [review, setReview] = useState(false);
  useEffect(() => {
    (async () => {
      if (!(await getMeta('firstOpenAt', null))) await setMeta('firstOpenAt', new Date().toISOString());
      const hidden = await getMeta<string>('nudgesHiddenOn', '');
      if (hidden === day) return;
      setBackup(settings.weekly_backup_nudge && (await backupIsDue(day)));
      const reviewed = await getMeta<string>('lastReviewDay', '');
      setReview(weekdayOf(day) === 0 && reviewed !== day);
    })();
  }, [day, settings.weekly_backup_nudge]);

  if (!backup && !review) return null;
  const hide = () => {
    setMeta('nudgesHiddenOn', day);
    setBackup(false);
    setReview(false);
  };
  return (
    <div className="banner soft" role="note">
      <div style={{ flex: 1 }}>
        {review && (
          <p>
            It is Sunday. <a href="#/me/review">A short weekly review</a> takes about 3 minutes.
          </p>
        )}
        {backup && (
          <p>
            It has been a week since your last backup. <a href="#/me/backup">Make one now</a>.
          </p>
        )}
      </div>
      <button className="btn quiet small" onClick={hide}>
        Not today
      </button>
    </div>
  );
}
