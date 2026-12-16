-- Ascend: run this once in Supabase (SQL Editor > New query > paste > Run).
create table if not exists public.players (
  id uuid primary key,
  name text not null,
  group_code text,
  ab_exercise text not null default 'Sit-ups',
  push_token text,          -- Expo push token (Android app)
  web_push jsonb,           -- Web Push subscription (iPhone Home Screen app)
  reminder_hour int not null default 18,
  reminder_minute int not null default 0,
  tz text not null default 'UTC',
  last_reminded date,       -- set by the notify function
  last_cleared_alert date,  -- set by the notify function
  updated_at timestamptz not null default now()
);
-- Upgrading an older setup? These lines add the new columns safely.
alter table public.players add column if not exists web_push jsonb;
alter table public.players add column if not exists reminder_hour int not null default 18;
alter table public.players add column if not exists reminder_minute int not null default 0;
alter table public.players add column if not exists tz text not null default 'UTC';
alter table public.players add column if not exists last_reminded date;
alter table public.players add column if not exists last_cleared_alert date;
create index if not exists players_group_idx on public.players (group_code);

create table if not exists public.logs (
  id uuid primary key,
  player_id uuid not null references public.players (id) on delete cascade,
  group_code text not null,
  day date not null,
  pushups int not null default 0 check (pushups between 0 and 2000),
  abs int not null default 0 check (abs between 0 and 5000),
  logged_at timestamptz not null default now()
);
create index if not exists logs_group_idx on public.logs (group_code, logged_at);

-- No logins: the app uses the public "anon" key. These rules let the app read and
-- write these two tables only. Anyone who has the app's key could too, which is
-- fine for a private friends app but don't store anything sensitive here.
alter table public.players enable row level security;
alter table public.logs enable row level security;

drop policy if exists "app access" on public.players;
create policy "app access" on public.players for all to anon using (true) with check (true);
drop policy if exists "app access" on public.logs;
create policy "app access" on public.logs for all to anon using (true) with check (true);
