# Decisions

Choices made where the plan left a detail open. Each one can be changed later.

| Decision | Why |
| --- | --- |
| **Dexie** (a small library over IndexedDB) for the device storage | It has numbered schema versions, so updates never erase data, and live queries that refresh the screen. |
| **adhan** library for prayer times | It is well tested, runs on the device, and has the Karachi method and the Hanafi Asr built in. |
| **TypeScript 5.9**, not the new 7.x | 7.x is a new compiler. 5.9 works with every tool used here. |
| **web-push 3.6.7** in the push function | It is the version widely used in Supabase Edge Functions. 4.0 is very new. |
| No router or chart library | Fewer downloads, so Today opens fast. Tabs use the address (`#/today`), and charts are small SVGs. |
| Other tabs load only when opened | Keeps the first page small. Today is in the first download. |
| Some ids are made from their meaning, e.g. `daily-2026-03-10`, `prayer-2026-03-10-fajr`, `rem-task-<task id>` | Two devices then write to the same record instead of making copies. One reminder per task is guaranteed by its id. |
| Server tables use `(user_id, id)` as the key | Ids are made on the device. This keeps each account separate, even if two ids were ever the same. |
| Pull uses a server clock (`server_updated_at`), merge uses your edit time (`updated_at`) | The server clock cannot be wrong, so no change is missed. Your edit time decides which edit is newest. |
| A delete always wins in a merge | "Deleted items stay deleted," even if an old device sends an older edit later. |
| The push function marks a reminder **sent before** sending it | A reminder can never be sent twice. If sending fails, you miss one reminder rather than get two. |
| Reminders older than 6 hours are skipped, not sent late | A reminder that arrives hours late is not gentle. |
| A task time already in the past gets no reminder | Same reason. |
| Prayer reminders are planned for 7 days ahead, and topped up each time you open the app | The server stays simple and does not need prayer times. Open the app at least once a week to keep them going. |
| The Asr reminder uses the **Hanafi** (later) time | Most people in Pakistan pray Asr by the Hanafi time, and a reminder that comes too early is not useful. Both times are always shown. |
| Location is rounded to about 1 km and kept only in a local table that never syncs | That is enough for prayer times and keeps your exact place private. |
| Backup is one `.json` file with photos inside, **not encrypted** | It is simple and opens anywhere. The app and the guides say clearly that it is not locked. |
| Restore **merges** instead of wiping | Restoring an older file never deletes newer notes. The newest edit wins. |
| Photos are shrunk to JPEG of about 300 KB (largest side up to 1600 px) | Fits many photos in the free 1 GB storage. |
| Photo space is measured against 1 GB (the free storage) | The meter warns you at 80%. |
| Two starter habits: "Drink water" (8 glasses) and "Focus a little" (10 min) | The page is not empty on the first day, and both tick themselves. |
| A habit you remove is "put away", not deleted | Its history and goals still count. |
| Auto-ticks are removed if the goal is no longer met (e.g. a water tap by mistake), but your own ticks are never removed | It stays honest without undoing your own choices. |
| Quick add understands "5pm", "at 9:30" and "easy" at the end | Planning a day stays under 2 minutes. |
| Money understands "Rs", commas, paisa (99.50) and "1.5k" | These are common ways to write amounts in Pakistan. |
| Weekly review: look back, what went well, what felt heavy, up to 3 things for next week | Short, and it ends with a plan. Everything is optional. The review is saved as a journal entry. |
| Weekly review and backup suggestions are soft notes on Today, with "Not today" | They are gentle and never block you. |
| Language and currency settings show only English and PKR for now | They are in the settings and stored, ready for more options later. |
| Sign-up is in the app, so you can make your account; then you turn sign-ups off in Supabase | You never type your password anywhere else. |
| Session saved in browser storage (`roz-qalam-auth`) | "Stay logged in on my own devices." Log out on shared devices. |
| Local stand-in server (`scripts/mock-sync-server.mjs`) for tests | Sync can be tested fully without any account. |
