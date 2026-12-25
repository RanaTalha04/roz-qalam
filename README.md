# Roz Qalam (daily pen)

A private planner notebook for one person. It works on Android and Linux as an installable web app (PWA).

- **Today:** prayers, top 3 tasks, timetable, habits, water, sleep, mood and quick add
- **Plan:** all tasks, day and week view, and a focus timer
- **Money:** type "250 lunch" and it is saved as Rs 250 in Food, with totals by month
- **Journal:** your mood and a few lines a day
- **Me:** goals, charts, vision board, weekly review, reminders, settings, sync and backup

Everything is saved on your device first, so the app works fully offline. Sync (Supabase) and reminders (Web Push) are optional and free.

No ads, no tracking, no AI features and no sharing.

## Run it on your computer

You need Node.js 22 or newer.

```bash
npm install
npm run dev            # open http://localhost:5173
```

Without a `.env.local` file, the app runs on this device only. That is fine.

To try sync with the local stand-in server (no account needed):

```bash
node scripts/mock-sync-server.mjs &
VITE_SYNC_MODE=mock npm run dev
```

Then open Me → Sync and log in with any email and password.

## Tests

```bash
npm test               # rules: task moving, low energy, prayer times, habits, money, sync, reminders, backup
npm run test:e2e       # full app in Android Chrome, Linux Chromium and Linux Firefox
npm run test:rls       # privacy test with two test users (needs local Supabase: npx supabase start)
npm run build          # makes plain static files in dist/
```

## More

- [SETUP.md](SETUP.md): Supabase, push keys, hosting, installing on your phone and computer
- [ARCHITECTURE.md](ARCHITECTURE.md): how it works, and how to change things
- [DECISIONS.md](DECISIONS.md): choices made for you, and why
