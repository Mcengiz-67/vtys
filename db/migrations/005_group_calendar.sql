create function sana_group_busy(target uuid,range_start timestamptz,range_end timestamptz)
 returns table(event_id uuid,starts_at timestamptz,ends_at timestamptz)
 language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 perform public.sana_group_inputs(target);
 return query select distinct e.id,e.starts_at,e.ends_at from public.shared_group_members m
 join public.calendar_entries c on c.user_id=m.user_id join public.events e on e.id=c.event_id
 where m.group_id=target and m.status='active' and m.consent_at is not null
 and e.status='published' and e.starts_at<range_end and e.ends_at>range_start;
end $$;
alter function sana_group_busy(uuid,timestamptz,timestamptz) owner to db_group_owner;
grant execute on function sana_group_busy(uuid,timestamptz,timestamptz) to db_recommendation,db_gateway;
