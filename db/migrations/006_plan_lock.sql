create function sana_lock_plan_events(targets uuid[]) returns table(id uuid,version integer,fee numeric,status text)
 language plpgsql security definer set search_path=pg_catalog as $$
begin
 if public.sana_actor() is null or cardinality(targets)>30 then raise exception 'Yetki gerekli' using errcode='42501'; end if;
 return query select e.id,e.version,e.fee,e.status from public.events e where e.id=any(targets) and e.published_at is not null
 order by e.id for share;
end $$;
grant execute on function sana_lock_plan_events(uuid[]) to db_gateway;
