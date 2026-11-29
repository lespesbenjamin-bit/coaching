\echo '== 150 statistiques =='
do $t$
declare r jsonb; f jsonb; ok boolean; i int;
begin
  perform public.t_assert((select count(*) from information_schema.tables where table_name = 'site_events') = 1, 'table site_events créée');
  -- visite A : vient d'Instagram, mobile, va jusqu'au paiement confirmé
  insert into public.site_events (vid, kind, name, path, src, device, props) values
    ('aaaaaaaa11', 'pageview', 'pageview', '/bon-cadeau', 'instagram', 'mobile', '{}'),
    ('aaaaaaaa11', 'event', 'voucher_select', '/bon-cadeau', 'instagram', 'mobile', '{"product":"pack5"}'),
    ('aaaaaaaa11', 'event', 'voucher_step', '/bon-cadeau', 'instagram', 'mobile', '{"step":1}'),
    ('aaaaaaaa11', 'event', 'voucher_step', '/bon-cadeau', 'instagram', 'mobile', '{"step":2}'),
    ('aaaaaaaa11', 'event', 'voucher_checkout_click', '/bon-cadeau', 'instagram', 'mobile', '{"product":"pack5"}'),
    ('aaaaaaaa11', 'pageview', 'pageview', '/bon-cadeau/merci', 'instagram', 'mobile', '{}'),
    ('aaaaaaaa11', 'event', 'voucher_thankyou', '/bon-cadeau/merci', 'instagram', 'mobile', '{}'),
  -- visite B : direct, ordinateur, s'arrête au choix de la formule
    ('bbbbbbbb22', 'pageview', 'pageview', '/bon-cadeau', null, 'desktop', '{}'),
    ('bbbbbbbb22', 'event', 'voucher_select', '/bon-cadeau', null, 'desktop', '{"product":"single"}'),
  -- visite C : s'arrête au formulaire des coordonnées après avoir lu le règlement
    ('cccccccc33', 'pageview', 'pageview', '/bon-cadeau', 'google', 'desktop', '{}'),
    ('cccccccc33', 'event', 'voucher_select', '/bon-cadeau', 'google', 'desktop', '{"product":"technique"}'),
    ('cccccccc33', 'event', 'voucher_step', '/bon-cadeau', 'google', 'desktop', '{"step":1}'),
    ('cccccccc33', 'event', 'cta_click', '/bon-cadeau', 'google', 'desktop', '{"label":"rules"}'),
  -- visite D : clic sur payer puis retour annulé
    ('dddddddd44', 'pageview', 'pageview', '/bon-cadeau', 'google', 'mobile', '{}'),
    ('dddddddd44', 'event', 'voucher_checkout_click', '/bon-cadeau', 'google', 'mobile', '{"product":"single"}'),
    ('dddddddd44', 'event', 'voucher_checkout_cancel', '/bon-cadeau', 'google', 'mobile', '{}'),
  -- réservation : E s'arrête au choix du créneau ; F réserve
    ('eeeeeeee55', 'pageview', 'pageview', '/reservation', null, 'desktop', '{}'),
    ('eeeeeeee55', 'event', 'booking_type_select', '/reservation', null, 'desktop', '{"type":"individuel"}'),
    ('ffffffff66', 'pageview', 'pageview', '/reservation', 'instagram', 'mobile', '{}'),
    ('ffffffff66', 'event', 'booking_type_select', '/reservation', 'instagram', 'mobile', '{"type":"duo"}'),
    ('ffffffff66', 'event', 'booking_slot_select', '/reservation', 'instagram', 'mobile', '{}'),
    ('ffffffff66', 'event', 'booking_step', '/reservation', 'instagram', 'mobile', '{"step":3}'),
    ('ffffffff66', 'event', 'booking_done', '/reservation', 'instagram', 'mobile', '{}');
  insert into public.site_events (vid, kind, name, path, device, props, srv, ref) values
    ('aaaaaaaa11', 'event', 'voucher_paid', '/', 'other', '{"product":"pack5","amount_cents":20000}', true, 'voucher:v1'),
    ('ffffffff66', 'event', 'booking_created', '/', 'other', '{"type":"duo"}', true, 'booking:b1');
  begin insert into public.site_events (vid, kind, name, path, device, props, srv, ref) values ('aaaaaaaa11', 'event', 'voucher_paid', '/', 'other', '{}', true, 'voucher:v1'); ok := false; exception when unique_violation then ok := true; end;
  perform public.t_assert(ok, 'événement serveur rejoué : jamais compté deux fois');
  begin insert into public.site_events (vid, kind, name, path, device) values ('PAS-HEX', 'event', 'x', '/', 'mobile'); ok := false; exception when check_violation then ok := true; end;
  perform public.t_assert(ok, 'identifiant de visite invalide refusé');
  begin insert into public.site_events (vid, kind, name, path, device) values ('aaaaaaaa11', 'event', 'Nom Invalide', '/', 'mobile'); ok := false; exception when check_violation then ok := true; end;
  perform public.t_assert(ok, 'nom d''événement invalide refusé');
  begin insert into public.site_events (vid, kind, name, path, device, props) values ('aaaaaaaa11', 'event', 'x', '/', 'mobile', jsonb_build_object('k', repeat('x', 700))); ok := false; exception when check_violation then ok := true; end;
  perform public.t_assert(ok, 'propriétés trop volumineuses refusées');

  r := public.stats_summary(now() - interval '1 day', now() + interval '1 day');
  perform public.t_assert((r->>'visits')::int = 6, 'visites : 6 (les événements serveur ne comptent pas)');
  perform public.t_assert((select (x->>'visits')::int from jsonb_array_elements(r->'sources') x where x->>'src' = 'instagram') = 2, 'source instagram : 2 visites');
  perform public.t_assert((select (x->>'paid')::int from jsonb_array_elements(r->'sources') x where x->>'src' = 'instagram') = 1, 'achat attribué à instagram');
  perform public.t_assert((select (x->>'visits')::int from jsonb_array_elements(r->'sources') x where x->>'src' = 'direct') = 2, 'trafic sans source : direct');
  perform public.t_assert((select (x->>'clicks')::int from jsonb_array_elements(r->'ctas') x where x->>'label' = 'rules') = 1, 'clic règlement compté');
  perform public.t_assert(jsonb_array_length(r->'daily') = 1 and (r->'daily'->0->>'visits')::int = 6, 'série quotidienne');

  f := public.stats_funnels(now() - interval '1 day', now() + interval '1 day');
  perform public.t_assert(f->'voucher'->'steps' = '[4,3,2,1,2,1]'::jsonb, 'entonnoir bon cadeau : 4 vues, 3 formules, 2 personnalisations, 1 coordonnées, 2 paiements cliqués, 1 achat : ' || (f->'voucher'->>'steps'));
  perform public.t_assert((f->'voucher'->'stopped_at'->>'2')::int = 1 and (f->'voucher'->'stopped_at'->>'3')::int = 1 and (f->'voucher'->'stopped_at'->>'5')::int = 1 and (f->'voucher'->'stopped_at'->>'6')::int = 1, 'où les visiteurs s''arrêtent : ' || (f->'voucher'->>'stopped_at'));
  perform public.t_assert((f->'voucher'->>'cancelled')::int = 1 and (f->'voucher'->>'rules_clicks')::int = 1, 'retours annulés et clics règlement');
  perform public.t_assert((f->'voucher'->>'paid_total')::int = 1 and (f->'voucher'->>'revenue_cents')::int = 20000, 'chiffre d''affaires issu du serveur (fiable)');
  perform public.t_assert((select (x->>'paid')::int from jsonb_array_elements(f->'voucher'->'by_product') x where x->>'product' = 'pack5') = 1, 'achats par formule');
  perform public.t_assert(f->'booking'->'steps' = '[2,2,1,1,1]'::jsonb, 'entonnoir réservation : ' || (f->'booking'->>'steps'));
  perform public.t_assert((f->'booking'->>'created_total')::int = 1, 'réservations créées (serveur)');
  r := public.stats_summary(now() + interval '5 days', now() + interval '6 days');
  perform public.t_assert((r->>'visits')::int = 0 and jsonb_array_length(r->'daily') = 0, 'période vide : zéros, pas d''erreur');
  update public.site_events set at = now() - interval '401 days' where vid = 'bbbbbbbb22';
  perform public.t_assert(public.purge_site_events() = 2, 'purge : les événements de plus de 400 jours sont supprimés');
end $t$;
