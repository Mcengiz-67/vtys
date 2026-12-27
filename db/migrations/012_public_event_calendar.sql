alter table event_source_details alter column license_url drop not null;
alter table event_source_details add column time_precision text not null default 'exact'
 check(time_precision in ('exact','start','date'));

create or replace view v_event_details with(security_invoker=true) as
 select e.*,i.name institution_name,i.verification_status,c.name category_name,ci.name city_name,d.name district_name,
 coalesce(v.name,s.venue_name) venue_name,coalesce(v.address,s.venue_address) address,
 coalesce(v.latitude,s.latitude) latitude,coalesce(v.longitude,s.longitude) longitude,
 s.source_name,s.source_url,s.license_url,s.image_url,s.source_category,s.admission,s.time_precision
 from events e join institutions i on i.id=e.institution_id join categories c on c.id=e.category_id
 join cities ci on ci.id=e.city_id left join districts d on d.id=e.district_id left join venues v on v.id=e.venue_id
 left join event_source_details s on s.event_id=e.id
 where e.published_at is not null;
