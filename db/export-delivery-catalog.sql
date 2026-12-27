\encoding UTF8
-- Public catalogue records only. This query reads none of the user or activity tables.
with catalog as materialized (
  select e.id,e.institution_id,e.category_id,e.city_id,e.district_id,e.venue_id,e.title,
    case when s.license_url is not null or e.source like 'meb-halk-egitimi-%' or e.source like 'gsb-spor-%'
      then e.description else concat('Kaynak duyurusu: ',s.source_name,'. Etkinlik bilgileri ve varsa ücret kaynak bağlantısında yayımlanır.') end description,
    e.starts_at,e.ends_at,e.fee,e.capacity,e.min_age,e.max_age,e.application_required,e.application_deadline,e.application_url,
    e.requirements_status,e.environment,e.accessibility_info,e.published_at,e.updated_at,e.source,
    s.external_id,s.source_name,s.source_url,s.license_url,s.image_url,s.source_category,s.admission,
    s.venue_name,s.venue_address,s.latitude,s.longitude,s.time_precision,s.synced_at
  from events e join event_source_details s on s.event_id=e.id join institutions i on i.id=e.institution_id
  where not e.demo and not i.demo and e.status='published' and e.published_at is not null
    and e.source<>'institution' and e.source not like 'etkinlik-io%'
), institution_rows as (
  select i.id,i.name,i.city_id,i.official_url,i.verification_status,i.active from institutions i
  where i.id in (select institution_id from catalog)
), venue_rows as (
  select v.id,v.district_id,v.name,v.address,v.latitude,v.longitude,v.accessibility_info from venues v
  where v.id in (select venue_id from catalog)
), event_rows as (
  select id,institution_id,category_id,city_id,district_id,venue_id,title,description,starts_at,ends_at,fee,
    capacity,min_age,max_age,application_required,application_deadline,application_url,requirements_status,
    environment,accessibility_info,published_at,updated_at,source from catalog
), source_rows as (
  select id event_id,external_id,source_name,source_url,license_url,image_url,source_category,admission,
    venue_name,venue_address,latitude,longitude,time_precision,synced_at from catalog
)
select json_build_object('version',1,'captured_at',now(),
  'institutions',(select coalesce(json_agg(i order by i.id),'[]') from institution_rows i),
  'venues',(select coalesce(json_agg(v order by v.id),'[]') from venue_rows v),
  'events',(select coalesce(json_agg(e order by e.id),'[]') from event_rows e),
  'sources',(select coalesce(json_agg(s order by s.event_id),'[]') from source_rows s));
