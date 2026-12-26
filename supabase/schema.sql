-- SmartExpense Tracker: tables and security rules.
-- Run in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- Safe to run more than once. It does not alter tables that already exist.

-- IDs are text so that existing browser data (tx_..., sg_..., br_...) can be
-- imported unchanged. The key includes user_id so two users importing the same
-- backup do not collide.

create table if not exists public.transactions (
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id             text not null,
  title          text not null,
  amount         numeric(14, 2) not null check (amount >= 0),
  category       text not null,
  date           date not null,
  notes          text not null default '',
  type           text not null check (type in ('income', 'expense')),
  payment_method text,
  created_at     timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.savings_goals (
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id              text not null,
  name            text not null,
  target_amount   numeric(14, 2) not null check (target_amount >= 0),
  current_savings numeric(14, 2) not null default 0,
  completed       boolean not null default false,
  date_created    date not null default current_date,
  created_at      timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.bill_reminders (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         text not null,
  name       text not null,
  due_date   date not null,
  amount     numeric(14, 2) not null check (amount >= 0),
  category   text not null,
  is_paid    boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- One row per user.
create table if not exists public.user_settings (
  user_id  uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  budget   numeric(14, 2) not null default 0 check (budget >= 0),
  currency text not null default 'USD',
  theme    text not null default 'light' check (theme in ('light', 'dark'))
);

-- Row Level Security: each user can only read and change their own rows.
alter table public.transactions   enable row level security;
alter table public.savings_goals  enable row level security;
alter table public.bill_reminders enable row level security;
alter table public.user_settings  enable row level security;

drop policy if exists "Own rows only" on public.transactions;
create policy "Own rows only" on public.transactions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Own rows only" on public.savings_goals;
create policy "Own rows only" on public.savings_goals
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Own rows only" on public.bill_reminders;
create policy "Own rows only" on public.bill_reminders
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Own rows only" on public.user_settings;
create policy "Own rows only" on public.user_settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Access for signed-in users only. Visitors who are not signed in get nothing.
revoke all on public.transactions, public.savings_goals,
  public.bill_reminders, public.user_settings from anon;

grant select, insert, update, delete on public.transactions, public.savings_goals,
  public.bill_reminders, public.user_settings to authenticated;
