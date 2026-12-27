import { Router } from 'express'
import { z } from 'zod'
import { AppError } from '../../../packages/domain/src/runtime.ts'
import { planRequest } from '../../../packages/domain/src/plans.ts'
import { bookingState } from '../../../packages/data-access/src/booking.ts'
import { transaction } from '../../../packages/data-access/src/db.ts'
import type { Actor } from '../../../packages/data-access/src/db.ts'
import { authenticated,input,missing,offset,paging,pool,uuid } from './http.ts'
import { rpc } from './recommendations.ts'

export const planRoutes=Router()
function validateRaw(raw:unknown){return input(planRequest,raw)}
planRoutes.post('/plans/generate',async(req,res)=>{
 const current=authenticated(req),body=validateRaw(req.body)
 const method=body.kind==='activity'?'generateActivityPlan':'generateTravelPlan'
 const result=await rpc(current,body.items.length?'validatePlan':method,body)
 const {calendarStamp,...output}=result
 void calendarStamp
 res.json(output)
})
async function save(user:Actor,raw:unknown,id?:string,version?:number){
 const settings=validateRaw(raw)
 if(!settings.items.length)throw new AppError(422,'EMPTY_PLAN','Kaydetmek için en az bir durak seçin.')
 const result=await rpc(user,'validatePlan',settings)
 if(result.transportUnknown&&!settings.acceptUnknown)throw new AppError(409,'UNKNOWN_TRANSPORT','Ulaşım belirsizliğini onaylayın.')
 return transaction(pool,user,async db=>{
  if(settings.groupId){
   const {rows:[group]}=await db.query('select sana_lock_group_calendars($1) version',[settings.groupId])
   if(group.version!==result.groupVersion)throw new AppError(409,'GROUP_CHANGED','Grup onayları değişti. Planı yeniden doğrulayın.')
  }else{
   await db.query('select pg_advisory_xact_lock(hashtextextended($1,1))',[user.id])
  }
  const eventIds=result.items.flatMap((x:any)=>x.eventId?[x.eventId]:[])
  const {rows:events}=await db.query('select * from sana_lock_plan_events($1::uuid[])',[eventIds])
  if(eventIds.length!==events.length||events.some(e=>!result.items.some((x:any)=>x.eventId===e.id&&x.eventVersion===e.version&&x.feeMinor===Math.round(Number(e.fee)*100)&&e.status==='published')))
   throw new AppError(409,'EVENT_CHANGED','İlan değişti. Planı yeniden doğrulayın.')
  const calendar=await bookingState(db,user.id,settings)
  if(calendar.stamp!==result.calendarStamp)throw new AppError(409,'CALENDAR_CHANGED','Takvim değişti. Planı yeniden doğrulayın.')
  const options={...settings,items:undefined,route:result.route,routeSegments:result.routeSegments,warnings:result.warnings}
  const values=[user.id,settings.groupId??null,settings.cityId,settings.kind,settings.startDate,settings.endDate,
   settings.localStart,settings.localEnd,settings.budgetMinor/100,settings.budgetScope,settings.transportMode,
   result.knownTotalMinor/100,Boolean(result.transportUnknown),JSON.stringify(options)]
  const {rows:[record]}=id?await db.query(`update plans set group_id=$2,city_id=$3,kind=$4,start_date=$5,end_date=$6,local_start=$7,local_end=$8,
   budget=$9,budget_scope=$10,transport_mode=$11,known_total=$12,transport_unknown=$13,options=$14,version=version+1
   where id=$15 and owner_id=$1 and version=$16 returning id,version`,[...values,id,version]):
   await db.query(`insert into plans(owner_id,group_id,city_id,kind,start_date,end_date,local_start,local_end,budget,budget_scope,transport_mode,
   known_total,transport_unknown,options) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) returning id,version`,values)
  if(!record)throw new AppError(409,'STALE_PLAN','Plan kaydı değişti veya düzenleme yetkisi yok.')
  await db.query('delete from plan_items where plan_id=$1',[record.id])
  await db.query(`insert into plan_items(plan_id,event_id,place_id,sequence,starts_at,ends_at,event_version,fee,travel_seconds,travel_cost)
   select $1,v."eventId",v."placeId",v.seq,v."startsAt",v."endsAt",v."eventVersion",v."feeMinor"/100.0,v."travelSeconds",v."travelCostMinor"/100.0
   from jsonb_to_recordset($2) v("eventId" uuid,"placeId" uuid,seq int,"startsAt" timestamptz,"endsAt" timestamptz,
    "eventVersion" int,"feeMinor" bigint,"travelSeconds" int,"travelCostMinor" bigint)`,
   [record.id,JSON.stringify(result.items.map((x:any,seq:number)=>({...x,seq})))])
  const {calendarStamp,...output}=result
  void calendarStamp
  return {...record,...output}
 })
}
planRoutes.post('/plans',async(req,res)=>res.status(201).json(await save(authenticated(req),req.body)))
planRoutes.patch('/plans/:id',async(req,res)=>{
 const {expectedVersion,...plan}=input(z.object({expectedVersion:z.number().int().positive()}).passthrough(),req.body)
 res.json(await save(authenticated(req),plan,input(uuid,req.params.id),expectedVersion))
})
planRoutes.get('/plans',async(req,res)=>{
 const user=authenticated(req),page=input(paging,req.query)
 const {rows:[result]}=await transaction(pool,user,db=>db.query(`with matched as (
  select p.id,p.owner_id,p.kind,p.start_date,p.end_date,p.known_total,p.transport_unknown,p.version,c.name city_name
  from plans p join cities c on c.id=p.city_id
 ), picked as(select * from matched order by start_date desc,id limit $1 offset $2)
 select (select count(*)::int from matched) total,coalesce((select jsonb_agg(picked) from picked),'[]') items`,[page.pageSize,offset(page)]))
 res.json({...result,...page})
})
planRoutes.get('/plans/:id',async(req,res)=>{
 const user=authenticated(req)
 const record=await transaction(pool,user,async db=>{
  const {rows:[p]}=await db.query('select * from plans where id=$1',[input(uuid,req.params.id)])
  if(!p)missing()
  const {rows:items}=await db.query(`select i.event_id "eventId",i.place_id "placeId",i.starts_at "startsAt",i.ends_at "endsAt",
   (i.fee*100)::bigint "feeMinor",i.travel_seconds "travelSeconds",(i.travel_cost*100)::bigint "travelCostMinor",
   coalesce(e.title,s.name) title,coalesce(e.demo,s.demo) demo,coalesce(e.latitude,w.latitude) latitude,
   coalesce(e.longitude,w.longitude) longitude,coalesce(e.venue_name,w.name) "venueName", e.id is not null and e.version<>i.event_version changed
   from plan_items i left join v_event_details e on e.id=i.event_id left join places s on s.id=i.place_id
   left join venues w on w.id=s.venue_id
   where i.plan_id=$1 order by i.sequence`,[p.id])
  return {id:p.id,ownerId:p.owner_id,version:p.version,settings:p.options,items:items.map(i=>({...i,
   point:i.latitude==null?undefined:{latitude:i.latitude,longitude:i.longitude}})),
   knownTotalMinor:Math.round(Number(p.known_total)*100),transportUnknown:p.transport_unknown,
   route:p.options?.route??[],routeSegments:p.options?.routeSegments??[],warnings:p.options?.warnings??[]}
 })
 res.json(record)
})
planRoutes.delete('/plans/:id',async(req,res)=>{
 const user=authenticated(req),id=input(uuid,req.params.id)
 const result=await transaction(pool,user,db=>db.query('delete from plans where id=$1 and owner_id=$2',[id,user.id]))
 if(!result.rowCount)missing()
 res.status(204).end()
})
