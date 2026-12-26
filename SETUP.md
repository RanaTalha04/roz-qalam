# Setup

Every step uses free plans only. Never pick a paid plan, add-on or trial. If a page asks for a card, stop.

You can skip all of this and use the app on one device. Sync and reminders need steps 1 to 5.

## Free limits (checked December 2026)

| Service | Free limit | What happens if you pass it |
| --- | --- | --- |
| Supabase database | 500 MB per project | The app uses well under 50 MB for years of notes. Supabase may limit the project until you remove data. It does not charge you. |
| Supabase file storage | 1 GB | Photos are about 300 KB each, so about 3,000 photos. The app warns you at 80%. |
| Supabase Edge Functions | 500,000 calls a month | A reminder uses one call per minute with something due. 20 reminders a day is about 600 a month. |
| Supabase data out (egress) | 5 GB a month | Normal use is a few MB. |
| Supabase pausing | A free project pauses after **1 week with no activity** | The app keeps working offline and shows "Sync is paused". See step 9. |
| Supabase backups | Free projects have no automatic backups | Use the app's own backup (Me → Backup). |
| Cloudflare Pages | 500 builds a month, 20,000 files, unlimited visits to static files | This app is about 20 files. |

Links: [Supabase pricing](https://supabase.com/pricing), [Supabase billing](https://supabase.com/docs/guides/platform/billing-on-supabase), [Database size](https://supabase.com/docs/guides/platform/database-size), [Edge Function usage](https://supabase.com/docs/guides/platform/manage-your-usage/edge-function-invocations), [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/).
Limits can change, so check these pages once a year.

Running cost: **Rs 0**. Running out of a free limit never charges you. Supabase limits the project and Cloudflare stops new builds until next month.

## 1. Make a free Supabase project

1. Go to <https://supabase.com> and sign up with GitHub or email. Choose the **Free** plan.
2. Click **New project**. Name it `roz-qalam`. Pick the region **closest to Pakistan** (for example Mumbai or Singapore). Save the database password in your password manager.
3. Open **Project Settings → API**. Copy the **Project URL** and the **anon public** key.

## 2. Put the settings on your computer

```bash
cp .env.example .env.local
```

Open `.env.local` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. This file is in `.gitignore`, so it never goes into git.
The anon key is safe in the browser because row-level security protects every row. **Never** put the `service_role` key in this file.

## 3. Create the tables

```bash
npx supabase login        # run in your own terminal, it opens the browser
npx supabase link --project-ref YOUR-PROJECT-REF    # the part before .supabase.co
npx supabase db push --remote                        # runs supabase/migrations in order on your project
```

This creates the tables, turns on row-level security, makes the private `vision` photo bucket, and starts the reminder check (pg_cron). Updates add new migration files and never erase data.

## 4. Make your account, then turn off new sign-ups

1. Run the app (`npm run dev`), open **Me → Sync and login**, type your email and a strong password, and press **Create my account**.
2. In Supabase, open **Authentication → Sign In / Providers**. Turn **off** "Allow new users to sign up". Press **Save**.
3. Now nobody else can make an account. "Create my account" in the app will say sign-ups are turned off.

If email confirmation is on, confirm your email first. You can turn it off in **Authentication → Sign In / Providers → Email**.

## 5. Push keys for reminders

1. Make the keys (on your computer, once):

   ```bash
   npx web-push generate-vapid-keys
   ```

2. Put the **public** key in `.env.local` as `VITE_VAPID_PUBLIC_KEY`.
3. Make a long random secret: `openssl rand -hex 32`.
4. Save the secrets in Supabase (they never go in git):

   ```bash
   npx supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:you@example.com SEND_PUSH_SECRET=the-random-secret
   npx supabase functions deploy send-push --no-verify-jwt
   ```

5. In Supabase, open **SQL Editor** and run this (use your project ref and the same secret):

   ```sql
   select vault.create_secret('https://YOUR-PROJECT-REF.supabase.co/functions/v1/send-push', 'send_push_url');
   select vault.create_secret('the-random-secret', 'send_push_secret');
   ```

6. In the app, open **Me → Reminders** and press **Turn on reminders on this phone**.

## 6. Put the app online (Cloudflare Pages, free)

1. Push this project to a **private** GitHub repository. `.env.local` stays on your computer.
2. Go to <https://dash.cloudflare.com> and sign up free. Open **Workers & Pages → Create → Pages → Connect to Git**, and pick the repository.
3. Build command: `npm run build`. Output folder: `dist`.
4. Under **Environment variables**, add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `VITE_VAPID_PUBLIC_KEY`.
5. Press **Save and Deploy**. You get a free address like `roz-qalam.pages.dev`. Do not buy a domain.
6. In Supabase, open **Authentication → URL Configuration** and set **Site URL** to that address.

The build is plain static files in `dist/`, so it can move to any other static host (Netlify, GitHub Pages) with no code changes.

## 7. Install on Android

1. Open the `pages.dev` address in **Chrome**.
2. Tap the **⋮** menu, then **Add to home screen → Install**.
3. Open Roz Qalam from the home screen and log in once. You stay logged in.
4. For reminders when the phone sleeps: **Settings → Apps → Chrome → Battery → Unrestricted** (the words vary by phone). Some phones (Xiaomi, Oppo, Vivo) also need **Autostart** on for Chrome.

## 8. Install on Linux

- **Chrome or Chromium:** open the address, then click the install icon at the right of the address bar (or **⋮ → Cast, save and share → Install page as app**).
- **Firefox:** Firefox on Linux cannot install web apps. Use it as a pinned tab (right-click the tab → **Pin Tab**). Reminders still arrive while Firefox is open.
- To get reminders on the computer too, turn on **Me → Reminders → Also send to my computer**.

## 9. Test a reminder with the phone locked

1. In the app, add a task with a time **3 minutes from now**.
2. Wait until **Reminder not synced yet** goes away. That means the server has it.
3. Lock the phone and put it down.
4. Within about a minute of the time, one notification arrives. It arrives only once.
5. If nothing comes: check **Me → Reminders** says "On for this phone", check battery settings (step 7.4), and in Supabase look at **Edge Functions → send-push → Logs**. The logs never show task names.

## 10. If sync is paused (free project asleep)

The app shows **Sync is paused**. Your notes are safe on the device.

1. Go to <https://supabase.com/dashboard> and open the project.
2. Press **Restore project** (or "Resume"). It takes a few minutes and costs nothing.
3. Open the app. It syncs by itself.

To keep it awake, open the app on a synced device at least once a week.
A project paused for a long time (around 90 days) may not be restorable from the dashboard. That is one more reason to keep a recent backup file.

## 11. Run the privacy test (optional, on your computer)

```bash
npx supabase start          # local copy of Supabase in Docker, free
npm run test:rls            # makes two test users and checks they cannot see each other's data
npx supabase stop
```
