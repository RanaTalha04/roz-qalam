-- Roz Qalam: first schema. Never edit an applied migration; add a new file instead.
-- Every table: device-made id, owner, timestamps, soft delete, and a server clock for sync.

create schema if not exists private;

-- Sets the server clock used by "sync only what changed".
create or replace function private.touch_server_updated_at()
returns trigger language plpgsql as $$
begin
  new.server_updated_at := clock_timestamp();
  return new;
end $$;

-- Helper that adds the common columns, keys, row-level security and trigger to a table.
create or replace function private.setup_owned_table(t text)
returns void language plpgsql as $$
begin
  execute format('alter table public.%I enable row level security', t);
  execute format('alter table public.%I force row level security', t);
  execute format($p$create policy "own rows: select" on public.%I for select to authenticated using (user_id = (select auth.uid()))$p$, t);
  execute format($p$create policy "own rows: insert" on public.%I for insert to authenticated with check (user_id = (select auth.uid()))$p$, t);
  execute format($p$create policy "own rows: update" on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))$p$, t);
  execute format($p$create policy "own rows: delete" on public.%I for delete to authenticated using (user_id = (select auth.uid()))$p$, t);
  execute format('create index %I on public.%I (user_id, server_updated_at)', t || '_sync_idx', t);
  execute format('create trigger touch before insert or update on public.%I for each row execute function private.touch_server_updated_at()', t);
end $$;

create table public.settings (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now(),
  language text not null default 'en',
  currency text not null default 'PKR',
  timezone text not null default 'Asia/Karachi',
  hour12 boolean not null default true,
  week_start smallint not null default 1,
  hide_private_in_notifications boolean not null default true,
  hide_task_names boolean not null default false,
  push_to_computer boolean not null default false,
  weekly_backup_nudge boolean not null default true,
  prayer_reminders jsonb not null default '{}'::jsonb,
  use_device_location boolean not null default false,
  categories jsonb not null default '[]'::jsonb,
  water_goal smallint not null default 8,
  theme text not null default 'auto',
  primary key (user_id, id)
);

create table public.tasks (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now(),
  title text not null,
  date date,
  time text check (time is null or time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  easy boolean not null default false,
  top boolean not null default false,
  done_at timestamptz,
  rolled_from date,
  notes text not null default '',
  primary key (user_id, id)
);

create table public.prayer_logs (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now(),
  date date not null,
  prayer text not null check (prayer in ('fajr', 'dhuhr', 'asr', 'maghrib', 'isha')),
  done boolean not null default false,
  primary key (user_id, id)
);

create table public.habits (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now(),
  name text not null,
  kind text not null check (kind in ('check', 'water', 'focus')),
  goal integer not null default 0,
  archived boolean not null default false,
  primary key (user_id, id)
);

create table public.habit_logs (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now(),
  habit_id text not null,
  date date not null,
  done boolean not null default false,
  auto boolean not null default false,
  primary key (user_id, id)
);

create table public.daily_logs (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now(),
  date date not null,
  water smallint not null default 0,
  sleep_hours numeric(4, 2),
  mood smallint check (mood between 1 and 5),
  primary key (user_id, id)
);

create table public.expenses (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now(),
  date date not null,
  paisa bigint not null check (paisa >= 0), -- whole paisa, never decimals
  category text not null,
  note text not null default '',
  primary key (user_id, id)
);

create table public.focus_sessions (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now(),
  task_id text,
  first_step text not null default '',
  started_at timestamptz not null,
  minutes integer not null default 0,
  planned_minutes integer not null default 10,
  date date not null,
  primary key (user_id, id)
);

create table public.journal_entries (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now(),
  date date not null,
  kind text not null default 'day' check (kind in ('day', 'review')),
  text text not null default '',
  primary key (user_id, id)
);

create table public.goals (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now(),
  title text not null,
  kind text not null check (kind in ('steps', 'number', 'habit')),
  steps jsonb not null default '[]'::jsonb,
  target numeric not null default 0,
  source text check (source is null or source in ('tasks_done', 'focus_minutes', 'water', 'habit_days')),
  habit_id text,
  start_date date not null,
  end_date date,
  primary key (user_id, id)
);

create table public.vision_items (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now(),
  kind text not null check (kind in ('photo', 'words')),
  text text not null default '',
  photo_path text,
  size_bytes integer not null default 0,
  sort integer not null default 0,
  primary key (user_id, id)
);

create table public.reminders (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now(),
  kind text not null check (kind in ('task', 'prayer')),
  ref_id text not null,
  fire_at timestamptz not null,
  title text not null check (char_length(title) <= 80),
  sent_at timestamptz,     -- set by the server only
  claimed_at timestamptz,  -- set by the server only
  primary key (user_id, id),
  unique (user_id, kind, ref_id) -- one reminder per task, even if a check runs twice
);
create index reminders_due_idx on public.reminders (fire_at) where sent_at is null and deleted_at is null;

create table public.push_subscriptions (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now(),
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  device_kind text not null default 'phone' check (device_kind in ('phone', 'computer')),
  label text not null default '',
  primary key (user_id, id)
);

select private.setup_owned_table(t)
from unnest(array['settings', 'tasks', 'prayer_logs', 'habits', 'habit_logs', 'daily_logs', 'expenses',
  'focus_sessions', 'journal_entries', 'goals', 'vision_items', 'reminders', 'push_subscriptions']) as t;

-- The app may never set server-owned reminder fields. A new fire time starts fresh.
create or replace function private.guard_reminder()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    if tg_op = 'INSERT' then
      new.sent_at := null;
      new.claimed_at := null;
    elsif new.fire_at is distinct from old.fire_at then
      new.sent_at := null;
      new.claimed_at := null;
    else
      new.sent_at := old.sent_at;
      new.claimed_at := old.claimed_at;
    end if;
  end if;
  return new;
end $$;
create trigger guard before insert or update on public.reminders
  for each row execute function private.guard_reminder();

-- Private photo storage: each user can only touch files in a folder named after their user id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vision', 'vision', false, 1048576, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do update set public = false;

create policy "vision: read own" on storage.objects for select to authenticated
  using (bucket_id = 'vision' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "vision: add own" on storage.objects for insert to authenticated
  with check (bucket_id = 'vision' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "vision: change own" on storage.objects for update to authenticated
  using (bucket_id = 'vision' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "vision: remove own" on storage.objects for delete to authenticated
  using (bucket_id = 'vision' and (storage.foldername(name))[1] = (select auth.uid())::text);

revoke all on schema private from anon, authenticated;
