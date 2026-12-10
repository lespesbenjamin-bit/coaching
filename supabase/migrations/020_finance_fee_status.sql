-- Historique : le statut inconnu ne doit pas être assimilé à une dette.
alter table public.finance_entries alter column fee_paid drop not null;
