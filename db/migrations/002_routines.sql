create function sana_actor() returns uuid language sql stable set search_path=pg_catalog as $$
 select nullif(current_setting('sana.actor_id',true),'')::uuid
$$;
create function sana_is_admin() returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select from public.users where id=public.sana_actor() and role='admin' and status='active')
$$;
create function sana_can_manage(target uuid, write_access boolean default false) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select public.sana_is_admin() or exists (
   select from public.institution_members m join public.users u on u.id=m.user_id
   join public.institutions i on i.id=m.institution_id
   where m.institution_id=target and m.user_id=public.sana_actor() and m.status='active' and u.status='active'
     and u.role='institution' and i.active and (not write_access or m.permission='editor')
 )
$$;
create function fn_mask_email(email text) returns text language sql immutable strict set search_path=pg_catalog as $$
 select left(split_part(email,'@',1),1)||'***@'||split_part(email,'@',2)
$$;
create function fn_distance_km(lat1 float8,lon1 float8,lat2 float8,lon2 float8) returns float8
 language sql immutable strict set search_path=pg_catalog as $$
 select 12742 * asin(sqrt(least(1.0,power(sin(radians(lat2-lat1)/2),2)
   +cos(radians(lat1))*cos(radians(lat2))*power(sin(radians(lon2-lon1)/2),2))))
$$;
create function fn_event_eligibility(subject uuid,target uuid) returns table(status text,reasons text[])
 language sql stable set search_path=pg_catalog as $$
  with details as (
    select e.requirements_status,p.user_id,p.age_min,p.age_max,p.education,p.occupation,e.min_age,e.max_age
    from public.events e left join public.user_profiles p on p.user_id=subject where e.id=target
  ), checks as (
    select 'Koşul bilgileri eksik' as reason, null::boolean as passes
    from details where requirements_status='unknown'
    union all
    select 'Yaş koşulu',
      case when age_min is null then null when age_max<min_age or age_min>max_age then false
           when age_min<min_age or age_max>max_age then null else true end
    from details where min_age is not null or max_age is not null
    union all
    select req.description,
      case when req.kind='manual' then null
           when req.operator='neq' then f.actual<>req.value
           else f.actual=req.value end
    from details d join public.event_requirements req on req.event_id=target and req.required
    cross join lateral (select case req.kind when 'occupation' then d.occupation when 'education' then d.education end as actual) f
  )
  select case when not exists(select from details) then 'NEEDS_REVIEW'
              when bool_or(passes=false) then 'INELIGIBLE'
              when count(*) filter(where passes is null)>0 then 'NEEDS_REVIEW' else 'ELIGIBLE' end,
         coalesce(array_agg(reason order by reason) filter(where passes is distinct from true),'{}')
  from checks
$$;
create function fn_calendar_conflicts(subject uuid,from_at timestamptz,to_at timestamptz,exclude_event_id uuid default null)
 returns table(event_id uuid,title text,starts_at timestamptz,ends_at timestamptz)
 language sql stable set search_path=pg_catalog as $$
 select e.id,e.title,e.starts_at,e.ends_at
 from public.calendar_entries c join public.events e on e.id=c.event_id
 where c.user_id=subject and e.status='published' and e.id is distinct from exclude_event_id
   and e.starts_at<to_at and from_at<e.ends_at order by e.starts_at,e.id
$$;

create view v_active_events with(security_invoker=true) as
 select e.* from events e where status='published' and (ends_at is null or ends_at>now());
create view v_event_details with(security_invoker=true) as
 select e.*,i.name institution_name,i.verification_status,c.name category_name,ci.name city_name,d.name district_name,
 v.name venue_name,v.address,v.latitude,v.longitude
 from events e join institutions i on i.id=e.institution_id join categories c on c.id=e.category_id
 join cities ci on ci.id=e.city_id left join districts d on d.id=e.district_id left join venues v on v.id=e.venue_id
 where e.published_at is not null;
create view v_popular_events as
 select e.id,e.title,e.institution_id,e.category_id,
 coalesce(m.impressions,0) impressions,coalesce(m.views,0) views,coalesce(m.clicks,0) clicks,
 coalesce(f.favorites,0) favorites,coalesce(t.clicked_exposures,0) clicked_exposures,
 round(coalesce(t.clicked_exposures,0)::numeric/nullif(m.impressions,0),4) ctr
 from events e
 left join (select event_id,count(*) filter(where metric_type='impression') impressions,
   count(*) filter(where metric_type='view') views,count(*) filter(where metric_type='apply_click') clicks
   from event_metrics group by event_id) m on m.event_id=e.id
 left join (select event_id,count(*) favorites from favorites group by event_id) f on f.event_id=e.id
 left join (select i.event_id,count(distinct i.id) clicked_exposures from event_metrics i join event_metrics t on
   t.exposure_id=i.id and t.event_id=i.event_id and t.metric_type='apply_click'
   where i.metric_type='impression' group by i.event_id) t on t.event_id=e.id
 where e.published_at is not null;
create view v_institution_statistics with(security_invoker=true) as
 select i.id,i.name,count(e.id) as event_count,
 count(e.id) filter(where e.status='published' and (e.ends_at is null or e.ends_at>now())) as active_events,
 coalesce(sum(m.impressions),0)::bigint impressions,coalesce(sum(m.views),0)::bigint views,coalesce(sum(m.clicks),0)::bigint clicks,
 coalesce(sum(t.clicked_exposures),0)::bigint clicked_exposures,
 round(coalesce(sum(t.clicked_exposures),0)/nullif(sum(m.impressions),0),4) ctr
 from institutions i left join events e on e.institution_id=i.id
 left join (select event_id,count(*) filter(where metric_type='impression') impressions,
   count(*) filter(where metric_type='view') views,count(*) filter(where metric_type='apply_click') clicks
   from event_metrics group by event_id) m on m.event_id=e.id
 left join (select x.event_id,count(distinct x.id) clicked_exposures
   from event_metrics x join event_metrics y on y.exposure_id=x.id and y.event_id=x.event_id and y.metric_type='apply_click'
   where x.metric_type='impression' group by x.event_id) t on t.event_id=e.id
 where sana_can_manage(i.id) group by i.id,i.name;
create view v_category_statistics as
 select c.id,c.name,count(p.id) event_count,coalesce(sum(p.views),0)::bigint views
 from categories c left join v_popular_events p on p.category_id=c.id group by c.id,c.name;
create view v_platform_statistics as
 select (select count(*) from users) users,(select count(*) from institutions) institutions,
 (select count(*) from events where status='published' and (ends_at is null or ends_at>now())) active_events,
 coalesce(sum(p.impressions),0)::bigint impressions,coalesce(sum(p.views),0)::bigint views,
 coalesce(sum(p.clicks),0)::bigint clicks,
 round(coalesce(sum(p.clicked_exposures),0)/nullif(sum(p.impressions),0),4) ctr from v_popular_events p;
create view v_masked_users as select id,fn_mask_email(email) email,role,status,created_at from users;

create procedure sp_sync_event_children(target uuid,payload jsonb) language plpgsql set search_path=public,pg_catalog as $$
begin
 if payload ? 'documents' then
  delete from event_documents d where event_id=target and not exists(
    select from jsonb_to_recordset(payload->'documents') x(name text,required boolean)
    where x.name=d.name and x.required=d.required);
  insert into event_documents(event_id,name,required)
   select target,x.name,x.required from jsonb_to_recordset(payload->'documents') x(name text,required boolean)
   on conflict do nothing;
 end if;
 if payload ? 'requirements' then
  delete from event_requirements r where event_id=target and not exists(
    select from jsonb_to_recordset(payload->'requirements') x(kind text,value text,description text,operator text,required boolean)
    where x.kind=r.kind and x.value is not distinct from r.value and x.description=r.description
       and x.operator=r.operator and x.required=r.required);
  insert into event_requirements(event_id,kind,value,description,operator,required)
   select target,x.kind,x.value,x.description,x.operator,x.required
   from jsonb_to_recordset(payload->'requirements') x(kind text,value text,description text,operator text,required boolean)
   on conflict do nothing;
 end if;
 if payload ? 'interest_ids' then
  delete from event_interests where event_id=target;
  insert into event_interests(event_id,interest_id)
   select target,value::uuid from jsonb_array_elements_text(payload->'interest_ids') on conflict do nothing;
 end if;
end $$;

create procedure sp_create_event(actor_id uuid,institution_id uuid,payload jsonb,inout event_id uuid)
 language plpgsql set search_path=public,pg_catalog as $$
declare incoming events; new_status text;
begin
 if actor_id is null or actor_id is distinct from sana_actor() or not sana_can_manage(institution_id,true) then
   raise exception 'Kurum yazma yetkisi gerekli' using errcode='42501';
 end if;
 incoming := jsonb_populate_record(null::events,payload);
 new_status := coalesce(incoming.status,'draft');
 if new_status not in ('draft','published') then raise exception 'Geçersiz ilk durum' using errcode='23514'; end if;
 event_id := gen_random_uuid();
 insert into events(id,institution_id,category_id,city_id,district_id,venue_id,title,description,starts_at,ends_at,fee,capacity,min_age,max_age,
   application_required,application_deadline,application_url,requirements_status,environment,accessibility_info,status,published_at,source,demo)
 select event_id,sp_create_event.institution_id,incoming.category_id,incoming.city_id,incoming.district_id,incoming.venue_id,incoming.title,
   incoming.description,incoming.starts_at,incoming.ends_at,incoming.fee,incoming.capacity,incoming.min_age,incoming.max_age,
   coalesce(incoming.application_required,'unknown'),incoming.application_deadline,incoming.application_url,
   coalesce(incoming.requirements_status,'unknown'),coalesce(incoming.environment,'unknown'),incoming.accessibility_info,
   new_status,case when new_status='published' then now() end,
   case when i.demo then 'demo' else 'institution' end,i.demo
 from institutions i where i.id=sp_create_event.institution_id;
 call sp_sync_event_children(event_id,payload);
 if new_status='published' then
   insert into outbox_events(event_id,type,event_version,dedupe_key)
   values(event_id,'published',1,event_id||':1:published');
 end if;
end $$;

create procedure sp_update_event(actor_id uuid,target uuid,expected_version integer,payload jsonb)
 language plpgsql set search_path=public,pg_catalog as $$
declare old_row events; incoming events; action text;
begin
 select * into old_row from events where id=target for update;
 if not found then raise exception 'İlan bulunamadı' using errcode='P0002'; end if;
 if actor_id is null or actor_id is distinct from sana_actor() or not sana_can_manage(old_row.institution_id,true) then
   raise exception 'Kurum yazma yetkisi gerekli' using errcode='42501';
 end if;
 incoming := jsonb_populate_record(old_row,payload);
 if incoming.status=old_row.status and payload = jsonb_build_object('status',old_row.status) and old_row.status in ('published','archived') then return; end if;
 if old_row.version<>expected_version then raise exception 'İlan sürümü değişti' using errcode='40001'; end if;
 if old_row.status='archived' or
    (incoming.status<>old_row.status and not (old_row.status='draft' and incoming.status='published' or incoming.status='archived')) then
   raise exception 'Geçersiz durum geçişi' using errcode='23514';
 end if;
 update events set category_id=incoming.category_id,city_id=incoming.city_id,district_id=incoming.district_id,
   venue_id=incoming.venue_id,title=incoming.title,description=incoming.description,starts_at=incoming.starts_at,
   ends_at=incoming.ends_at,fee=incoming.fee,capacity=incoming.capacity,min_age=incoming.min_age,max_age=incoming.max_age,
   application_required=incoming.application_required,application_deadline=incoming.application_deadline,application_url=incoming.application_url,
   requirements_status=incoming.requirements_status,environment=incoming.environment,accessibility_info=incoming.accessibility_info,
   status=incoming.status,version=old_row.version+1,updated_at=now(),
   published_at=coalesce(old_row.published_at,case when incoming.status='published' then now() end)
 where id=target;
 call sp_sync_event_children(target,payload);
 action := case
  when old_row.status='draft' and incoming.status='published' then 'published'
  when old_row.status='published' and incoming.status='archived' then 'archived'
  when old_row.status='published' and row(old_row.starts_at,old_row.ends_at,old_row.city_id,old_row.district_id,old_row.venue_id,old_row.application_deadline)
    is distinct from row(incoming.starts_at,incoming.ends_at,incoming.city_id,incoming.district_id,incoming.venue_id,incoming.application_deadline) then 'changed'
 end;
 if action is not null then
  insert into outbox_events(event_id,type,event_version,dedupe_key)
  values(target,action,old_row.version+1,target||':'||(old_row.version+1)||':'||action);
 end if;
end $$;

create procedure sp_cancel_event(actor_id uuid,target uuid,expected_version integer,reason text)
 language plpgsql set search_path=public,pg_catalog as $$
declare old_row events;
begin
 select * into old_row from events where id=target for update;
 if not found then raise exception 'İlan bulunamadı' using errcode='P0002'; end if;
 if actor_id is null or actor_id is distinct from sana_actor() or not sana_can_manage(old_row.institution_id,true) then
   raise exception 'Kurum yazma yetkisi gerekli' using errcode='42501';
 end if;
 if old_row.status='cancelled' then return; end if;
 if old_row.version<>expected_version then raise exception 'İlan sürümü değişti' using errcode='40001'; end if;
 if old_row.status<>'published' then raise exception 'Yalnız yayımlanmış ilan iptal edilebilir' using errcode='23514'; end if;
 update events set status='cancelled',version=version+1,updated_at=now(),cancellation_reason=reason where id=target;
 insert into outbox_events(event_id,type,event_version,payload,dedupe_key)
 values(target,'cancelled',old_row.version+1,jsonb_build_object('reason',reason),target||':'||(old_row.version+1)||':cancelled');
end $$;
