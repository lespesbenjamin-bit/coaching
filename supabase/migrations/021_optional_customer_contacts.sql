-- Les fiches administratives peuvent être créées sans coordonnées.
-- Les contraintes UNIQUE(email), RLS et la validation publique restent inchangées.
alter table public.customers
  alter column email drop not null,
  alter column phone drop not null;
