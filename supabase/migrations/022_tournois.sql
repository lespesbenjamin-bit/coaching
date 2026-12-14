-- ESPACE TOURNOIS (/tournois-padel) — migration 022, additive et rejouable. Prérequis : 003 (is_admin()).
-- Lecture publique des tournois PUBLIÉS ; écriture réservée à l'administration ; favoris privés à chaque joueur connecté.
-- Aucune donnée fictive n'est insérée ici : le jeu de démonstration vit dans le code (/tournois-padel?demo=1) et n'est jamais enregistré.

create table if not exists public.tournament_clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  address text check (address is null or char_length(address) <= 200),
  city text check (city is null or char_length(city) <= 80),
  postal_code text check (postal_code is null or postal_code ~ '^[0-9]{5}$'),
  department text check (department is null or department ~ '^(2A|2B|[0-9]{2,3})$'),
  latitude double precision check (latitude is null or latitude between -90 and 90),
  longitude double precision check (longitude is null or longitude between -180 and 180),
  website text check (website is null or website ~ '^https?://[^ ]+$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((latitude is null) = (longitude is null))                                    -- coordonnées complètes ou absentes
);
create unique index if not exists tournament_clubs_name_city_key on public.tournament_clubs (lower(name), lower(coalesce(city, '')));
create index if not exists tournament_clubs_department_idx on public.tournament_clubs (department);
create index if not exists tournament_clubs_geo_idx on public.tournament_clubs (latitude, longitude) where latitude is not null;

create table if not exists public.tournament_events (
  id uuid primary key default gen_random_uuid(),
  external_id text check (external_id is null or char_length(external_id) <= 80),    -- identifiant chez la source (dédoublonnage)
  source text not null default 'manual' check (source ~ '^[a-z0-9_-]{1,40}$'),      -- manual, csv, fft-tenup…
  source_url text check (source_url is null or source_url ~ '^https?://[^ ]+$'),
  name text not null check (char_length(btrim(name)) between 1 and 160),
  category text not null check (category in ('P25', 'P50', 'P100', 'P250', 'P500', 'P1000', 'P1500', 'P2000', 'P3000')),
  event_type text not null check (event_type in ('hommes', 'femmes', 'mixte', 'jeunes')),
  age_category text check (age_category is null or age_category in ('U10', 'U12', 'U14', 'U16', 'U18', '+45', '+55')),
  club_id uuid references public.tournament_clubs(id) on delete set null,
  start_date date not null,
  end_date date not null,
  start_time time,                                                                     -- heure de Paris ; null = inconnue
  registration_deadline date,
  registration_url text check (registration_url is null or registration_url ~ '^https?://[^ ]+$'),
  registration_status text not null default 'unknown' check (registration_status in ('open', 'full', 'waitlist', 'upcoming', 'unknown')),
  entry_fee numeric(7, 2) check (entry_fee is null or entry_fee >= 0),                -- € par joueur ; null = inconnu
  number_of_pairs int check (number_of_pairs is null or number_of_pairs between 0 and 500),
  description text check (description is null or char_length(description) <= 1000),
  is_published boolean not null default false,
  is_cancelled boolean not null default false,
  manual_fields text[] not null default '{}',                                          -- champs corrigés à la main : jamais écrasés par une synchronisation
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date and end_date <= start_date + 31)
);
create unique index if not exists tournament_events_source_ext_key on public.tournament_events (source, external_id) where external_id is not null;
create index if not exists tournament_events_date_idx on public.tournament_events (start_date, end_date) where is_published;
create index if not exists tournament_events_category_idx on public.tournament_events (category, start_date) where is_published;
create index if not exists tournament_events_club_idx on public.tournament_events (club_id);
create index if not exists tournament_events_natural_idx on public.tournament_events (club_id, start_date, category, event_type);

create table if not exists public.tournament_favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tournament_id uuid not null references public.tournament_events(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, tournament_id)
);
create index if not exists tournament_favorites_user_idx on public.tournament_favorites (user_id);

create table if not exists public.tournament_sync_logs (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  status text not null check (status in ('running', 'success', 'partial', 'error', 'skipped')),
  trigger text not null default 'admin' check (trigger in ('admin', 'cron')),
  file_name text,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  imported_count int not null default 0,
  updated_count int not null default 0,
  cancelled_count int not null default 0,
  skipped_count int not null default 0,
  error_details text
);
create index if not exists tournament_sync_logs_started_idx on public.tournament_sync_logs (started_at desc);

-- RLS
alter table public.tournament_clubs enable row level security;
alter table public.tournament_events enable row level security;
alter table public.tournament_favorites enable row level security;
alter table public.tournament_sync_logs enable row level security;

drop policy if exists public_read on public.tournament_clubs;
create policy public_read on public.tournament_clubs for select to anon, authenticated using (true);
drop policy if exists admin_all on public.tournament_clubs;
create policy admin_all on public.tournament_clubs for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists public_read on public.tournament_events;
create policy public_read on public.tournament_events for select to anon, authenticated using (is_published);
drop policy if exists admin_all on public.tournament_events;
create policy admin_all on public.tournament_events for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists own_all on public.tournament_favorites;
create policy own_all on public.tournament_favorites for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.tournament_events t where t.id = tournament_id and t.is_published));

drop policy if exists admin_all on public.tournament_sync_logs;
create policy admin_all on public.tournament_sync_logs for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Défense en profondeur : un visiteur ne peut jamais écrire, et ne voit pas le journal
revoke insert, update, delete, truncate on public.tournament_clubs, public.tournament_events, public.tournament_favorites, public.tournament_sync_logs from anon;
revoke all on public.tournament_sync_logs, public.tournament_favorites from anon;
