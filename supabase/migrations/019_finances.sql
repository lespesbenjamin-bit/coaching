-- Module isolé, sans modification de tables existantes.
create table if not exists public.finance_settings (
  id boolean primary key default true check(id),
  urssaf_bps integer not null default 2180 check(urssaf_bps between 0 and 10000)
);
insert into public.finance_settings(id,urssaf_bps) values(true,2180) on conflict do nothing;
create table if not exists public.finance_entries (
  id uuid primary key default gen_random_uuid(),
  activity_date date not null,
  label text not null check(length(label) between 1 and 200),
  category text not null check(category in ('coaching','tournoi')),
  status text not null check(status in ('acquis','potentiel','annule')),
  source text not null check(source in ('manual','internal','bookmycoach')),
  source_ref text unique,
  minutes integer not null default 0 check(minutes between 0 and 1440),
  revenue_cents integer not null check(revenue_cents between 0 and 10000000),
  fee_cents integer not null check(fee_cents between 0 and 10000000),
  fee_paid boolean not null default false,
  note text not null default '' check(length(note)<=1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists finance_entries_date_idx on public.finance_entries(activity_date);
alter table public.finance_settings enable row level security;
alter table public.finance_entries enable row level security;
revoke all on public.finance_settings,public.finance_entries from anon,authenticated;
grant select,insert,update,delete on public.finance_settings,public.finance_entries to service_role;
