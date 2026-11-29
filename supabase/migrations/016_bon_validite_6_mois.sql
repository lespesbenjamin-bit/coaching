-- Les bons cadeaux sont valables 6 mois (183 jours) à partir du paiement. Les bons déjà vendus conservent leur date d'expiration.
alter table public.voucher_products alter column voucher_validity_days set default 183;
update public.voucher_products set voucher_validity_days = 183;
