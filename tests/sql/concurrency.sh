#!/usr/bin/env bash
# Test de concurrence : N paiements confirmés en parallèle ⇒ numéros uniques et continus, aucun doublon. Usage : PGUSER=postgres tests/sql/concurrency.sh
set -euo pipefail
DB=cpt_conc; N=${1:-24}
psql -d postgres -q -c "drop database if exists $DB" -c "create database $DB"
export PGDATABASE=$DB
cd "$(dirname "$0")/../.."
P="psql -v ON_ERROR_STOP=1 -q"
$P -f tests/sql/00_stubs.sql; for f in supabase/migrations/[0-9][0-9][0-9]_*.sql; do $P -f "$f" >/dev/null; done; $P -f tests/sql/05_helpers.sql
$P -c "update public.contests set starts_at = now() - interval '1 hour' where code_prefix = 'NOEL26'" >/dev/null
for i in $(seq 1 "$N"); do
  case $((i % 3)) in 0) prod=single;; 1) prod=technique;; 2) prod=pack5;; esac
  code=$(printf 'KKKKK%05d' $i | tr '0123456789' 'ABCDEFGHJK')
  $P -At -c "select public.create_voucher('$prod', '$code', 'Acheteur $i', 'a$((i % 7))@test.fr', null, null, false)" > /tmp/conc_v_$i.id
  $P -c "update public.gift_vouchers set stripe_session_id = 'cs_conc_$i' where id = '$(cat /tmp/conc_v_$i.id)'; select public.mark_voucher_paid('cs_conc_$i', 'pi_conc_$i', (select amount_cents from public.gift_vouchers where stripe_session_id = 'cs_conc_$i'))" >/dev/null
done
# émission simultanée, chaque bon appelé 2 fois en parallèle (webhook rejoué en même temps)
for i in $(seq 1 "$N"); do echo "$(cat /tmp/conc_v_$i.id)"; echo "$(cat /tmp/conc_v_$i.id)"; done | xargs -P 16 -I{} psql -q -At -c "select public.issue_contest_tickets('{}')" >/dev/null
$P -At <<'SQL'
select 'tickets=' || count(*) || ' distincts=' || count(distinct number) || ' min=' || min(number) || ' max=' || max(number) || ' next=' || (select next_number from public.contests where code_prefix = 'NOEL26') from public.contest_tickets;
select 'bons_avec_mauvais_nombre=' || count(*) from (select v.id from public.gift_vouchers v left join public.contest_tickets t on t.voucher_id = v.id where v.status = 'paid' group by v.id, v.product_code having count(t.id) <> case v.product_code when 'single' then 1 when 'technique' then 3 else 5 end) x;
SQL
