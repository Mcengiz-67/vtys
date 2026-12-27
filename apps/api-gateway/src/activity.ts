import { Router } from 'express'
import { createHash } from 'node:crypto'
import { z } from 'zod'
import { transaction } from '../../../packages/data-access/src/db.ts'
import { AppError } from '../../../packages/domain/src/runtime.ts'
import { checkedUrl } from '../../../packages/domain/src/institution.ts'
import { actor,authenticated,input,instant,missing,paging,offset,pool,uuid } from './http.ts'
import { citizenEvent,serializeEvent } from './catalog.ts'
import { rpc } from './recommendations.ts'

export const activities=Router()
const hashed=(x:string)=>createHash('sha256').update(x).digest('hex')
const collections={
 favorites:{table:'favorites',column:'event_id'},
 calendar:{table:'calendar_entries',column:'event_id'},
 follows:{table:'institution_follows',column:'institution_id'},
} as const
for(const [route,{table,column}] of Object.entries(collections)){
 activities.get('/me/'+route,async(req,res)=>{
  const user=authenticated(req),page=input(paging,req.query)
  const follows=route==='follows'
  const {rows:[result]}=await transaction(pool,user,db=>db.query(`with entries as (
   select ${follows?'i.*':'i.*'},a.created_at saved_at from ${table} a
   join ${follows?'institutions':'v_event_details'} i on i.id=a.${column}
   where a.user_id=$1
   ), picked as(select * from entries order by ${route==='calendar'?'starts_at nulls last,id':'saved_at desc,id'} limit $2 offset $3)
   select (select count(*)::int from entries) total,coalesce((select jsonb_agg(picked) from picked),'[]') items`,
   [user.id,page.pageSize,offset(page)]))
  res.json({...page,...result,items:follows?result.items:result.items.map(serializeEvent)})
 })
 activities.delete('/me/'+route+'/:id',async(req,res)=>{
  const user=authenticated(req),id=input(uuid,req.params.id)
  await transaction(pool,user,async db=>{
   if(route==='calendar')await db.query('select pg_advisory_xact_lock(hashtextextended($1,1))',[user.id])
   await db.query(`delete from ${table} where user_id=$1 and ${column}=$2`,[user.id,id])
  })
  res.status(204).end()
 })
 if(route!=='calendar')activities.post('/me/'+route,async(req,res)=>{
  const user=authenticated(req),{id}=input(z.object({id:uuid}),req.body)
  await transaction(pool,user,async db=>{
   if(route==='follows'){
    if(!(await db.query('select from institutions where active and id=$1',[id])).rowCount)missing()
   }else await citizenEvent(db,id,user.id)
   await db.query(`insert into ${table}(user_id,${column}) values($1,$2) on conflict do nothing`,[user.id,id])
  })
  res.status(201).json({id})
 })
}
activities.post('/me/calendar/preview',async(req,res)=>{
 const user=authenticated(req),body=input(z.object({id:uuid}),req.body)
 res.json(await rpc(user,'checkConflicts',{eventId:body.id}))
})
activities.post('/me/calendar',async(req,res)=>{
 const user=authenticated(req),body=input(z.object({id:uuid,confirmed:z.boolean().default(false)}),req.body)
 const preview=await rpc(user,'checkConflicts',{eventId:body.id})
 await transaction(pool,user,async db=>{
  await db.query('select pg_advisory_xact_lock(hashtextextended($1,1))',[user.id])
  const {rows:[e]}=await db.query("select starts_at,ends_at,time_precision from v_event_details where id=$1 and status='published'",[body.id])
  if(!e)missing()
  if(!e.starts_at||!e.ends_at||e.time_precision&&e.time_precision!=='exact')throw new AppError(422,'UNSCHEDULED','Takvim için kesin saat gerekli.')
  const {rows}=await db.query('select * from fn_calendar_conflicts($1,$2,$3,$4)',[user.id,e.starts_at,e.ends_at,body.id])
  const declared=new Set((preview.conflicts??[]).map((c:any)=>c.eventId))
  if((rows.length||preview.conflicts?.length)&&(!body.confirmed||rows.some(e=>!declared.has(e.event_id))))
   throw new AppError(409,'TIME_CONFLICT','Takvimde çakışma var. Eklemeden önce güncel uyarıyı onaylayın.',{conflicts:rows.length?rows:preview.conflicts})
  await db.query('insert into calendar_entries(user_id,event_id) values($1,$2) on conflict do nothing',[user.id,body.id])
 })
 res.status(201).json({id:body.id,transportUnknown:preview.transportUnknown??false})
})
activities.get('/me/notifications',async(req,res)=>{
 const user=authenticated(req),page=input(paging.extend({type:z.string().max(35).optional(),read:z.enum(['true','false']).optional()}),req.query)
 const {rows:[data]}=await transaction(pool,user,db=>db.query(`with filtered as (
 select * from notifications where user_id=$1 and ($2::text is null or type=$2) and
 ($3::boolean is null or (read_at is not null)=$3)
 ), selected as(select * from filtered order by created_at desc,id limit $4 offset $5)
 select (select count(*)::int from filtered) total,coalesce((select jsonb_agg(selected) from selected),'[]') items`,
 [user.id,page.type??null,page.read??null,page.pageSize,offset(page)]))
 res.json({...page,...data})
})
activities.patch('/me/notifications/:id',async(req,res)=>{
 const user=authenticated(req),id=input(uuid,req.params.id)
 const {read}=input(z.object({read:z.boolean()}),req.body)
 const {rows:[row]}=await transaction(pool,user,db=>db.query('update notifications set read_at=case when $2 then now() end where id=$1 returning *',[id,read]))
 if(!row)missing()
 res.json(row)
})
activities.post('/me/notifications/read-all',async(req,res)=>{
 const user=authenticated(req)
 await transaction(pool,user,db=>db.query('update notifications set read_at=now() where user_id=$1 and read_at is null',[user.id]))
 res.status(204).end()
})
activities.get('/me/history',async(req,res)=>{
 const user=authenticated(req),page=input(paging,req.query)
 const {rows:[data]}=await transaction(pool,user,db=>db.query(`with matched as (
 select e.*,h.attended_at,h.self_reported from attendance_history h join v_event_details e on e.id=h.event_id where h.user_id=$1
 ), picked as(select * from matched order by attended_at desc,id limit $2 offset $3)
 select (select count(*)::int from matched) total,coalesce((select jsonb_agg(picked) from picked),'[]') items`,[user.id,page.pageSize,offset(page)]))
 res.json({...page,...data,items:data.items.map(serializeEvent)})
})
activities.post('/me/history',async(req,res)=>{
 const user=authenticated(req)
 const {id,attendedAt}=input(z.object({id:uuid,attendedAt:instant}),req.body)
 if(+new Date(attendedAt)>Date.now())throw new AppError(422,'FUTURE_ATTENDANCE','Katılım tarihi gelecekte olamaz.')
 await transaction(pool,user,async db=>{
  if(!(await db.query('select id from v_event_details where id=$1',[id])).rowCount)missing()
  await db.query('insert into attendance_history(user_id,event_id,attended_at) values($1,$2,$3) on conflict do nothing',[user.id,id,attendedAt])
 })
 res.status(201).json({id,attendedAt})
})
activities.patch('/me/history/:id',async(req,res)=>{
 const user=authenticated(req),id=input(uuid,req.params.id)
 const {attendedAt}=input(z.object({attendedAt:instant}),req.body)
 if(+new Date(attendedAt)>Date.now())throw new AppError(422,'FUTURE_ATTENDANCE','Katılım tarihi gelecekte olamaz.')
 const {rowCount}=await transaction(pool,user,db=>db.query('update attendance_history set attended_at=$3 where user_id=$1 and event_id=$2',[user.id,id,attendedAt]))
 if(!rowCount)missing()
 res.json({id,attendedAt})
})
activities.delete('/me/history/:id',async(req,res)=>{
 const user=authenticated(req)
 await transaction(pool,user,db=>db.query('delete from attendance_history where user_id=$1 and event_id=$2',[user.id,input(uuid,req.params.id)]))
 res.status(204).end()
})
const checklist={
 requirement:{source:'event_requirements',table:'requirement_checklists',column:'requirement_id',label:'description'},
 document:{source:'event_documents',table:'document_checklists',column:'document_id',label:'name'},
} as const
activities.get('/me/checklists/:eventId',async(req,res)=>{
 const user=authenticated(req),id=input(uuid,req.params.eventId)
 const data=await transaction(pool,user,async db=>{
  const event=await citizenEvent(db,id,user.id)
  const statements=Object.entries(checklist).map(([kind,{source,table,column,label}])=>`
   select a.id,'${kind}' kind,a.${label} label,a.required,(b.user_id is not null) checked
   from ${source} a left join ${table} b on b.${column}=a.id and b.user_id=$2 where a.event_id=$1`)
  const {rows}=await db.query(statements.join(' union all ')+' order by kind,label,id',[id,user.id])
  return {event,items:rows}
 })
 res.json(data)
})
activities.patch('/me/checklists/:eventId/:kind/:id',async(req,res)=>{
 const user=authenticated(req),eventId=input(uuid,req.params.eventId),id=input(uuid,req.params.id)
 const kind=input(z.enum(['document','requirement']),req.params.kind),{checked}=input(z.object({checked:z.boolean()}),req.body)
 const {source,table,column}=checklist[kind]
 await transaction(pool,user,async db=>{
  await citizenEvent(db,eventId,user.id)
  if(!(await db.query(`select id from ${source} where id=$1 and event_id=$2`,[id,eventId])).rowCount)missing()
  await db.query(checked?`insert into ${table}(user_id,${column}) values($1,$2) on conflict do nothing`:
   `delete from ${table} where user_id=$1 and ${column}=$2`,[user.id,id])
 })
 res.json({id,kind,checked})
})
activities.post('/events/:id/report',async(req,res)=>{
 const user=authenticated(req),id=input(uuid,req.params.id)
 const {reason,description}=input(z.object({
  reason:z.enum(['wrong_date','wrong_place','invalid_link','outdated','misleading','other']),
  description:z.string().trim().max(1000).optional(),
 }),req.body)
 const result=await transaction(pool,user,async db=>{
  await citizenEvent(db,id,user.id)
  return (await db.query('insert into event_reports(event_id,user_id,reason,description) values($1,$2,$3,$4) returning id,status',
   [id,user.id,reason,description??null])).rows[0]
 })
 res.status(201).json(result)
})
const metricBody=z.object({sessionKey:uuid,exposureId:uuid.optional()})
for(const [route,metric] of Object.entries({impression:'impression',view:'view','apply-click':'apply_click'})){
 activities.post('/events/:id/'+route,async(req,res)=>{
  const current=actor(req),id=input(uuid,req.params.id),body=input(metricBody,req.body)
  const event=await transaction(pool,current,db=>citizenEvent(db,id,current?.id??null))
  let url:string|undefined
  if(metric==='apply_click') {
   if(!event.application_url||event.application_state==='closed')throw new AppError(422,'APPLICATION_UNAVAILABLE','Başvuru bağlantısı şu anda kullanılamıyor.')
   const {rows:[institution]}=await pool.query(`select i.official_url,i.demo,
     coalesce((select array_agg(hostname) from institution_application_hosts where institution_id=i.id),'{}') hosts
     from institutions i where i.id=$1 and i.active`,[event.institution_id])
   if(!institution)missing('Kurum bulunamadı.')
   if(institution.official_url){try{institution.hosts.push(new URL(institution.official_url).hostname)}catch{/* eski bağlantı geçersiz */}}
   url=checkedUrl(event.application_url,institution.hosts,institution.demo)
  }
  if(event.status!=='published')return res.json({exposureId:null})
  try {
   const session=hashed(body.sessionKey)
   const bucket=Math.floor(Date.now()/(metric==='apply_click'?60_000:300_000))
   const key=hashed([id,session,metric,bucket].join(':'))
   const {rows:[row]}=await transaction(pool,current,db=>db.query(`insert into event_metrics(event_id,metric_type,session_key,dedupe_key,exposure_id)
    values($1,$2,$3,$4,(select id from event_metrics where id=$5 and event_id=$1 and session_key=$3 and metric_type='impression'
     and occurred_at>=now()-interval '30 minutes')) on conflict do nothing returning id`,[id,metric,session,key,body.exposureId??null]))
   const exposure=metric==='impression'?(row?.id??(await pool.query('select id from event_metrics where dedupe_key=$1',[key])).rows[0]?.id):null
   return res.json({exposureId:exposure??null,...(url?{url,demo:event.demo}:{})})
  } catch(error) {
   if(!url)throw error
   res.json({url,demo:event.demo,metricRecorded:false})
  }
 })
}
