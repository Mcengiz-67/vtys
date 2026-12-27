import { Router } from 'express'
import type { Request } from 'express'
import { z } from 'zod'
import type { PoolClient } from 'pg'
import { transaction } from '../../../packages/data-access/src/db.ts'
import { actor,authenticated,input,instant,isoDate,minUnits,missing,offset,paging,pool,smallText,time,uuid } from './http.ts'

export const catalog=Router()
const money=z.coerce.number().int().min(0).max(999999999999)
const filters=paging.extend({
 q:z.string().trim().max(120).optional(),cityId:uuid.optional(),districtId:uuid.optional(),categoryId:uuid.optional(),
 from:isoDate.optional(),to:isoDate.optional(),localStart:time.optional(),localEnd:time.optional(),
 maxFeeMinor:money.optional(),maxDistanceKm:z.coerce.number().min(0).max(1000).optional(),
 latitude:z.coerce.number().min(-90).max(90).optional(), longitude:z.coerce.number().min(-180).max(180).optional(),
 eligibility:z.enum(['ELIGIBLE','INELIGIBLE','NEEDS_REVIEW']).optional(),
 environment:z.enum(['indoor','outdoor','unknown']).optional(),accessible:z.enum(['true','false']).optional(),
 sort:z.enum(['date','fee','new','distance']).default('date'),
})
export function serializeEvent(row:any) {
  const {fee,search_title,...event}=row
  void search_title
  const closed=event.status!=='published' || event.ends_at && +new Date(event.ends_at)<=Date.now() ||
    event.application_deadline && +new Date(event.application_deadline)<=Date.now()
  return {...event,fee_minor:minUnits(fee),lifecycle_state:event.status==='published'&&event.ends_at&&+new Date(event.ends_at)<=Date.now()?'past':event.status,application_state:closed?'closed':event.application_required==='no'?'not_required':
    event.application_required==='unknown'||!event.application_deadline?'unknown':'open'}
}
const boundsSchema=z.object({
  south:z.coerce.number().min(-90).max(90),north:z.coerce.number().min(-90).max(90),
  west:z.coerce.number().min(-180).max(180),east:z.coerce.number().min(-180).max(180),
}).refine(b=>b.south<=b.north && b.west<=b.east,'Harita sınırı geçersiz')
export async function listEvents(req:Request,geo=false,institutionId?:string) {
 const f=input(filters,req.query)
 const bounds=geo?input(boundsSchema,req.query):null
 const current=f.eligibility?authenticated(req):actor(req)
 const values:unknown[]=[]
 const param=(value:unknown)=>{values.push(value);return `$${values.length}`}
 const user=param(current?.id ?? null)
 const chosenDistrict=param(f.districtId??null)
 const chosenCity=param(f.cityId??null)
 const lat=param(f.latitude ?? null)
 const lon=param(f.longitude ?? null)
 const conditions=[`e.id in (select id from v_active_events)`]
 if(institutionId)conditions.push(`e.institution_id=${param(institutionId)}`)
 if(f.q) {
   const q=param(f.q.replace(/[\\%_]/g,'\\$&'))
   conditions.push(`(e.search_title like '%'||fn_search_text(${q})||'%' or fn_search_text(i.name) like '%'||fn_search_text(${q})||'%')`)
 }
 for(const [value,column] of [[f.cityId,'city_id'],[f.districtId,'district_id'],[f.categoryId,'category_id'],[f.environment,'environment']]) {
   if(value) conditions.push(`e.${column}=${param(value)}`)
 }
 if(f.from)conditions.push(`e.starts_at>=${param(f.from)}::date::timestamp at time zone 'Europe/Istanbul'`)
 if(f.to)conditions.push(`e.starts_at<(${param(f.to)}::date+1)::timestamp at time zone 'Europe/Istanbul'`)
 if(f.localStart)conditions.push(`e.time_precision is distinct from 'date' and (e.starts_at at time zone 'Europe/Istanbul')::time>=${param(f.localStart)}::time`)
 if(f.localEnd)conditions.push(`coalesce(e.time_precision,'exact')='exact' and (e.ends_at at time zone 'Europe/Istanbul')::time<=${param(f.localEnd)}::time`)
 if(f.maxFeeMinor!==undefined)conditions.push(`e.fee<=${param(f.maxFeeMinor/100)}`)
 if(f.accessible)conditions.push(f.accessible==='true'?`nullif(e.accessibility_info,'') is not null`:`nullif(e.accessibility_info,'') is null`)
 if(f.eligibility)conditions.push(`elig.status=${param(f.eligibility)}`)
 if(f.maxDistanceKm!==undefined)conditions.push(`distance.km<=${param(f.maxDistanceKm)}`)
 if(bounds)conditions.push(`map.lat between ${param(bounds.south)} and ${param(bounds.north)} and map.lon between ${param(bounds.west)} and ${param(bounds.east)}`)
 const sort={date:'starts_at asc nulls last',fee:'fee asc nulls last',new:'updated_at desc',distance:'distance_km asc nulls last'}[f.sort]
 const order=bounds&&!f.districtId?`area_order,${sort},id`:`${sort},id`
 const selectedLocation=bounds?`,jsonb_build_object('latitude',map.lat,'longitude',map.lon,'precision',map.precision,'label',map.label) map_location,
   row_number() over(partition by ${f.cityId?'e.district_id':'e.city_id'} order by e.starts_at asc nulls last,e.id) area_order`:''
 const limit=param(f.pageSize)
 const skip=param(offset(f))
 const result=await transaction(pool,current,async db=> (await db.query(`with matched as (
   select e.*,distance.km distance_km${selectedLocation} from v_event_details e join institutions i on i.id=e.institution_id
   left join user_profiles p on p.user_id=${user}::uuid
   left join districts d on d.id=p.district_id left join cities c on c.id=p.city_id
   left join districts chosen_district on chosen_district.id=${chosenDistrict}::uuid
   left join cities chosen_city on chosen_city.id=${chosenCity}::uuid
   ${bounds?`join cities locator_city on locator_city.id=e.city_id left join districts locator_district on locator_district.id=e.district_id
   cross join lateral (select pair.lat,pair.lon,pair.precision,pair.label from (values
     (1,e.latitude,e.longitude,'venue',coalesce(e.venue_name,e.district_name,e.city_name)),
     (2,locator_district.latitude,locator_district.longitude,'district',e.district_name),
     (3,locator_district.map_latitude,locator_district.map_longitude,'district',e.district_name),
     (4,locator_city.latitude,locator_city.longitude,'city',e.city_name)
   ) pair(priority,lat,lon,precision,label) where pair.lat is not null and pair.lon is not null order by pair.priority limit 1) map`:''}
   cross join lateral (select fn_distance_km(
    coalesce(${lat}::float8,d.latitude,c.latitude,chosen_district.latitude,chosen_city.latitude),
    coalesce(${lon}::float8,d.longitude,c.longitude,chosen_district.longitude,chosen_city.longitude),e.latitude,e.longitude) km) distance
   ${f.eligibility?`cross join lateral fn_event_eligibility(${user}::uuid,e.id) elig`:''}
   where ${conditions.join(' and ')}
 ), page_rows as (select * from matched order by ${order} limit ${limit} offset ${skip})
 select (select count(*)::int from matched) total,
 coalesce((select jsonb_agg(to_jsonb(page_rows) - 'area_order' order by ${order} ) from page_rows),'[]') items`,values)).rows[0])
 return {items:result.items.map(serializeEvent),page:f.page,pageSize:f.pageSize,total:result.total,
   ...(geo?{truncated:result.total>f.pageSize}:{})}
}
catalog.get('/events',async(req,res)=>res.json(await listEvents(req)))
catalog.get('/geo',async(req,res)=>res.json(await listEvents(req,true)))
catalog.get('/events/:id',async(req,res)=>{
  const id=input(uuid,req.params.id)
  const current=actor(req)
  const record=await transaction(pool,current,db=>citizenEvent(db,id,current?.id ?? null))
  res.json(record)
})
export async function citizenEvent(db:PoolClient,id:string,user:string|null) {
  const {rows:[row]}=await db.query(`select e.*,
    (select coalesce(jsonb_agg(to_jsonb(r) order by r.description),'[]') from event_requirements r where r.event_id=e.id) requirements,
    (select coalesce(jsonb_agg(to_jsonb(d) order by d.name),'[]') from event_documents d where d.event_id=e.id) documents
    from v_event_details e where id=$1 and (
      e.status='published' and (e.ends_at is null or e.ends_at>now()) or
      exists(select from favorites where user_id=$2 and event_id=e.id) or
      exists(select from calendar_entries where user_id=$2 and event_id=e.id) or
      exists(select from attendance_history where user_id=$2 and event_id=e.id) or
      exists(select from plan_items pi join plans pl on pl.id=pi.plan_id where pl.owner_id=$2 and pi.event_id=e.id))
  `,[id,user])
  if(!row)missing('İlan bulunamadı.')
  return serializeEvent(row)
}
catalog.get('/institutions/:id',async(req,res)=>{
  const {rows:[row]}=await pool.query('select id,name,city_id,official_url,verification_status,demo from institutions where id=$1 and active',[input(uuid,req.params.id)])
  if(!row)missing()
  res.json(row)
})
catalog.get('/institutions/:id/public-events',async(req,res)=>res.json(await listEvents(req,false,input(uuid,req.params.id))))
for(const name of ['cities','districts','categories','interests','venues'] as const) {
 catalog.get('/'+name,async(req,res)=>{
   const city=name==='districts' && req.query.cityId ? input(uuid,req.query.cityId):null
   const where=city?' where city_id=$1':name==='categories'?' where active':''
   const {rows}=await pool.query(`select * from ${name}${where} order by name,id`,city?[city]:[])
   res.json({items:rows})
 })
}
catalog.get('/places',async(req,res)=>{
 const city=input(uuid,req.query.cityId)
 const {rows}=await pool.query(`select p.*,v.name venue_name,v.latitude,v.longitude,i.city_id,
 coalesce((select jsonb_agg(to_jsonb(h) order by weekday,opens) from venue_hours h where h.venue_id=v.id),'[]') hours
 from places p join venues v on v.id=p.venue_id join districts i on i.id=v.district_id where i.city_id=$1 order by p.name,p.id`,[city])
 res.json({items:rows.map(({estimated_fee,...item})=>({...item,fee_minor:minUnits(estimated_fee)}))})
})

const profileSchema=z.object({display_name:smallText.optional()}).strict()
const prefs=z.object({
 age_min:z.number().int().min(0).max(120).nullable(),age_max:z.number().int().min(0).max(120).nullable(),
 city_id:uuid.nullable(),district_id:uuid.nullable(),occupation:smallText.nullable(),education:smallText.nullable(),
 budget_minor:money.nullable(),max_distance_km:z.number().min(0).max(1000).nullable(),
 accessibility:z.string().trim().max(320).nullable(),onboarding_done:z.boolean(),availability_declared:z.boolean(),free_first:z.boolean(),
 categories:z.array(uuid).max(100),interests:z.array(uuid).max(100),
 availability:z.array(z.object({weekday:z.number().int().min(1).max(7),local_start:time,local_end:time})).max(60),
 initialGoals:z.array(smallText).max(10),
}).partial().strict()
export async function prefsRead(db:PoolClient,user:string) {
 const {rows:[p]}=await db.query(`select p.*,
 coalesce((select array_agg(interest_id order by interest_id) from user_interests where user_id=$1),'{}') interests,
 coalesce((select array_agg(category_id order by category_id) from user_categories where user_id=$1),'{}') categories,
 coalesce((select jsonb_agg(jsonb_build_object('weekday',weekday,'local_start',local_start,'local_end',local_end) order by weekday,local_start) from user_availability where user_id=$1),'[]') availability
 from user_profiles p where p.user_id=$1`,[user])
 if(!p)missing('Profil bulunamadı.')
 const {budget,max_distance_km,...rest}=p
 return {...rest,budget_minor:minUnits(budget),max_distance_km:max_distance_km===null?null:Number(max_distance_km)}
}
catalog.get(['/me/profile','/me/preferences'],async(req,res)=>{
 const user=authenticated(req)
 res.json(await transaction(pool,user,db=>prefsRead(db,user.id)))
})
catalog.patch('/me/profile',async(req,res)=>{
 const user=authenticated(req)
 const values=input(profileSchema,req.body)
 res.json(await transaction(pool,user,async db=>{
  if(values.display_name)await db.query('update user_profiles set display_name=$1 where user_id=$2',[values.display_name,user.id])
  return prefsRead(db,user.id)
 }))
})
catalog.patch('/me/preferences',async(req,res)=>{
 const user=authenticated(req)
 const {categories,interests,availability,initialGoals,budget_minor,...fields}=input(prefs,req.body)
 const mapped={...fields,...(budget_minor!==undefined?{budget:budget_minor===null?null:budget_minor/100}:{})}
 res.json(await transaction(pool,user,async db=>{
  const updates=Object.entries(mapped)
  if(updates.length)await db.query(`update user_profiles set ${updates.map(([key],i)=>`${key}=$${i+2}`).join(',')} where user_id=$1`,
    [user.id,...updates.map(([,value])=>value)])
  for(const [ids,table,col] of [[categories,'user_categories','category_id'],[interests,'user_interests','interest_id']] as const) {
   if(!ids)continue
   await db.query(`delete from ${table} where user_id=$1`,[user.id])
   await db.query(`insert into ${table}(user_id,${col}) select $1,unnest($2::uuid[]) on conflict do nothing`,[user.id,ids])
  }
  if(availability) {
   await db.query('delete from user_availability where user_id=$1',[user.id])
   await db.query(`insert into user_availability(user_id,weekday,local_start,local_end)
     select $1,weekday,local_start,local_end from jsonb_to_recordset($2) as x(weekday smallint,local_start time,local_end time) on conflict do nothing`,
     [user.id,JSON.stringify(availability)])
  }
  if(initialGoals?.length)await db.query(`insert into goals(user_id,title)
    select $1,g from unnest($2::text[]) g where not exists(select from goals where user_id=$1 and title=g)`,[user.id,[...new Set(initialGoals)]])
  return prefsRead(db,user.id)
 }))
})
export { money,instant }
