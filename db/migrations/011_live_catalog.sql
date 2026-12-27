create table event_source_details (
 event_id uuid primary key references events on delete cascade,
 external_id text not null,
 source_name text not null,
 source_url text not null check(source_url ~ '^https://'),
 license_url text not null check(license_url ~ '^https://'),
 image_url text check(image_url ~ '^https://'),
 source_category text,
 admission text,
 venue_name text,
 venue_address text,
 latitude float8,
 longitude float8,
 synced_at timestamptz not null default now(),
 check((latitude is null and longitude is null) or
   (latitude is not null and longitude is not null and latitude between -90 and 90 and longitude between -180 and 180)),
 unique(source_name,external_id)
);
grant select on event_source_details to db_gateway,db_recommendation,db_institution;

create or replace view v_event_details with(security_invoker=true) as
 select e.*,i.name institution_name,i.verification_status,c.name category_name,ci.name city_name,d.name district_name,
 coalesce(v.name,s.venue_name) venue_name,coalesce(v.address,s.venue_address) address,
 coalesce(v.latitude,s.latitude) latitude,coalesce(v.longitude,s.longitude) longitude,
 s.source_name,s.source_url,s.license_url,s.image_url,s.source_category,s.admission
 from events e join institutions i on i.id=e.institution_id join categories c on c.id=e.category_id
 join cities ci on ci.id=e.city_id left join districts d on d.id=e.district_id left join venues v on v.id=e.venue_id
 left join event_source_details s on s.event_id=e.id
 where e.published_at is not null;

create policy events_live_catalog on events as restrictive for select
 to db_gateway,db_recommendation,db_group_owner,db_worker,db_institution
 using(not demo or current_setting('sana.show_demo_catalog',true)='on');
create policy institutions_live_catalog on institutions as restrictive for select
 to db_gateway,db_recommendation,db_institution
 using(not demo or current_setting('sana.show_demo_catalog',true)='on');
alter table places enable row level security;
create policy places_live_catalog on places for select to db_gateway,db_recommendation,db_institution
 using(not demo or current_setting('sana.show_demo_catalog',true)='on');

insert into categories(id,name)
select md5('sana-demo:category:'||n)::uuid,name from unnest(array[
 'Eğitim ve kurslar','Kültür ve sanat','Spor','Gençlik kampları','Kariyer ve sertifika',
 'Gönüllülük ve sosyal sorumluluk','Aile ve çocuk','Gezi ve turizm','Bilim ve teknoloji','Sosyal fırsatlar'
]) with ordinality v(name,n) on conflict do nothing;
insert into interests(id,name)
select md5('sana-demo:interest:'||n)::uuid,name from unnest(array[
 'Yazılım','Sinema','Doğa','Tarih','Dil öğrenimi','Tasarım','Yürüyüş','Müzik'
]) with ordinality v(name,n) on conflict do nothing;
