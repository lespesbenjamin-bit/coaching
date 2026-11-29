\echo '== 140 jeux concours =='
create or replace function public.t_paid(p_prod text, p_code text, p_email text, p_tag text) returns uuid language plpgsql as $$
declare v uuid;
begin
  v := public.create_voucher(p_prod, p_code, 'Acheteur ' || p_tag, p_email, null, null, false);
  update public.gift_vouchers set stripe_session_id = 'cs_c_' || p_tag where id = v;
  perform public.mark_voucher_paid('cs_c_' || p_tag, 'pi_c_' || p_tag, (select amount_cents from public.gift_vouchers where id = v));
  return v;
end $$;

do $t$
declare c uuid; r jsonb; ok boolean; va uuid; vb uuid; vc uuid; vd uuid; ve uuid; vf uuid; k int; tk uuid[]; d uuid; d2 uuid; cn text;
begin
  -- jeu de Noël fourni par la migration
  perform public.t_assert((select count(*) from public.contests where code_prefix = 'NOEL26') = 1, 'concours NOEL26 créé');
  perform public.t_assert((select count(*) from public.contest_rules r join public.contests c on c.id = r.contest_id where c.code_prefix = 'NOEL26') = 3, 'trois formules éligibles');
  perform public.t_assert((select string_agg(product_code || ':' || tickets, ',' order by tickets) from public.contest_rules r join public.contests c on c.id = r.contest_id where c.code_prefix = 'NOEL26') = 'single:1,technique:3,pack5:5', '1, 3 et 5 tickets');
  perform public.t_assert((select starts_at = timestamptz '2026-11-29 17:00 Europe/Paris' and closes_at = timestamptz '2026-12-24 23:59:59 Europe/Paris' from public.contests where code_prefix = 'NOEL26'), 'dates : 29 nov. 17 h → 24 déc. 23 h 59 (Paris)');
  update public.contests set status = 'archived' where code_prefix = 'NOEL26';       -- isole le test du vrai jeu
  insert into public.contests (code_prefix, name, prize_label, prize_value_cents, status, starts_at, closes_at, draw_at, winners_count, substitutes_count)
    values ('TST', 'Test', '10 h', 45000, 'active', now() - interval '1 day', now() + interval '1 day', now() + interval '2 days', 1, 2) returning id into c;
  insert into public.contest_rules values (c, 'single', 1), (c, 'technique', 3), (c, 'pack5', 5);

  -- attribution 1 / 3 / 5 + cumul d'un même acheteur (3 puis 5 = 8 tickets distincts)
  va := public.t_paid('single',    'MNPQR23456', 'Marie@Test.fr', 'a');
  vb := public.t_paid('technique', 'MNPQR23457', 'marie@test.fr ', 'b');
  vc := public.t_paid('pack5',     'MNPQR23458', 'MARIE@test.fr', 'c');
  r := public.issue_contest_tickets(va); r := public.issue_contest_tickets(vb); r := public.issue_contest_tickets(vc);
  perform public.t_assert((select count(*) from public.contest_tickets where voucher_id = va) = 1, 'bon 1 cours : 1 ticket');
  perform public.t_assert((select count(*) from public.contest_tickets where voucher_id = vb) = 3, 'bon 3 cours : 3 tickets');
  perform public.t_assert((select count(*) from public.contest_tickets where voucher_id = vc) = 5, 'bon 5 cours : 5 tickets');
  perform public.t_assert((select string_agg(code, ' ' order by number) from public.contest_tickets where voucher_id = vb) = 'TST-0002 TST-0003 TST-0004', 'numérotation lisible et continue');
  perform public.t_assert((select count(distinct code) from public.contest_tickets where contest_id = c) = 9, 'tous les numéros sont uniques');
  perform public.t_assert((select count(*) from public.contest_tickets where contest_id = c and buyer_email_norm = 'marie@test.fr') = 9, 'e-mail normalisé : un seul participant, achats cumulés');
  perform public.t_assert((select count(*) from public.contest_tickets t where t.voucher_id in (vb, vc) ) = 8, 'achat de 3 puis 5 cours : 8 tickets distincts');
  -- rejeu : aucun ticket supplémentaire
  r := public.issue_contest_tickets(vb); r := public.issue_contest_tickets(vb);
  perform public.t_assert((r->>'already')::boolean and (select count(*) from public.contest_tickets where voucher_id = vb) = 3, 'webhook rejoué : aucun ticket en plus');
  perform public.t_assert((select next_number from public.contests where id = c) = 10, 'compteur inchangé après rejeu');
  -- rejeu du paiement lui-même
  r := public.mark_voucher_paid('cs_c_b', 'pi_c_b', 13500); r := public.issue_contest_tickets(vb);
  perform public.t_assert((select count(*) from public.contest_tickets where voucher_id = vb) = 3, 'paiement rejoué : toujours 3 tickets');
  -- non payé / hors période
  vd := public.create_voucher('single', 'MNPQR23459', 'Pending', 'p@test.fr', null, null, false);
  r := public.issue_contest_tickets(vd);
  perform public.t_assert(r->>'reason' = 'not_paid' and (select count(*) from public.contest_tickets where voucher_id = vd) = 0, 'paiement non confirmé : aucun ticket');
  ve := public.t_paid('single', 'MNPQR23467', 'avant@test.fr', 'e'); r := public.issue_contest_tickets(ve);
  -- achat antérieur à l'ouverture : on crée un bon dont paid_at précède le début du concours
  vf := public.create_voucher('single', 'MNPQR23468', 'Avant', 'avant2@test.fr', null, null, false);
  update public.gift_vouchers set status = 'paid', paid_at = now() - interval '3 days' where id = vf;
  r := public.issue_contest_tickets(vf);
  perform public.t_assert(r->>'reason' = 'no_contest', 'achat avant le concours : aucun ticket');
  update public.gift_vouchers set paid_at = now() + interval '3 days' where id = vf;
  r := public.issue_contest_tickets(vf);
  perform public.t_assert(r->>'reason' = 'no_contest', 'achat après la clôture : aucun ticket');
  perform public.t_assert((select count(*) from public.contest_tickets where voucher_id = ve) = 1, 'achat dans la période : ticket');

  -- remboursements
  perform public.mark_voucher_refunded('pi_c_a', true);
  perform public.t_assert((select count(*) from public.contest_tickets where voucher_id = va and status = 'cancelled' and cancel_reason = 'remboursement total') = 1, 'remboursement total : ticket annulé avec motif');
  perform public.mark_voucher_refunded('pi_c_a', true);
  perform public.t_assert((select count(*) from public.contest_audit where contest_id = c and action = 'tickets_cancelled') = 1, 'remboursement rejoué : une seule annulation journalisée');
  update public.contests set cancel_on_partial_refund = false where id = c;
  perform public.mark_voucher_refunded('pi_c_c', false);
  perform public.t_assert((select count(*) from public.contest_tickets where voucher_id = vc and status = 'valid') = 5, 'remboursement partiel : tickets conservés si le règlement le prévoit');
  update public.contests set cancel_on_partial_refund = true where id = c;
  perform public.mark_voucher_refunded('pi_c_c', false);
  perform public.t_assert((select count(*) from public.contest_tickets where voucher_id = vc and status = 'cancelled') = 5, 'remboursement partiel : tickets annulés si le règlement le prévoit');
  perform public.cancel_voucher(ve, 'erreur de saisie');
  perform public.t_assert((select status from public.contest_tickets where voucher_id = ve) = 'cancelled', 'annulation d''un bon : ticket annulé');
  perform public.t_assert((select count(*) from public.contest_audit where contest_id = c and action like 'tickets_%') >= 4, 'modifications tracées dans le journal');

  -- intégrité : aucune modification silencieuse
  begin update public.contest_tickets set number = 99 where voucher_id = vb; ok := false; exception when sqlstate 'P0122' then ok := true; end;
  perform public.t_assert(ok, 'numéro de ticket non modifiable');
  begin update public.contest_tickets set buyer_email_norm = 'x@y.fr' where voucher_id = vb; ok := false; exception when sqlstate 'P0122' then ok := true; end;
  perform public.t_assert(ok, 'propriétaire du ticket non modifiable');
  begin delete from public.contest_tickets where voucher_id = vb; ok := false; exception when sqlstate 'P0121' then ok := true; end;
  perform public.t_assert(ok, 'ticket non supprimable');
  begin update public.contest_tickets set status = 'valid' where voucher_id = va; ok := false; exception when sqlstate 'P0123' then ok := true; end;
  perform public.t_assert(ok, 'ticket annulé non réactivable');
  begin update public.contest_audit set action = 'x' where contest_id = c; ok := false; exception when sqlstate 'P0120' then ok := true; end;
  perform public.t_assert(ok, 'journal en ajout seul (modification)');
  begin delete from public.contest_audit where contest_id = c; ok := false; exception when sqlstate 'P0120' then ok := true; end;
  perform public.t_assert(ok, 'journal en ajout seul (suppression)');
  begin insert into public.contest_tickets (contest_id, number, code, voucher_id, seq, buyer_email_norm, buyer_name) values (c, 2, 'TST-X', vb, 9, 'z@z.fr', 'Z'); ok := false; exception when unique_violation then ok := true; end;
  perform public.t_assert(ok, 'unicité (concours, numéro) garantie par la base');
  begin insert into public.contest_tickets (contest_id, number, code, voucher_id, seq, buyer_email_norm, buyer_name) values (c, 500, 'TST-0500', vb, 1, 'z@z.fr', 'Z'); ok := false; exception when unique_violation then ok := true; end;
  perform public.t_assert(ok, 'unicité (bon, rang) : doublon impossible même sans la fonction');
  begin insert into public.contest_tickets (contest_id, number, code, buyer_email_norm, buyer_name) values (c, 501, 'TST-0501', 'z@z.fr', 'Z'); ok := false; exception when check_violation then ok := true; end;
  perform public.t_assert(ok, 'un ticket d''achat doit référencer un bon');

  -- participation gratuite (règlement 4.2)
  r := public.contest_add_free_ticket(c, 'Paul Gratuit', 'Paul@Test.fr', null, 'coach');
  perform public.t_assert(r->>'code' = 'TST-0011', 'participation gratuite : ticket suivant');
  begin perform public.contest_add_free_ticket(c, 'Paul Bis', ' paul@test.fr', null, 'coach'); ok := false; exception when sqlstate 'P0129' then ok := true; end;
  perform public.t_assert(ok, 'une seule participation gratuite par e-mail');
  begin perform public.contest_add_free_ticket(c, 'X', 'pas-un-email', null, 'coach'); ok := false; exception when sqlstate 'P0128' then ok := true; end;
  perform public.t_assert(ok, 'e-mail invalide refusé');

  -- clôture
  perform public.t_assert((select count(*) from public.contest_tickets where contest_id = c and status = 'valid') = 4, 'tickets valides avant clôture : 3 (bon 3 cours) + 1 gratuit');
  begin perform public.contest_record_draw(c, 'official', 'coach', array[(select id from public.contest_tickets where code = 'TST-0002')]); ok := false; exception when sqlstate 'P0127' then ok := true; end;
  perform public.t_assert(ok, 'tirage officiel impossible avant la clôture');
  d := public.contest_record_draw(c, 'simulation', 'coach', array[(select id from public.contest_tickets where code = 'TST-0002')]);
  d2 := public.contest_record_draw(c, 'simulation', 'coach', array[(select id from public.contest_tickets where code = 'TST-0003')]);
  perform public.t_assert((select count(*) from public.contest_draws where contest_id = c and kind = 'simulation') = 2, 'simulations illimitées avant clôture');
  r := public.contest_close(c, 'coach');
  perform public.t_assert((select status = 'closed' and frozen_count = (r->>'valid_tickets')::int and frozen_hash is not null from public.contests where id = c), 'clôture : liste figée (nombre et empreinte)');
  vf := public.t_paid('single', 'MNPQR23469', 'tard@test.fr', 'f'); r := public.issue_contest_tickets(vf);
  perform public.t_assert((select count(*) from public.contest_tickets where voucher_id = vf) = 0, 'achat après la clôture : aucun ticket');
  begin perform public.contest_add_free_ticket(c, 'Tard', 'tard@test.fr', null, 'coach'); ok := false; exception when sqlstate 'P0127' then ok := true; end;
  perform public.t_assert(ok, 'participation gratuite refusée après clôture');

  -- tirage officiel
  select array_agg(id order by number) into tk from (select id, number from public.contest_tickets where contest_id = c and status = 'valid' order by number limit 3) s;
  begin perform public.contest_record_draw(c, 'official', 'coach', array[tk[1], tk[2]]); ok := false; exception when sqlstate 'P0130' then ok := true; end;
  perform public.t_assert(ok, 'une même personne ne peut pas être tirée deux fois');
  d := public.contest_record_draw(c, 'official', 'coach', array[tk[1], (select id from public.contest_tickets where code = 'TST-0011')]);
  perform public.t_assert((select count(*) from public.contest_winners where draw_id = d and role = 'winner') = 1 and (select count(*) from public.contest_winners where draw_id = d and role = 'substitute') = 1, '1 gagnant + suppléant enregistrés');
  begin perform public.contest_record_draw(c, 'official', 'coach', array[tk[1]]); ok := false; exception when sqlstate 'P0131' then ok := true; end;
  perform public.t_assert(ok, 'second tirage officiel refusé');
  perform public.contest_validate_draw(d, 'coach');
  perform public.t_assert((select status = 'drawn' from public.contests where id = c), 'validation : statut « tiré au sort »');
  begin update public.contest_draws set eligible_count = 1 where id = d; ok := false; exception when sqlstate 'P0125' then ok := true; end;
  perform public.t_assert(ok, 'résultat du tirage non modifiable');
  begin update public.contest_winners set ticket_id = tk[2] where draw_id = d; ok := false; exception when sqlstate 'P0126' then ok := true; end;
  perform public.t_assert(ok, 'gagnant non modifiable');
  begin delete from public.contest_winners where draw_id = d; ok := false; exception when sqlstate 'P0126' then ok := true; end;
  perform public.t_assert(ok, 'gagnant non supprimable');
  begin update public.contest_tickets set status = 'cancelled', cancelled_at = now() where id = tk[1]; ok := false; exception when sqlstate 'P0124' then ok := true; end;
  perform public.t_assert(ok, 'tickets figés après validation du tirage');
  perform public.mark_voucher_refunded('pi_c_b', true);
  perform public.t_assert((select count(*) from public.contest_tickets where voucher_id = vb and status = 'valid') = 3, 'remboursement après tirage : rien n''est modifié en silence');
  perform public.t_assert((select count(*) from public.contest_audit where contest_id = c and action = 'refund_after_draw_not_applied') = 1, '… mais tracé pour décision du coach');
  begin perform public.contest_void_draw(d, 'court', 'coach'); ok := false; exception when sqlstate 'P0132' then ok := true; end;
  perform public.t_assert(ok, 'annulation d''un tirage : motif détaillé obligatoire');
  perform public.contest_void_draw(d, 'Erreur de procédure constatée en direct', 'coach');
  perform public.t_assert((select status = 'closed' from public.contests where id = c) and (select voided_at is not null from public.contest_draws where id = d), 'tirage annulé avec motif : concours rouvert au tirage');
  d2 := public.contest_record_draw(c, 'official', 'coach', array[tk[2]]);
  perform public.t_assert(d2 is not null, 'nouveau tirage possible après annulation justifiée');
  perform public.t_assert((select count(*) from public.contest_audit where contest_id = c and action in ('official_draw_recorded', 'draw_validated', 'draw_voided')) = 4, 'historique horodaté du tirage');
  perform public.t_assert(public.contest_eligible_hash(c) = (select eligible_hash from public.contest_draws where id = d2), 'empreinte des tickets éligibles enregistrée');
end $t$;
