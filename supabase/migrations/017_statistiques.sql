-- STATISTIQUES : mesure d'audience anonyme du site (aucun cookie, aucune IP, aucune donnée personnelle).
-- Un identifiant aléatoire de visite (vid) relie les événements d'une même visite ; il n'est jamais relié à une personne.

create table if not exists public.site_events (
  id bigserial primary key,
  at timestamptz not null default now(),
  vid text not null check (vid ~ '^[a-f0-9]{8,32}$'),
  kind text not null check (kind in ('pageview', 'event')),
  name text not null check (name ~ '^[a-z0-9_]{1,40}$'),
  path text not null check (char_length(path) between 1 and 160 and path like '/%'),
  src text check (src is null or char_length(src) <= 40),
  medium text check (medium is null or char_length(medium) <= 40),
  campaign text check (campaign is null or char_length(campaign) <= 60),
  device text check (device in ('mobile', 'tablet', 'desktop', 'other')),
  props jsonb not null default '{}'::jsonb check (jsonb_typeof(props) = 'object' and pg_column_size(props) <= 600),
  srv boolean not null default false,
  ref text
);
create unique index if not exists site_events_ref_uq on public.site_events (ref) where ref is not null;
create index if not exists site_events_at_idx on public.site_events (at);
create index if not exists site_events_name_idx on public.site_events (name, at);
create index if not exists site_events_vid_idx on public.site_events (vid);
alter table public.site_events enable row level security;

-- Conservation limitée : 400 jours.
create or replace function public.purge_site_events() returns int language plpgsql as $$
declare k int; begin delete from public.site_events where at < now() - interval '400 days'; get diagnostics k = row_count; return k; end $$;

-- Étape atteinte par visite dans le parcours « bon cadeau » (0 = n'a pas vu la page)
create or replace function public.stats_summary(p_from timestamptz, p_to timestamptz) returns jsonb language sql stable as $$
  with e as (select * from public.site_events where at >= p_from and at < p_to and not srv),
  v as (select vid, coalesce(max(src) filter (where src is not null), 'direct') as src, coalesce(max(device), 'other') as device,
               bool_or(kind = 'pageview' and path like '/bon-cadeau%') as saw_voucher, bool_or(name = 'voucher_thankyou') as paid,
               bool_or(kind = 'pageview' and path like '/reservation%') as saw_booking, bool_or(name = 'booking_done') as booked
          from e group by vid)
  select jsonb_build_object(
    'visits', (select count(*) from v),
    'pageviews', (select count(*) from e where kind = 'pageview'),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('d', d, 'visits', vs, 'pv', pv) order by d)
                         from (select (at at time zone 'Europe/Paris')::date d, count(distinct vid) vs, count(*) filter (where kind = 'pageview') pv from e group by 1) x), '[]'::jsonb),
    'pages', coalesce((select jsonb_agg(jsonb_build_object('path', path, 'views', n, 'visits', vs) order by n desc)
                         from (select path, count(*) n, count(distinct vid) vs from e where kind = 'pageview' group by path order by n desc limit 15) x), '[]'::jsonb),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('src', src, 'visits', n, 'voucher_visits', sv, 'paid', p, 'booking_visits', sb, 'booked', b) order by n desc)
                         from (select src, count(*) n, count(*) filter (where saw_voucher) sv, count(*) filter (where paid) p, count(*) filter (where saw_booking) sb, count(*) filter (where booked) b from v group by src order by n desc limit 15) x), '[]'::jsonb),
    'devices', coalesce((select jsonb_agg(jsonb_build_object('device', device, 'visits', n, 'voucher_visits', sv, 'paid', p) order by n desc)
                         from (select device, count(*) n, count(*) filter (where saw_voucher) sv, count(*) filter (where paid) p from v group by device) x), '[]'::jsonb),
    'campaigns', coalesce((select jsonb_agg(jsonb_build_object('campaign', campaign, 'visits', n) order by n desc)
                         from (select campaign, count(distinct vid) n from e where campaign is not null group by campaign order by n desc limit 10) x), '[]'::jsonb),
    'ctas', coalesce((select jsonb_agg(jsonb_build_object('label', label, 'clicks', n, 'visits', vs) order by n desc)
                         from (select coalesce(props->>'label', 'autre') label, count(*) n, count(distinct vid) vs from e where name = 'cta_click' group by 1 order by n desc limit 15) x), '[]'::jsonb),
    'scroll', coalesce((select jsonb_agg(jsonb_build_object('path', path, 'depth', depth, 'visits', n) order by path, depth)
                         from (select path, props->>'depth' depth, count(distinct vid) n from e where name = 'scroll' group by 1, 2) x), '[]'::jsonb)
  ) $$;

create or replace function public.stats_funnels(p_from timestamptz, p_to timestamptz) returns jsonb language sql stable as $$
  with e as (select * from public.site_events where at >= p_from and at < p_to and not srv),
  vf as (select vid,
      bool_or(kind = 'pageview' and path like '/bon-cadeau%' and path not like '/bon-cadeau/merci%') as s1,
      bool_or(name = 'voucher_select' or (name = 'voucher_step' and (props->>'step')::int >= 1)) as s2,
      bool_or(name = 'voucher_step' and (props->>'step')::int >= 1) as s3,
      bool_or(name = 'voucher_step' and (props->>'step')::int >= 2) as s4,
      bool_or(name = 'voucher_checkout_click') as s5,
      bool_or(name = 'voucher_thankyou') as s6,
      bool_or(name = 'voucher_checkout_cancel') as cancelled,
      bool_or(name = 'cta_click' and props->>'label' = 'rules') as rules
    from e group by vid),
  vfl as (select *, case when s6 then 6 when s5 then 5 when s4 then 4 when s3 then 3 when s2 then 2 when s1 then 1 else 0 end as maxstep from vf where s1 or s2 or s5 or s6),
  bf as (select vid,
      bool_or(kind = 'pageview' and path like '/reservation%') as s1,
      bool_or(name = 'booking_type_select') as s2,
      bool_or(name = 'booking_slot_select') as s3,
      bool_or(name = 'booking_step' and (props->>'step')::int >= 3) as s4,
      bool_or(name = 'booking_done') as s5
    from e group by vid),
  bfl as (select *, case when s5 then 5 when s4 then 4 when s3 then 3 when s2 then 2 when s1 then 1 else 0 end as maxstep from bf where s1 or s2 or s5),
  srvv as (select * from public.site_events where at >= p_from and at < p_to and srv)
  select jsonb_build_object(
    'voucher', jsonb_build_object(
      'steps', jsonb_build_array((select count(*) filter (where s1) from vfl), (select count(*) filter (where s2) from vfl), (select count(*) filter (where s3) from vfl), (select count(*) filter (where s4) from vfl), (select count(*) filter (where s5) from vfl), (select count(*) filter (where s6) from vfl)),
      'stopped_at', coalesce((select jsonb_object_agg(maxstep::text, n) from (select maxstep, count(*) n from vfl group by maxstep) x), '{}'::jsonb),
      'cancelled', (select count(*) filter (where cancelled) from vfl),
      'rules_clicks', (select count(*) filter (where rules) from vfl),
      'by_product', coalesce((select jsonb_agg(jsonb_build_object('product', product, 'selected', sel, 'checkout', co, 'paid', paid, 'revenue_cents', rev) order by sel desc)
         from (select coalesce(a.product, b.product) product, coalesce(a.sel, 0) sel, coalesce(a.co, 0) co, coalesce(b.paid, 0) paid, coalesce(b.rev, 0) rev
                 from (select props->>'product' product, count(distinct vid) filter (where name = 'voucher_select') sel, count(distinct vid) filter (where name = 'voucher_checkout_click') co from e where name in ('voucher_select', 'voucher_checkout_click') group by 1) a
                 full join (select props->>'product' product, count(*) paid, coalesce(sum((props->>'amount_cents')::int), 0) rev from srvv where name = 'voucher_paid' group by 1) b on a.product = b.product) x), '[]'::jsonb),
      'paid_total', (select count(*) from srvv where name = 'voucher_paid'),
      'revenue_cents', (select coalesce(sum((props->>'amount_cents')::int), 0) from srvv where name = 'voucher_paid')),
    'booking', jsonb_build_object(
      'steps', jsonb_build_array((select count(*) filter (where s1) from bfl), (select count(*) filter (where s2) from bfl), (select count(*) filter (where s3) from bfl), (select count(*) filter (where s4) from bfl), (select count(*) filter (where s5) from bfl)),
      'stopped_at', coalesce((select jsonb_object_agg(maxstep::text, n) from (select maxstep, count(*) n from bfl group by maxstep) x), '{}'::jsonb),
      'by_type', coalesce((select jsonb_agg(jsonb_build_object('type', type, 'selected', sel, 'created', cr) order by sel desc)
         from (select coalesce(a.type, b.type) type, coalesce(a.sel, 0) sel, coalesce(b.cr, 0) cr
                 from (select props->>'type' type, count(distinct vid) sel from e where name = 'booking_type_select' group by 1) a
                 full join (select props->>'type' type, count(*) cr from srvv where name = 'booking_created' group by 1) b on a.type = b.type) x), '[]'::jsonb),
      'created_total', (select count(*) from srvv where name = 'booking_created'))
  ) $$;
