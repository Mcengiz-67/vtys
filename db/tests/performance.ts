import { database } from '../../packages/data-access/src/db.ts'

const pool=database('DATABASE_MIGRATION_URL')
const db=await pool.connect()
const queries={
  search:`select id,title from perf_events where normalized_title like '%yazilim%' order by starts_at limit 20`,
  catalog:`select id,title from perf_events where status='published' and category=3
   and starts_at>='2026-07-20' and starts_at<'2026-07-27' order by starts_at,id limit 20`,
  report:`select metric_type,count(*) from perf_metrics where event_id=456 and occurred_at>='2026-01-03' group by metric_type`,
  calendar:`select e.id,e.starts_at from perf_calendar c join perf_events e on e.id=c.event_id
   where c.user_id=506 and e.starts_at<'2026-09-30' and '2026-02-01'<e.ends_at order by e.starts_at`,
}
try{
 await db.query('begin')
 const version=await db.query('show server_version')
 console.log('PostgreSQL',version.rows[0].server_version,'• 10.000 ilan, 100.000 metrik, 35.000 takvim kaydı • geçici tablolar')
 await db.query(`create temp table perf_events(
  id int primary key,category int,status text,title text,normalized_title text,starts_at timestamptz,ends_at timestamptz);
 create temp table perf_metrics(event_id int,metric_type text,occurred_at timestamptz);
 create temp table perf_calendar(user_id int,event_id int);
 insert into perf_events
 select n,n%10,case when n%9=0 then 'draft' else 'published' end,
  case when n%317=0 then 'Yazılım atölyesi ' else 'Şehir etkinliği ' end||n,
  public.fn_search_text(case when n%317=0 then 'Yazılım atölyesi ' else 'Şehir etkinliği ' end||n),
  '2026-01-01 09:00+03'::timestamptz+(n%365)*interval '1 day',
  '2026-01-01 11:00+03'::timestamptz+(n%365)*interval '1 day'
 from generate_series(1,10000) n;
 insert into perf_metrics
 select 1+(n-1)%10000,(array['impression','view','apply_click'])[1+n%3],
 '2026-01-01 09:00+03'::timestamptz+(n/20)*interval '1 minute' from generate_series(1,100000) n;
 insert into perf_calendar
 select 1+n%5100,1+(n*71)%10000 from generate_series(1,35000) n;
 analyze perf_events;analyze perf_metrics;analyze perf_calendar;`)
 for(const phase of ['without secondary indexes','with secondary indexes']){
  if(phase==='with secondary indexes')await db.query(`create index on perf_events using gin(normalized_title gin_trgm_ops);
   create index on perf_events(category,starts_at,id) where status='published';
   create index on perf_metrics(event_id,occurred_at,metric_type);
   create unique index on perf_calendar(user_id,event_id);
   analyze perf_events;analyze perf_metrics;analyze perf_calendar;`)
  for(const [name,sql] of Object.entries(queries)){
   console.log('\n'+phase+' / '+name)
   await db.query(sql)
   const {rows}=await db.query('explain (analyze,buffers) '+sql)
   for(const row of rows)console.log(row['QUERY PLAN'])
  }
 }
 await db.query('rollback')
} finally {db.release();await pool.end()}
