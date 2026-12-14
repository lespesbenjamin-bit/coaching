-- Espace Tournois : lecture publique des tournois publiés, écriture réservée aux administrateurs, favoris privés, contraintes
do $t$
declare c uuid; pub uuid; draft uuid; u1 uuid := gen_random_uuid(); u2 uuid := gen_random_uuid(); adm uuid := gen_random_uuid(); n int;
begin
  insert into auth.users (id, email) values (u1, 'j1@tn.fr'), (u2, 'j2@tn.fr'), (adm, 'adm@tn.fr');
  insert into public.admin_profiles (user_id) values (adm);
  insert into public.tournament_clubs (name, city, postal_code, department, latitude, longitude) values ('Club Test', 'Toulouse', '31000', '31', 43.6, 1.44) returning id into c;
  insert into public.tournament_events (name, category, event_type, club_id, start_date, end_date, is_published) values ('Publié', 'P100', 'hommes', c, current_date + 10, current_date + 10, true) returning id into pub;
  insert into public.tournament_events (name, category, event_type, club_id, start_date, end_date, is_published) values ('Brouillon', 'P250', 'femmes', c, current_date + 11, current_date + 11, false) returning id into draft;

  -- contraintes
  begin insert into public.tournament_events (name, category, event_type, start_date, end_date) values ('x', 'P999', 'hommes', current_date, current_date); raise exception 'catégorie inconnue acceptée'; exception when check_violation then null; end;
  begin insert into public.tournament_events (name, category, event_type, start_date, end_date) values ('x', 'P100', 'hommes', current_date + 2, current_date + 1); raise exception 'fin avant début acceptée'; exception when check_violation then null; end;
  begin insert into public.tournament_events (name, category, event_type, start_date, end_date, age_category) values ('x', 'P100', 'jeunes', current_date, current_date, 'U99'); raise exception 'âge inconnu accepté'; exception when check_violation then null; end;
  begin insert into public.tournament_clubs (name, latitude) values ('Sans longitude', 43.0); raise exception 'coordonnées partielles acceptées'; exception when check_violation then null; end;
  begin insert into public.tournament_events (name, category, event_type, start_date, end_date, registration_url) values ('x', 'P100', 'hommes', current_date, current_date, 'javascript:alert(1)'); raise exception 'lien dangereux accepté'; exception when check_violation then null; end;
  insert into public.tournament_events (source, external_id, name, category, event_type, start_date, end_date) values ('csv', 'A1', 'a', 'P100', 'hommes', current_date, current_date);
  begin insert into public.tournament_events (source, external_id, name, category, event_type, start_date, end_date) values ('csv', 'A1', 'b', 'P100', 'hommes', current_date, current_date); raise exception 'doublon accepté'; exception when unique_violation then null; end;
  perform public.t_assert(true, 'tournois : contraintes (catégorie, dates, âge, coordonnées, lien, doublon de source)');

  -- visiteur
  set local role anon;
  perform public.t_assert((select count(*) from public.tournament_events where name in ('Publié', 'Brouillon')) = 1 and (select name from public.tournament_events where id = pub) = 'Publié', 'tournois : un visiteur ne voit que les tournois publiés');
  perform public.t_assert((select count(*) from public.tournament_clubs) >= 1, 'tournois : les clubs sont lisibles par tous');
  begin insert into public.tournament_events (name, category, event_type, start_date, end_date) values ('pirate', 'P100', 'hommes', current_date, current_date); raise exception 'écriture visiteur acceptée'; exception when insufficient_privilege then null; end;
  begin update public.tournament_events set name = 'pirate'; raise exception 'modification visiteur acceptée'; exception when insufficient_privilege then null; end;
  begin perform count(*) from public.tournament_sync_logs; raise exception 'journal visible par un visiteur'; exception when insufficient_privilege then null; end;
  begin perform count(*) from public.tournament_favorites; raise exception 'favoris visibles par un visiteur'; exception when insufficient_privilege then null; end;
  reset role;
  perform public.t_assert(true, 'tournois : un visiteur ne peut ni écrire, ni lire le journal ni les favoris');

  -- joueur connecté non administrateur
  perform set_config('request.jwt.claim.sub', u1::text, true); set local role authenticated;
  perform public.t_assert((select count(*) from public.tournament_events where name in ('Publié', 'Brouillon')) = 1, 'tournois : un joueur connecté ne voit pas non plus les brouillons');
  begin insert into public.tournament_events (name, category, event_type, start_date, end_date) values ('pirate', 'P100', 'hommes', current_date, current_date); raise exception 'écriture joueur acceptée'; exception when insufficient_privilege or sqlstate '42501' then null; end;
  begin insert into public.tournament_clubs (name) values ('pirate'); raise exception 'club créé par un joueur'; exception when insufficient_privilege or sqlstate '42501' then null; end;
  insert into public.tournament_favorites (user_id, tournament_id) values (u1, pub);
  begin insert into public.tournament_favorites (user_id, tournament_id) values (u1, draft); raise exception 'favori sur brouillon accepté'; exception when insufficient_privilege or sqlstate '42501' then null; end;
  begin insert into public.tournament_favorites (user_id, tournament_id) values (u2, pub); raise exception 'favori au nom d''un autre accepté'; exception when insufficient_privilege or sqlstate '42501' then null; end;
  perform public.t_assert((select count(*) from public.tournament_favorites) = 1, 'tournois : un joueur gère ses favoris');
  reset role;

  -- un autre joueur ne voit pas les favoris du premier
  perform set_config('request.jwt.claim.sub', u2::text, true); set local role authenticated;
  perform public.t_assert((select count(*) from public.tournament_favorites) = 0, 'tournois : les favoris sont privés');
  delete from public.tournament_favorites; reset role;
  perform public.t_assert((select count(*) from public.tournament_favorites) = 1, 'tournois : un joueur ne peut pas supprimer les favoris d''un autre');

  -- administrateur
  perform set_config('request.jwt.claim.sub', adm::text, true); set local role authenticated;
  perform public.t_assert((select count(*) from public.tournament_events where name in ('Publié', 'Brouillon')) = 2, 'tournois : l''administrateur voit aussi les brouillons');
  update public.tournament_events set is_published = true where id = draft; get diagnostics n = row_count;
  perform public.t_assert(n = 1, 'tournois : l''administrateur peut publier');
  insert into public.tournament_sync_logs (source, status) values ('csv', 'success');
  reset role;
  delete from auth.users where id = u1;
  perform public.t_assert((select count(*) from public.tournament_favorites where user_id = u1) = 0, 'tournois : suppression d''un compte supprime ses favoris');
end $t$;
