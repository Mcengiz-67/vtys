create function sana_period_statistics(from_date date,to_date date) returns jsonb
 language sql stable security definer set search_path=pg_catalog as $$
 with period as (
  select m.id,m.event_id,m.metric_type,m.exposure_id from public.event_metrics m
   where (from_date is null or m.occurred_at>=from_date::timestamp at time zone 'Europe/Istanbul')
   and (to_date is null or m.occurred_at<(to_date+1)::timestamp at time zone 'Europe/Istanbul')
 ), metric_totals as (
  select event_id,count(*) filter(where metric_type='impression') impressions,
   count(*) filter(where metric_type='view') views,count(*) filter(where metric_type='apply_click') clicks
  from period group by event_id
 ), clicked as (
  select p.event_id,count(distinct p.id) as n from period p
  join public.event_metrics click on click.exposure_id=p.id and click.event_id=p.event_id and click.metric_type='apply_click'
  where p.metric_type='impression' group by p.event_id
 ), lines as (
  select p.id,p.title,p.institution_id,p.category_id,p.favorites,
   coalesce(m.impressions,0) impressions,coalesce(m.views,0) views,coalesce(m.clicks,0) clicks,
   coalesce(c.n,0) clicked_exposures,round(coalesce(c.n,0)::numeric/nullif(m.impressions,0),4) ctr
  from public.v_popular_events p left join metric_totals m on m.event_id=p.id left join clicked c on c.event_id=p.id
 ), category_lines as (
  select c.id,c.name,count(l.id) event_count,coalesce(sum(l.views),0) views from public.categories c
  left join lines l on l.category_id=c.id group by c.id,c.name
 ), institution_lines as (
  select i.id,i.name,count(l.id) event_count,coalesce(sum(l.impressions),0) impressions,
   coalesce(sum(l.views),0) views,coalesce(sum(l.clicks),0) clicks,
   round(coalesce(sum(l.clicked_exposures),0)/nullif(sum(l.impressions),0),4) ctr
  from public.institutions i left join lines l on l.institution_id=i.id group by i.id,i.name
 ), summary as (
  select p.users,p.institutions,p.active_events,
   (select coalesce(sum(impressions),0) from lines) impressions,(select coalesce(sum(views),0) from lines) views,
   (select coalesce(sum(clicks),0) from lines) clicks,
   (select round(sum(clicked_exposures)/nullif(sum(impressions),0),4) from lines) ctr
  from public.v_platform_statistics p
 )
 select jsonb_build_object('summary',(select to_jsonb(summary) from summary),
  'popular',coalesce((select jsonb_agg(t) from (select * from lines order by views desc,id limit 100) t),'[]'),
  'categories',coalesce((select jsonb_agg(t) from (select * from category_lines order by views desc,id) t),'[]'),
  'institutions',coalesce((select jsonb_agg(t) from (select * from institution_lines order by views desc,id) t),'[]'))
 $$;
grant execute on function sana_period_statistics(date,date) to db_report_reader;
