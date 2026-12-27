import type { PoolClient } from 'pg'
import { AppError } from '../../../packages/domain/src/runtime.ts'
import { routes } from '../../../packages/integrations/src/providers.ts'
export async function conflicts(db:PoolClient,user:string,eventId:string){
 const {rows:[event]}=await db.query(`select starts_at,ends_at,venue_id,latitude,longitude,time_precision
  from v_event_details where id=$1 and status='published'`,[eventId])
 if(!event)throw new AppError(404,'NOT_FOUND','Etkinlik bulunamadı.')
 if(!event.starts_at||!event.ends_at||event.time_precision&&event.time_precision!=='exact')throw new AppError(422,'UNSCHEDULED','Etkinlik saati bilinmiyor.')
 const {rows:overlaps}=await db.query('select * from fn_calendar_conflicts($1,$2,$3,$4)',[user,event.starts_at,event.ends_at,eventId])
 const {rows:neighbors}=await db.query(`with booked as (
  select e.id event_id,e.title,e.starts_at,e.ends_at,e.venue_id,v.latitude,v.longitude from calendar_entries c
  join events e on e.id=c.event_id left join venues v on v.id=e.venue_id where c.user_id=$1 and e.id<>$2 and e.status='published'
 ) (select *,true prior from booked where ends_at<=$3 order by ends_at desc,event_id limit 1)
 union all (select *,false prior from booked where starts_at>=$4 order by starts_at,event_id limit 1)`,[user,eventId,event.starts_at,event.ends_at])
 const encode=(e:any,type:string)=>({eventId:e.event_id,title:e.title,startsAt:e.starts_at.toISOString(),endsAt:e.ends_at.toISOString(),type})
 const found=overlaps.map(e=>encode(e,'overlap'))
 let transportUnknown=false
 for(const n of neighbors){
  if(event.venue_id&&event.venue_id===n.venue_id)continue
  const gap=n.prior?+event.starts_at-+n.ends_at:+n.starts_at-+event.ends_at
  if(gap>6*3600000)continue
  if([n.latitude,n.longitude,event.latitude,event.longitude].some(v=>v==null)){transportUnknown=true;continue}
  const points=n.prior?[n,event]:[event,n]
  const result=await routes(db,points,'foot'),seconds=result.duration(0,1)
  if(seconds===null)transportUnknown=true
  else if((seconds+300)*1000>gap)found.push(encode(n,'travel'))
 }
 return {conflicts:found,transportUnknown}
}
