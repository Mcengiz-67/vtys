import { setTimeout } from 'node:timers/promises'
import { database,transaction } from '../../../packages/data-access/src/db.ts'
import type { PoolClient } from 'pg'

const pool=database('WORKER_DB_URL')
const message:Record<string,string>={published:'Takip ettiğiniz kurum yeni bir etkinlik yayımladı.',
 changed:'Kaydettiğiniz etkinliğin tarihi veya konumu değişti.',cancelled:'Kaydettiğiniz etkinlik iptal edildi.',
 archived:'Kaydettiğiniz etkinlik yayından kaldırıldı.'}
async function deliver(db:PoolClient,job:any){
 const {rows:[event]}=await db.query('select id,institution_id,status,title from events where id=$1',[job.event_id])
 if(!event||job.type==='published'&&event.status!=='published')return
 const recipientQuery=job.type==='published'?
  `select user_id from institution_follows where institution_id=$2 and created_at<=$3`:
  `select user_id from favorites where event_id=$1 and created_at<=$3 union
   select user_id from calendar_entries where event_id=$1 and created_at<=$3 union
   select p.owner_id from plan_items i join plans p on p.id=i.plan_id where i.event_id=$1 and i.created_at<=$3`
 await db.query(`insert into notifications(user_id,event_id,institution_id,type,message,dedupe_key)
  select user_id,$1,$2,$4,$5||' '||$6,$7||':'||user_id from (${recipientQuery}) recipients on conflict do nothing`,
  [event.id,event.institution_id,job.created_at,job.type,message[job.type]??'Etkinlik güncellendi.',event.title,job.id])
}
async function reminder(db:PoolClient){
 await db.query(`insert into notifications(user_id,event_id,institution_id,type,message,dedupe_key)
 select c.user_id,e.id,e.institution_id,t.kind,t.label||' '||e.title,
   c.user_id||':'||e.id||':'||t.kind||':'||t.moment
 from calendar_entries c join events e on e.id=c.event_id
 cross join lateral (values ('event_reminder',e.starts_at,'Etkinlik yaklaşıyor.'),
   ('deadline_reminder',case when e.application_required='yes' then e.application_deadline end,'Son başvuru tarihi yaklaşıyor.')) t(kind,moment,label)
 where e.status='published' and t.moment>now() and t.moment<=now()+interval '24 hours'
 on conflict do nothing`)
}
while(true){
 let jobId:string|undefined
 try{
  await transaction(pool,null,async db=>{
   const {rows:[job]}=await db.query(`select * from outbox_events where status='pending' and available_at<=now()
     order by available_at,id for update skip locked limit 1`)
   if(!job)return
   jobId=job.id
   await deliver(db,job)
   await db.query("update outbox_events set status='done' where id=$1",[job.id])
  })
  await transaction(pool,null,reminder)
 }catch(error){
  console.error('Bildirim işlemi başarısız',(error as {code?:string}).code??(error as Error).name)
  if(jobId)try{await pool.query(`update outbox_events set attempts=attempts+1,
   status=case when attempts>=4 then 'failed' else 'pending' end,available_at=now()+interval '30 seconds'
   where status='pending' and id=$1`,[jobId])}catch{/* bağlantı sonraki turda tekrar denenir */}
 }
 await setTimeout(jobId?300:2000)
}
