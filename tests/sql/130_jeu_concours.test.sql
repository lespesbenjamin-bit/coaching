\echo '== 130 jeu concours =='
do $t$
declare ok boolean;
begin
  insert into public.campaigns (name, title, contest_text) values ('Concours', 'T', '10 séances à gagner');
  perform public.t_assert((select contest_text = '10 séances à gagner' from public.campaigns where name = 'Concours'), 'texte du jeu concours enregistré');
  perform public.t_assert((select contest_text is null from public.campaigns where name <> 'Concours' limit 1), 'vide par défaut');
  begin insert into public.campaigns (name, title, contest_text) values ('Long', 'T', repeat('x', 161)); ok := false; exception when check_violation then ok := true; end;
  perform public.t_assert(ok, 'texte de plus de 160 caractères refusé');
end $t$;
