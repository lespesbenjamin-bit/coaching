-- JEU CONCOURS : texte court affiché dans la bannière « Les offres du moment » et en tête de la page bons cadeaux. Additive et rejouable.
alter table public.campaigns add column if not exists contest_text text;
do $$ begin
  alter table public.campaigns add constraint campaigns_contest_text_len check (contest_text is null or char_length(contest_text) <= 160);
exception when duplicate_object then null; end $$;
update public.campaigns
   set contest_text = '10 séances de coaching à gagner par tirage au sort parmi les acheteurs : 1 séance = 1 chance, 3 séances = 3 chances, 5 séances = 5 chances.'
 where name = 'Offre de Noël 2026' and contest_text is null;
