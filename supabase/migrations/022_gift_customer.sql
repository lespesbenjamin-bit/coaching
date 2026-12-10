-- Attribution atomique à une fiche existante ou à un nouveau bénéficiaire.
create or replace function public.redeem_voucher_new_customer(p_code text,p_first text,p_last text,p_by uuid)
returns jsonb language plpgsql set search_path=public as $$
declare c uuid; v jsonb;
begin
  if length(trim(coalesce(p_first,''))) not between 1 and 60 or length(trim(coalesce(p_last,''))) not between 1 and 60 then raise exception 'Nom invalide'; end if;
  perform pg_advisory_xact_lock(hashtext(lower(trim(p_first)||' '||trim(p_last))));
  if exists(select 1 from customers where lower(trim(first_name))=lower(trim(p_first)) and lower(trim(last_name))=lower(trim(p_last))) then raise exception 'Choisir la fiche existante' using errcode='P0096'; end if;
  insert into customers(first_name,last_name,email,phone) values(trim(p_first),trim(p_last),null,null) returning id into c;
  v:=public.redeem_voucher(p_code,c,p_by);
  return v||jsonb_build_object('customer',c);
end $$;
revoke all on function public.redeem_voucher_new_customer(text,text,text,uuid) from public,anon,authenticated;
grant execute on function public.redeem_voucher_new_customer(text,text,text,uuid) to service_role;
