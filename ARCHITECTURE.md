# How Roz Qalam works

## The whole system

```mermaid
flowchart LR
  subgraph Device["Your phone or computer"]
    UI["Screens<br/>(React)"] --> Rules["App rules<br/>(plain TypeScript)"]
    UI --> Store["Local storage<br/>(IndexedDB via Dexie)"]
    Rules --> Store
    Store --> Queue["Sync queue<br/>(outbox table)"]
    Queue --> Sync["Sync engine"]
    SW["Service worker<br/>(offline files + push)"]
  end
  subgraph Supabase["Supabase (free)"]
    Auth["Login"]
    DB[("Postgres<br/>with row-level security")]
    Files[("Private photo bucket")]
    Cron["pg_cron, every minute"]
    Fn["send-push function"]
  end
  Sync <--> Auth
  Sync <--> DB
  Sync <--> Files
  Cron --> DB
  Cron -- "only when a reminder is due" --> Fn
  Fn -- "Web Push" --> SW
  Host["Cloudflare Pages<br/>(static files)"] --> SW
```

There are four layers, and each one only talks to the next:

1. **Screens** (`*.tsx`) show things and call the local storage functions. They never talk to Supabase.
2. **App rules** (`rules.ts`) are plain functions with no screen and no database, for example `rollOver`, `lowEnergyPick`, `prayerTimes`, `daysDone`, `parseExpense`, `planTaskReminder` and `mergeRecord`. Tests check them directly.
3. **Local storage** (`repo.ts`, `src/data/`) saves every change to IndexedDB **and** adds it to the sync queue in the same step.
4. **Sync** (`src/sync/`) sends the queue to the server and fetches changes. It only works through the `Remote` interface, which has a Supabase version and test stand-ins.

## How data syncs

```mermaid
sequenceDiagram
  participant S as Screen
  participant L as IndexedDB
  participant Q as Outbox
  participant E as Sync engine
  participant R as Supabase
  S->>L: save task (updated_at = now)
  L->>Q: queue "tasks:id" (one entry per record)
  Note over E: runs on start, when online, every minute, and 2.5 s after a change
  E->>Q: read due entries
  E->>R: upsert by (user_id, id)
  alt success
    E->>Q: remove entry (only if the record did not change meanwhile)
  else offline or paused
    E->>Q: keep it, try later (5 s, 10 s, 20 s ... up to 30 min)
  end
  E->>R: fetch rows with server_updated_at > last seen
  R-->>E: changed rows
  E->>L: merge: a delete wins, else the newest updated_at wins
```

- **Nothing is lost:** a change leaves the queue only after the server has saved it.
- **Nothing repeats:** sending is an upsert by id, so sending twice gives the same result.
- **Only what changed:** each table remembers the last server time it saw.
- **Photos** upload to `vision/<your user id>/<item id>.jpg` and download on other devices when missing.

## How a reminder is sent

```mermaid
sequenceDiagram
  participant A as App
  participant DB as Postgres
  participant C as pg_cron (every minute)
  participant F as send-push function
  participant P as Phone
  A->>DB: reminder row (one per task, id rem-task-<task>)
  Note over DB: a trigger stops the app from setting sent_at
  C->>DB: claim due rows (FOR UPDATE SKIP LOCKED, set claimed_at)
  alt nothing due
    C-->>C: stop, no function call
  else something due
    C->>F: POST claimed ids + secret (pg_net)
    F->>DB: set sent_at where sent_at is null
    F->>DB: is the task done or deleted? then skip
    F->>P: Web Push (short text, task name hidden if you chose)
  end
```

- A task that moves to tomorrow by itself keeps its old reminder time, so there is no second reminder.
- If you pick a new time yourself, the reminder's `fire_at` changes and the database trigger clears `sent_at`, so exactly one new reminder is sent.
- Duplicates are stopped three ways: one row per task (`unique (user_id, kind, ref_id)`), an atomic claim, and "set sent_at only if empty" before sending.
- Journal text and money are never part of a reminder.

## Database tables

```mermaid
erDiagram
  USERS ||--o{ TASKS : owns
  USERS ||--o{ PRAYER_LOGS : owns
  USERS ||--o{ HABITS : owns
  HABITS ||--o{ HABIT_LOGS : "ticked on"
  USERS ||--o{ DAILY_LOGS : "water, sleep, mood"
  USERS ||--o{ EXPENSES : owns
  USERS ||--o{ FOCUS_SESSIONS : owns
  TASKS ||--o{ FOCUS_SESSIONS : "focused on"
  USERS ||--o{ JOURNAL_ENTRIES : owns
  USERS ||--o{ GOALS : owns
  USERS ||--o{ VISION_ITEMS : owns
  TASKS ||--o| REMINDERS : "one reminder"
  USERS ||--o{ PUSH_SUBSCRIPTIONS : devices
  USERS ||--|| SETTINGS : has
```

Every table has `id` (made on the device), `user_id`, `created_at`, `updated_at`, `deleted_at` and `server_updated_at`. Money is `paisa bigint`. Exact times are `timestamptz` (UTC). Calendar days are `date` in your time zone.

## Folders

| Folder | What is inside |
| --- | --- |
| `src/app/` | App shell, tabs, status messages (offline, sync paused, storage full) |
| `src/ui/` | Paper notebook look (`theme.css`), tick boxes, icons, sheet, bar chart |
| `src/data/` | Local database schema (`db.ts`), save functions with the queue (`store.ts`), record types, backup |
| `src/sync/` | Sync engine, merge rule, Supabase connection, test stand-ins |
| `src/features/today` | Today page and gentle notes (backup, Sunday review) |
| `src/features/tasks` | Tasks, quick add, task moving, low energy, Plan page |
| `src/features/prayers` | Prayer times and ticks |
| `src/features/reminders` | Reminder rules, push subscription, prayer reminders |
| `src/features/habits`, `wellbeing` | Habits with auto-ticks; water, sleep and mood |
| `src/features/money`, `focus` | Expense typing and totals; focus timer |
| `src/features/journal`, `goals`, `vision`, `review` | Journal, goals, vision board with photo shrinking, charts and weekly review |
| `src/features/settings`, `sync` | Me page, settings, backup screen, login screen |
| `src/sw.ts` | Service worker: offline files, push, notification tap |
| `supabase/migrations/` | Numbered SQL files. Add a new one for each change; never edit old ones |
| `supabase/functions/send-push/` | The push function |
| `tests/unit`, `tests/e2e` | Rule tests (Vitest) and full app tests (Playwright) |
| `scripts/` | Local stand-in server, privacy test, icon maker, screenshots |

## Main tools, and why

| Tool | Why |
| --- | --- |
| React + TypeScript + Vite | Common, fast and well documented. Vite builds plain static files. |
| vite-plugin-pwa (Workbox) | Makes the app installable and work offline, with our own service worker for push. |
| Dexie | Easy IndexedDB with versioned upgrades and live updates. |
| adhan | Accurate prayer times on the device. Has the Karachi method and Hanafi Asr. |
| Supabase | Free login, Postgres with row-level security, private storage, cron and functions in one place. |
| Web Push (VAPID) | The only free way to notify a closed web app on Android. |
| Cloudflare Pages | Free, fast in Pakistan, and serves unlimited visits to static files. |
| Vitest, fake-indexeddb, Playwright | Tests for rules, the local database, and real browsers. |

## What could go wrong, and how to fix it

| Problem | What you see | Fix |
| --- | --- | --- |
| Supabase free project paused | "Sync is paused" | SETUP.md step 10. The app keeps working offline. |
| No internet | "You are offline" | Nothing. Changes sync when you are back online. |
| Reminders do not arrive | No notification | SETUP.md step 9: battery settings, permission, function logs. |
| Notifications blocked | Message in Me → Reminders | Allow notifications in the site settings. |
| Phone storage full | "This device is out of space" | Free space, or remove photos. |
| Lost phone, or browser data cleared | Empty app | Log in again (sync brings it back) or restore your backup file. |
| A migration fails | `db push` shows an error | Fix it in a **new** migration file. Never edit an applied one. |
| Two devices edit the same thing offline | The later edit wins | This is by design. Deletes always win. |
| Photo space over 80% | Warning on the vision board | Remove old photos. |
| Clock set wrong on a device | An edit may count as older or newer than it is | Use automatic time on your devices. Pulling uses the server clock, so no change is missed. |

## Running costs

**Rs 0 a month.** Everything uses free plans, the free `pages.dev` address and the free Supabase address. If you pass a free limit, nothing is charged: Supabase limits or pauses the project, and Cloudflare waits for next month's builds. The app keeps working on your device the whole time.

## How to change things

### 1. Colours

All colours are tokens at the top of `src/ui/theme.css`:

```css
:root {
  --paper: #fbf6e9;     /* page colour */
  --ink: #1f2b4d;       /* main text */
  --tab-today: #e8b04a; /* Today tab */
}
```

Change a value, then run `npm run dev` to see it. The dark "night ink" colours are in `:root[data-theme='night']`. Keep text contrast at 4.5:1 or more (check with any online contrast checker).

### 2. Prayer settings

Open `src/features/prayers/rules.ts`:

- **Default city:** change `LAHORE` to your city's latitude and longitude.
- **Method:** `CalculationMethod.Karachi()` is used twice in `prayerTimes`. Swap it for another adhan method, for example `CalculationMethod.MuslimWorldLeague()`.
- **Small corrections:** add minutes with `std.adjustments.fajr = 2` (and the same on `han`).
- **Asr reminder time:** in `src/features/reminders/prayerRules.ts`, change `times.asrHanafi` to `times.asr` to get reminders at the standard time.

Run `npm test` afterwards. The prayer test checks Lahore times, so update it if you change the default city.

### 3. Expense categories

- **From the app:** Me → Settings → Spending categories. Add or remove names. This syncs.
- **Default list for a new device:** `DEFAULT_CATEGORIES` in `src/features/settings/defaults.ts`.
- **Words that suggest a category:** `CATEGORY_WORDS` in `src/features/money/rules.ts`. For example, add `'panda'` to `Food`. A new category needs a name in both places (or in Settings) to be suggested.

Run `npm test` to check that "250 lunch" still means Food.
