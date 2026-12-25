import { useState } from 'react';
import type { Settings } from '../../data/types';
import { askDeviceLocation, clearLocation } from '../prayers/repo';
import { saveSettings } from './repo';

const ZONES = ['Asia/Karachi', 'Asia/Dubai', 'Asia/Riyadh', 'Europe/London', 'America/New_York', 'Asia/Kolkata'];

export function SettingsCard({ settings }: { settings: Settings }) {
  const [newCat, setNewCat] = useState('');
  const [locMsg, setLocMsg] = useState('');

  return (
    <section className="card" aria-labelledby="st-h">
      <h2 id="st-h">Settings</h2>

      <div className="grid2">
        <div className="field">
          <label htmlFor="st-lang">Language</label>
          <select id="st-lang" value={settings.language} onChange={() => {}}>
            <option value="en">English</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="st-cur">Money</label>
          <select id="st-cur" value={settings.currency} onChange={() => {}}>
            <option value="PKR">Pakistani rupees (Rs)</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="st-tz">Time zone</label>
          <select id="st-tz" value={settings.timezone} onChange={(e) => saveSettings({ timezone: e.target.value })}>
            {[...new Set([settings.timezone, ...ZONES])].map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="st-clock">Clock</label>
          <select id="st-clock" value={settings.hour12 ? '12' : '24'} onChange={(e) => saveSettings({ hour12: e.target.value === '12' })}>
            <option value="12">12-hour (5:30 PM)</option>
            <option value="24">24-hour (17:30)</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="st-week">Week starts on</label>
          <select id="st-week" value={settings.week_start} onChange={(e) => saveSettings({ week_start: Number(e.target.value) as 0 | 1 })}>
            <option value={1}>Monday</option>
            <option value={0}>Sunday</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="st-theme">Look</label>
          <select id="st-theme" value={settings.theme} onChange={(e) => saveSettings({ theme: e.target.value as Settings['theme'] })}>
            <option value="auto">Same as my device</option>
            <option value="paper">Paper (light)</option>
            <option value="night">Night ink (dark)</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="st-water">Water goal (glasses)</label>
          <input id="st-water" type="number" min={1} max={20} value={settings.water_goal} onChange={(e) => saveSettings({ water_goal: Math.max(1, Number(e.target.value) || 8) })} />
        </div>
      </div>

      <label className="switch">
        <span>Suggest a backup once a week</span>
        <input type="checkbox" checked={settings.weekly_backup_nudge} onChange={(e) => saveSettings({ weekly_backup_nudge: e.target.checked })} />
      </label>

      <h3>Prayer times place</h3>
      <p className="small muted">
        {settings.use_device_location ? 'Using your phone location. It stays on this device and is never synced.' : 'Using Lahore.'}
      </p>
      <div className="row">
        {settings.use_device_location ? (
          <button
            className="btn ghost small"
            onClick={async () => {
              await clearLocation();
              await saveSettings({ use_device_location: false });
              setLocMsg('');
            }}
          >
            Go back to Lahore
          </button>
        ) : (
          <button
            className="btn ghost small"
            onClick={async () => {
              setLocMsg('Asking for location…');
              try {
                await askDeviceLocation();
                await saveSettings({ use_device_location: true });
                setLocMsg('Done. Prayer times now use your location.');
              } catch (e) {
                setLocMsg(e instanceof Error ? e.message : 'Using Lahore.');
              }
            }}
          >
            Use my phone location
          </button>
        )}
      </div>
      {locMsg && (
        <p className="small" role="status">
          {locMsg}
        </p>
      )}

      <h3>Spending categories</h3>
      <ul className="list">
        {settings.categories.map((c) => (
          <li key={c} className="item" style={{ minHeight: 44 }}>
            <span className="text">{c}</span>
            {settings.categories.length > 1 && (
              <button className="icon-btn" aria-label={'Remove category ' + c} onClick={() => saveSettings({ categories: settings.categories.filter((x) => x !== c) })}>
                ✕
              </button>
            )}
          </li>
        ))}
      </ul>
      <form
        className="row"
        style={{ marginTop: 6 }}
        onSubmit={(e) => {
          e.preventDefault();
          const c = newCat.trim();
          if (c && !settings.categories.includes(c)) saveSettings({ categories: [...settings.categories, c] });
          setNewCat('');
        }}
      >
        <label htmlFor="st-cat" className="sr-only">
          New category
        </label>
        <input id="st-cat" className="grow" value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="New category" />
        <button className="btn ghost" type="submit">
          Add
        </button>
      </form>
    </section>
  );
}
