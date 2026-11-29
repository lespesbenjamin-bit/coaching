-- JEUX CONCOURS : campagnes, règles d'attribution, tickets, tirages, gagnants, journal d'audit. Additive et rejouable.
-- Les participants sont déduits des tickets (identité = adresse e-mail normalisée de l'acheteur), jamais fusionnés sur le seul nom.

create table if not exists public.contests (
  id uuid primary key default gen_random_uuid(),
  code_prefix text not null unique check (code_prefix ~ '^[A-Z0-9]{2,10}$'),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  description text check (description is null or char_length(description) <= 600),
  image_path text check (image_path is null or image_path ~ '^/img/[A-Za-z0-9._/-]+$'),
  prize_label text not null check (char_length(btrim(prize_label)) between 1 and 160),
  prize_value_cents int check (prize_value_cents is null or prize_value_cents >= 0),
  winners_count int not null default 1 check (winners_count between 1 and 10),
  substitutes_count int not null default 2 check (substitutes_count between 0 and 20),
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'active', 'closed', 'drawn', 'archived')),
  starts_at timestamptz not null,
  closes_at timestamptz not null,
  draw_at timestamptz,
  conditions text check (conditions is null or char_length(conditions) <= 1000),
  rules_url text not null default '/reglement-jeu-concours' check (rules_url ~ '^(/[^ ]*|https://[^ ]+)$'),
  cancel_on_partial_refund boolean not null default true,
  email_title text not null default 'Et si Noël vous réservait une surprise ?' check (char_length(email_title) <= 120),
  email_text text not null default 'Grâce à votre achat, vous participez automatiquement à notre grand jeu concours pour tenter de remporter 10 heures de coaching padel.' check (char_length(email_text) <= 400),
  next_number int not null default 1 check (next_number >= 1),
  closed_at timestamptz,
  frozen_count int,
  frozen_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (closes_at > starts_at),
  check (draw_at is null or draw_at >= closes_at)
);

create table if not exists public.contest_rules (
  contest_id uuid not null references public.contests(id) on delete cascade,
  product_code text not null references public.voucher_products(code),
  tickets int not null check (tickets between 1 and 100),
  primary key (contest_id, product_code)
);

create table if not exists public.contest_tickets (
  id uuid primary key default gen_random_uuid(),
  contest_id uuid not null references public.contests(id) on delete restrict,
  number int not null check (number >= 1),
  code text not null,
  source text not null default 'purchase' check (source in ('purchase', 'free', 'manual')),
  voucher_id uuid references public.gift_vouchers(id) on delete restrict,
  seq int check (seq is null or seq >= 1),
  buyer_email_norm text not null check (buyer_email_norm = lower(btrim(buyer_email_norm)) and buyer_email_norm <> ''),
  buyer_name text not null,
  buyer_phone text,
  status text not null default 'valid' check (status in ('valid', 'cancelled')),
  cancel_reason text,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  unique (contest_id, number),
  unique (contest_id, code),
  unique (voucher_id, seq),
  check ((source = 'purchase') = (voucher_id is not null)),
  check (status = 'valid' or cancelled_at is not null)
);
create index if not exists contest_tickets_email_idx on public.contest_tickets (contest_id, buyer_email_norm);
create index if not exists contest_tickets_voucher_idx on public.contest_tickets (voucher_id);

create table if not exists public.contest_draws (
  id uuid primary key default gen_random_uuid(),
  contest_id uuid not null references public.contests(id) on delete restrict,
  kind text not null check (kind in ('simulation', 'official')),
  eligible_count int not null check (eligible_count >= 0),
  eligible_hash text not null,
  created_by text not null,
  created_at timestamptz not null default now(),
  validated_at timestamptz,
  voided_at timestamptz,
  void_reason text,
  check (void_reason is null or voided_at is not null),
  check (kind = 'official' or validated_at is null)
);
-- un seul tirage officiel non annulé par concours
create unique index if not exists contest_draws_one_official on public.contest_draws (contest_id) where kind = 'official' and voided_at is null;

create table if not exists public.contest_winners (
  id uuid primary key default gen_random_uuid(),
  draw_id uuid not null references public.contest_draws(id) on delete restrict,
  rank int not null check (rank >= 1),
  role text not null check (role in ('winner', 'substitute')),
  ticket_id uuid not null references public.contest_tickets(id) on delete restrict,
  notified_at timestamptz,
  unique (draw_id, rank),
  unique (draw_id, ticket_id)
);

create table if not exists public.contest_audit (
  id bigserial primary key,
  contest_id uuid references public.contests(id) on delete restrict,
  at timestamptz not null default now(),
  actor text not null,
  action text not null,
  detail jsonb not null default '{}'::jsonb
);
create index if not exists contest_audit_idx on public.contest_audit (contest_id, at desc);

alter table public.contests enable row level security;
alter table public.contest_rules enable row level security;
alter table public.contest_tickets enable row level security;
alter table public.contest_draws enable row level security;
alter table public.contest_winners enable row level security;
alter table public.contest_audit enable row level security;

-- ---------- Journal d'audit : ajout seul ----------
create or replace function public.contest_log(p_contest uuid, p_actor text, p_action text, p_detail jsonb default '{}'::jsonb) returns void language sql as $$
  insert into public.contest_audit (contest_id, actor, action, detail) values (p_contest, coalesce(nullif(btrim(p_actor), ''), 'système'), p_action, coalesce(p_detail, '{}'::jsonb)) $$;
create or replace function public.contest_audit_guard() returns trigger language plpgsql as $$
begin raise exception 'Le journal du jeu concours est en ajout seul' using errcode = 'P0120'; end $$;
drop trigger if exists contest_audit_ro on public.contest_audit;
create trigger contest_audit_ro before update or delete on public.contest_audit for each row execute function public.contest_audit_guard();

-- ---------- Tickets : seul le statut peut évoluer (annulation), jamais l'identité ni le numéro ----------
create or replace function public.contest_tickets_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'Un ticket ne peut pas être supprimé' using errcode = 'P0121'; end if;
  if (new.id, new.contest_id, new.number, new.code, new.source, new.voucher_id, new.seq, new.buyer_email_norm, new.buyer_name, new.buyer_phone, new.created_at)
     is distinct from (old.id, old.contest_id, old.number, old.code, old.source, old.voucher_id, old.seq, old.buyer_email_norm, old.buyer_name, old.buyer_phone, old.created_at) then
    raise exception 'Un ticket ne peut pas être modifié' using errcode = 'P0122'; end if;
  if new.status is distinct from old.status then
    if old.status = 'cancelled' then raise exception 'Un ticket annulé ne peut pas être réactivé' using errcode = 'P0123'; end if;
    if exists (select 1 from public.contests where id = new.contest_id and status = 'drawn') then raise exception 'Le tirage est enregistré : les tickets sont figés' using errcode = 'P0124'; end if;
  end if;
  return new;
end $$;
drop trigger if exists contest_tickets_ro on public.contest_tickets;
create trigger contest_tickets_ro before update or delete on public.contest_tickets for each row execute function public.contest_tickets_guard();

-- ---------- Tirages et gagnants : le résultat ne peut pas être modifié en silence ----------
create or replace function public.contest_draws_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'Un tirage ne peut pas être supprimé' using errcode = 'P0125'; end if;
  if (new.id, new.contest_id, new.kind, new.eligible_count, new.eligible_hash, new.created_by, new.created_at) is distinct from (old.id, old.contest_id, old.kind, old.eligible_count, old.eligible_hash, old.created_by, old.created_at) then
    raise exception 'Un tirage ne peut pas être modifié' using errcode = 'P0125'; end if;
  if old.validated_at is not null and new.validated_at is distinct from old.validated_at then raise exception 'La validation ne peut pas être retirée' using errcode = 'P0125'; end if;
  if old.voided_at is not null and new.voided_at is distinct from old.voided_at then raise exception 'Un tirage annulé le reste' using errcode = 'P0125'; end if;
  return new;
end $$;
drop trigger if exists contest_draws_ro on public.contest_draws;
create trigger contest_draws_ro before update or delete on public.contest_draws for each row execute function public.contest_draws_guard();
create or replace function public.contest_winners_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'Un gagnant ne peut pas être supprimé' using errcode = 'P0126'; end if;
  if (new.id, new.draw_id, new.rank, new.role, new.ticket_id) is distinct from (old.id, old.draw_id, old.rank, old.role, old.ticket_id) then
    raise exception 'Un gagnant ne peut pas être modifié' using errcode = 'P0126'; end if;
  return new;
end $$;
drop trigger if exists contest_winners_ro on public.contest_winners;
create trigger contest_winners_ro before update or delete on public.contest_winners for each row execute function public.contest_winners_guard();

-- ---------- Émission des tickets : idempotente, transactionnelle, sérialisée par verrou sur le concours ----------
create or replace function public.contest_norm_email(p text) returns text language sql immutable as $$ select lower(btrim(p)) $$;

create or replace function public.issue_contest_tickets(p_voucher uuid) returns jsonb language plpgsql as $$
declare v public.gift_vouchers%rowtype; c public.contests%rowtype; n int; existing int; first_no int; i int;
begin
  select * into v from public.gift_vouchers where id = p_voucher;
  if not found then raise exception 'Bon introuvable' using errcode = 'P0050'; end if;
  select count(*) into existing from public.contest_tickets where voucher_id = p_voucher;
  if existing > 0 then return jsonb_build_object('issued', false, 'already', true, 'count', existing); end if;
  if v.status not in ('paid', 'redeemed') or v.paid_at is null then return jsonb_build_object('issued', false, 'reason', 'not_paid'); end if;
  select ct.* into c from public.contests ct join public.contest_rules r on r.contest_id = ct.id and r.product_code = v.product_code
   where ct.status in ('scheduled', 'active') and v.paid_at >= ct.starts_at and v.paid_at < ct.closes_at
   order by ct.starts_at desc limit 1 for update of ct;
  if not found then return jsonb_build_object('issued', false, 'reason', 'no_contest'); end if;
  select count(*) into existing from public.contest_tickets where voucher_id = p_voucher;      -- revérification après verrou (appels simultanés)
  if existing > 0 then return jsonb_build_object('issued', false, 'already', true, 'count', existing); end if;
  select tickets into n from public.contest_rules where contest_id = c.id and product_code = v.product_code;
  first_no := c.next_number;
  update public.contests set next_number = next_number + n, updated_at = now() where id = c.id;
  for i in 1..n loop
    insert into public.contest_tickets (contest_id, number, code, source, voucher_id, seq, buyer_email_norm, buyer_name)
    values (c.id, first_no + i - 1, c.code_prefix || '-' || lpad((first_no + i - 1)::text, 4, '0'), 'purchase', v.id, i, public.contest_norm_email(v.buyer_email), v.buyer_name);
  end loop;
  perform public.contest_log(c.id, 'système', 'tickets_issued', jsonb_build_object('voucher', v.id, 'count', n, 'first', c.code_prefix || '-' || lpad(first_no::text, 4, '0')));
  return jsonb_build_object('issued', true, 'count', n, 'contest', c.id);
end $$;

-- Participation gratuite saisie par le coach (règlement, article 4.2) : 1 chance par adresse e-mail
create or replace function public.contest_add_free_ticket(p_contest uuid, p_name text, p_email text, p_phone text, p_actor text) returns jsonb language plpgsql as $$
declare c public.contests%rowtype; e text := public.contest_norm_email(p_email); no int;
begin
  select * into c from public.contests where id = p_contest for update;
  if not found then raise exception 'Concours introuvable' using errcode = 'P0050'; end if;
  if c.status not in ('scheduled', 'active') then raise exception 'Les participations sont closes' using errcode = 'P0127'; end if;
  if e !~ '^[^@ ]+@[^@ ]+\.[^@ ]+$' or btrim(coalesce(p_name, '')) = '' then raise exception 'Nom et e-mail valides obligatoires' using errcode = 'P0128'; end if;
  if exists (select 1 from public.contest_tickets where contest_id = c.id and source = 'free' and buyer_email_norm = e and status = 'valid') then
    raise exception 'Cette adresse a déjà une participation gratuite' using errcode = 'P0129'; end if;
  no := c.next_number;
  update public.contests set next_number = next_number + 1, updated_at = now() where id = c.id;
  insert into public.contest_tickets (contest_id, number, code, source, buyer_email_norm, buyer_name, buyer_phone)
  values (c.id, no, c.code_prefix || '-' || lpad(no::text, 4, '0'), 'free', e, btrim(p_name), nullif(btrim(coalesce(p_phone, '')), ''));
  perform public.contest_log(c.id, p_actor, 'free_ticket_added', jsonb_build_object('number', no));
  return jsonb_build_object('code', c.code_prefix || '-' || lpad(no::text, 4, '0'));
end $$;

-- Annulation des tickets d'un bon (remboursement, annulation). Après le tirage enregistré, rien n'est modifié : on journalise pour décision du coach.
create or replace function public.contest_cancel_tickets(p_voucher uuid, p_reason text, p_partial boolean, p_actor text) returns int language plpgsql as $$
declare c public.contests%rowtype; k int := 0;
begin
  select ct.* into c from public.contests ct where ct.id = (select contest_id from public.contest_tickets where voucher_id = p_voucher limit 1) for update;
  if not found then return 0; end if;
  if p_partial and not c.cancel_on_partial_refund then
    perform public.contest_log(c.id, p_actor, 'partial_refund_tickets_kept', jsonb_build_object('voucher', p_voucher)); return 0; end if;
  if c.status = 'drawn' then
    perform public.contest_log(c.id, p_actor, 'refund_after_draw_not_applied', jsonb_build_object('voucher', p_voucher, 'reason', p_reason)); return 0; end if;
  update public.contest_tickets set status = 'cancelled', cancel_reason = p_reason, cancelled_at = now() where voucher_id = p_voucher and status = 'valid';
  get diagnostics k = row_count;
  if k > 0 then perform public.contest_log(c.id, p_actor, 'tickets_cancelled', jsonb_build_object('voucher', p_voucher, 'count', k, 'reason', p_reason)); end if;
  return k;
end $$;

-- Les fonctions existantes de bons cadeaux annulent désormais aussi les tickets (même transaction)
create or replace function public.cancel_voucher(p_id uuid, p_reason text) returns void language plpgsql as $$
declare v public.gift_vouchers%rowtype;
begin
  select * into v from public.gift_vouchers where id = p_id for update;
  if not found then raise exception 'Bon introuvable' using errcode = 'P0050'; end if;
  if v.status = 'redeemed' then raise exception 'Ce bon a déjà été utilisé' using errcode = 'P0092'; end if;
  update public.gift_vouchers set status = 'cancelled', cancel_reason = nullif(btrim(p_reason), '') where id = p_id;
  perform public.contest_cancel_tickets(p_id, 'bon annulé', false, 'administration');
end $$;

drop function if exists public.mark_voucher_refunded(text);
create or replace function public.mark_voucher_refunded(p_payment_intent text, p_full boolean default true) returns jsonb language plpgsql as $$
declare v public.gift_vouchers%rowtype;
begin
  select * into v from public.gift_vouchers where stripe_payment_intent = p_payment_intent for update;
  if not found then return jsonb_build_object('found', false); end if;
  update public.gift_vouchers set refunded_at = coalesce(refunded_at, now()), status = case when status = 'paid' then 'refunded' else status end where id = v.id;
  perform public.contest_cancel_tickets(v.id, case when p_full then 'remboursement total' else 'remboursement partiel' end, not p_full, 'stripe');
  return jsonb_build_object('found', true, 'id', v.id, 'was_redeemed', v.status = 'redeemed');
end $$;

-- ---------- Clôture, tirage, validation ----------
create or replace function public.contest_eligible_hash(p_contest uuid) returns text language sql stable as $$
  select encode(sha256(convert_to(coalesce(string_agg(code, ',' order by number), ''), 'UTF8')), 'hex') from public.contest_tickets where contest_id = p_contest and status = 'valid' $$;

create or replace function public.contest_close(p_contest uuid, p_actor text) returns jsonb language plpgsql as $$
declare c public.contests%rowtype; k int;
begin
  select * into c from public.contests where id = p_contest for update;
  if not found then raise exception 'Concours introuvable' using errcode = 'P0050'; end if;
  if c.status not in ('scheduled', 'active') then raise exception 'Ce concours n''est pas ouvert' using errcode = 'P0127'; end if;
  select count(*) into k from public.contest_tickets where contest_id = p_contest and status = 'valid';
  update public.contests set status = 'closed', closed_at = now(), frozen_count = k, frozen_hash = public.contest_eligible_hash(p_contest), updated_at = now() where id = p_contest;
  perform public.contest_log(p_contest, p_actor, 'closed', jsonb_build_object('valid_tickets', k, 'hash', public.contest_eligible_hash(p_contest)));
  return jsonb_build_object('valid_tickets', k);
end $$;

-- p_ticket_ids : tickets tirés côté serveur (générateur cryptographique), gagnants d'abord puis suppléants, dans l'ordre du tirage
create or replace function public.contest_record_draw(p_contest uuid, p_kind text, p_actor text, p_ticket_ids uuid[]) returns uuid language plpgsql as $$
declare c public.contests%rowtype; d uuid; i int; emails text[] := '{}'; e text; t public.contest_tickets%rowtype; k int;
begin
  select * into c from public.contests where id = p_contest for update;
  if not found then raise exception 'Concours introuvable' using errcode = 'P0050'; end if;
  if p_kind not in ('simulation', 'official') then raise exception 'Type de tirage invalide' using errcode = 'P0130'; end if;
  if p_kind = 'official' then
    if c.status <> 'closed' then raise exception 'Clôturez les participations avant le tirage officiel' using errcode = 'P0127'; end if;
    if exists (select 1 from public.contest_draws where contest_id = c.id and kind = 'official' and voided_at is null) then raise exception 'Un tirage officiel existe déjà' using errcode = 'P0131'; end if;
  end if;
  if coalesce(array_length(p_ticket_ids, 1), 0) < 1 or array_length(p_ticket_ids, 1) > c.winners_count + c.substitutes_count then raise exception 'Nombre de tickets tirés invalide' using errcode = 'P0130'; end if;
  select count(*) into k from public.contest_tickets where contest_id = c.id and status = 'valid';
  insert into public.contest_draws (contest_id, kind, eligible_count, eligible_hash, created_by) values (c.id, p_kind, k, public.contest_eligible_hash(c.id), coalesce(nullif(btrim(p_actor), ''), 'système')) returning id into d;
  for i in 1..array_length(p_ticket_ids, 1) loop
    select * into t from public.contest_tickets where id = p_ticket_ids[i] and contest_id = c.id and status = 'valid';
    if not found then raise exception 'Ticket tiré invalide' using errcode = 'P0130'; end if;
    e := t.buyer_email_norm;
    if e = any(emails) then raise exception 'Une même personne ne peut pas être tirée deux fois' using errcode = 'P0130'; end if;
    emails := emails || e;
    insert into public.contest_winners (draw_id, rank, role, ticket_id) values (d, i, case when i <= c.winners_count then 'winner' else 'substitute' end, t.id);
  end loop;
  perform public.contest_log(c.id, p_actor, case when p_kind = 'official' then 'official_draw_recorded' else 'simulation_run' end, jsonb_build_object('draw', d, 'eligible', k));
  return d;
end $$;

create or replace function public.contest_validate_draw(p_draw uuid, p_actor text) returns void language plpgsql as $$
declare d public.contest_draws%rowtype;
begin
  select * into d from public.contest_draws where id = p_draw for update;
  if not found or d.kind <> 'official' or d.voided_at is not null then raise exception 'Tirage officiel introuvable' using errcode = 'P0050'; end if;
  if d.validated_at is not null then raise exception 'Tirage déjà validé' using errcode = 'P0131'; end if;
  update public.contest_draws set validated_at = now() where id = p_draw;
  update public.contests set status = 'drawn', updated_at = now() where id = d.contest_id;
  perform public.contest_log(d.contest_id, p_actor, 'draw_validated', jsonb_build_object('draw', p_draw));
end $$;

create or replace function public.contest_void_draw(p_draw uuid, p_reason text, p_actor text) returns void language plpgsql as $$
declare d public.contest_draws%rowtype;
begin
  if char_length(btrim(coalesce(p_reason, ''))) < 10 then raise exception 'Un motif détaillé (10 caractères minimum) est obligatoire' using errcode = 'P0132'; end if;
  select * into d from public.contest_draws where id = p_draw for update;
  if not found or d.kind <> 'official' or d.voided_at is not null then raise exception 'Tirage officiel introuvable' using errcode = 'P0050'; end if;
  update public.contest_draws set voided_at = now(), void_reason = btrim(p_reason) where id = p_draw;
  update public.contests set status = 'closed', updated_at = now() where id = d.contest_id and status = 'drawn';
  perform public.contest_log(d.contest_id, p_actor, 'draw_voided', jsonb_build_object('draw', p_draw, 'reason', btrim(p_reason)));
end $$;

-- ---------- Premier jeu : Grand jeu concours de Noël 2026 (29 novembre 17 h → 24 décembre 23 h 59, heure de Paris) ----------
insert into public.contests (code_prefix, name, description, prize_label, prize_value_cents, winners_count, substitutes_count, status, starts_at, closes_at, draw_at)
values ('NOEL26', 'Grand jeu concours de Noël 2026', '10 heures de coaching individuel à gagner par tirage au sort parmi les acheteurs de bons cadeaux.',
        '10 heures de coaching individuel', 45000, 1, 2, 'active',
        timestamptz '2026-11-29 17:00:00+01', timestamptz '2026-12-24 23:59:59+01', timestamptz '2026-12-26 12:00:00+01')
on conflict (code_prefix) do nothing;
insert into public.contest_rules (contest_id, product_code, tickets)
select c.id, r.code, r.n from public.contests c, (values ('single', 1), ('technique', 3), ('pack5', 5)) as r(code, n)
where c.code_prefix = 'NOEL26' on conflict do nothing;
