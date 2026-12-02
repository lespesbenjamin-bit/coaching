-- Renommage « bon cadeau » → « carte cadeau » dans les textes déjà enregistrés (campagnes, jeux concours).
-- Idempotent : sans effet une fois passé. Les identifiants techniques, adresses (/bon-cadeau) et l'historique comptable ne changent pas.

create or replace function public._carte_cadeau(t text) returns text language sql immutable as $$
  select case when t is null then null else
    replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(t,
      'Offrir ce bon cadeau', 'Offrir cette carte cadeau'),
      'ce bon cadeau', 'cette carte cadeau'),
      'Bon cadeau personnalisé', 'Carte cadeau personnalisée'),
      'd''un bon cadeau', 'd''une carte cadeau'),
      'un bon cadeau', 'une carte cadeau'),
      'Un bon cadeau', 'Une carte cadeau'),
      'du bon cadeau', 'de la carte cadeau'),
      'le bon cadeau', 'la carte cadeau'),
      'Le bon cadeau', 'La carte cadeau'),
      'bons cadeaux', 'cartes cadeaux'),
      'Bons cadeaux', 'Cartes cadeaux'),
      'bon cadeau', 'carte cadeau') end $$;

alter table public.campaigns alter column cta_label set default 'Offrir cette carte cadeau';

update public.campaigns set
  title = public._carte_cadeau(title), eyebrow = public._carte_cadeau(eyebrow), highlight = public._carte_cadeau(highlight),
  description = public._carte_cadeau(description), cta_label = left(public._carte_cadeau(cta_label), 40),
  reassurance = public._carte_cadeau(reassurance)
where concat_ws(' ', title, eyebrow, highlight, description, cta_label, reassurance) ~* 'bons? cadeaux?';

update public.contests set
  name = public._carte_cadeau(name), description = public._carte_cadeau(description),
  prize_label = public._carte_cadeau(prize_label), conditions = public._carte_cadeau(conditions)
where concat_ws(' ', name, description, prize_label, conditions) ~* 'bons? cadeaux?';

drop function public._carte_cadeau(text);
