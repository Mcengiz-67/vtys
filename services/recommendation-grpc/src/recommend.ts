import type { PoolClient } from 'pg'
import { AppError } from '../../../packages/domain/src/runtime.ts'
import { algorithmVersion,available,budgetFit,preferenceStatus,score } from '../../../packages/domain/src/score.ts'
import type { Factors } from '../../../packages/domain/src/score.ts'
import { eventWeather } from '../../../packages/integrations/src/providers.ts'

export async function profile(db:PoolClient,id:string) {
 const {rows:[value]}=await db.query(`select p.*,
   coalesce(d.latitude,city.latitude) origin_lat,coalesce(d.longitude,city.longitude) origin_lon,
   (select array_agg(category_id) from user_categories where user_id=$1) categories,
   (select array_agg(interest_id) from user_interests where user_id=$1) interests,
   (select array_agg(gc.category_id) from goals g join goal_categories gc on gc.goal_id=g.id where g.user_id=$1 and g.status='active') goals,
   (select array_agg(e.category_id) from attendance_history h join events e on e.id=h.event_id where h.user_id=$1) history,
   case when p.availability_declared then coalesce((select jsonb_agg(to_jsonb(a)) from user_availability a where user_id=$1),'[]') end availability
   from user_profiles p left join districts d on p.district_id=d.id left join cities city on p.city_id=city.id where p.user_id=$1`,[id])
 return value
}
const projection=`select e.*,elig.status eligibility_status,elig.reasons eligibility_reasons,
 (select array_agg(interest_id) from event_interests ei where ei.event_id=e.id) interests,
 fn_distance_km($2,$3,e.latitude,e.longitude) distance
 from v_event_details e cross join lateral fn_event_eligibility($1,e.id) elig`
export async function candidates(db:PoolClient,id:string,p:any,city:string|null,category:string|null,fee:number|null,from?:string,to?:string,
 planCategories?:string[]) {
 const {rows}=await db.query(projection+`
 where e.status='published' and (e.ends_at is null or e.ends_at>now()) and (e.starts_at is null or e.starts_at>now())
 and (e.application_deadline is null or e.application_deadline>now() or e.application_required='no')
 and ($4::uuid is null or e.city_id=$4) and ($5::uuid is null or e.category_id=$5)
 and ($6::numeric is null or e.fee<=$6)
 and ($7::timestamptz is null or e.starts_at>=$7)
 and ($8::timestamptz is null or case when $9::uuid[] is null then e.ends_at<=$8 else e.starts_at<$8 end)
 and ($9::uuid[] is null or cardinality($9)=0 or e.category_id=any($9))
 order by case when $9::uuid[] is not null then case coalesce(e.time_precision,'exact') when 'exact' then 0 when 'start' then 1 else 2 end end,
   e.starts_at nulls last,e.id limit 500`,[id,p?.origin_lat??null,p?.origin_lon??null,city,category,fee,from??null,to??null,planCategories??null])
 return rows
}
export async function one(db:PoolClient,id:string,p:any,event:string) {
 const {rows:[row]}=await db.query(projection+' where e.id=$4',[id,p?.origin_lat??null,p?.origin_lon??null,event])
 if(!row)throw new AppError(404,'NOT_FOUND','İlan bulunamadı.')
 return row
}
const minor=(fee:any)=>fee==null?null:Math.round(Number(fee)*100)
export function applicationState(e:any) {
 if(e.status!=='published'||e.ends_at&&+new Date(e.ends_at)<=Date.now()||e.application_required!=='no'&&e.application_deadline&&+new Date(e.application_deadline)<=Date.now())return 'closed'
 if(e.application_required==='no')return 'not_required'
 return e.application_required==='unknown'||!e.application_deadline?'unknown':'open'
}
export function candidate(e:any,p:any,weather?:{value?:number;state:string}) {
 const fee=minor(e.fee),budget=minor(p?.budget),distance=e.distance as number|null,maxDistance=p?.max_distance_km==null?null:Number(p.max_distance_km)
 const factors:Factors={}
 const interestMatch=p?.interests?.some((id:string)=>e.interests?.includes(id))
 const categoryMatch=p?.categories?.includes(e.category_id)
 if(p?.categories?.length||p?.interests?.length)factors.interest=interestMatch&&categoryMatch?1:(interestMatch||categoryMatch)?0.75:0
 if(p?.goals?.length)factors.goal=Number(p.goals.includes(e.category_id))
 if(p?.history?.length)factors.history=Number(p.history.includes(e.category_id))
 if(distance!==null&&maxDistance!==null)factors.distance=maxDistance===0?Number(distance===0):Math.max(0,1-distance/maxDistance)
 const b=budgetFit(fee,budget,p?.free_first)
 if(b!==undefined)factors.budget=b
 const time=available(p?.availability,e.starts_at,e.ends_at)
 if(time!==undefined)factors.time=time
 if(weather?.value!==undefined)factors.weather=weather.value
 const mismatch=fee!==null&&budget!==null&&fee>budget||distance!==null&&maxDistance!==null&&distance>maxDistance||time===0
 const uncertain=fee===null||budget===null||distance===null||maxDistance===null||time===undefined
 const reasons=[]
 if(fee!==null&&budget!==null&&fee>budget)reasons.push('Ücret kişisel bütçenizi aşıyor')
 if(distance!==null&&maxDistance!==null&&distance>maxDistance)reasons.push('Mesafe tercihinizi aşıyor')
 if(time===0)reasons.push('Müsaitlik aralığınızın dışında')
 const scored=score(factors)
 return {eventId:e.id,title:e.title,startsAt:e.starts_at?.toISOString(),institutionName:e.institution_name,
  categoryName:e.category_name,...(fee!==null?{feeMinor:fee}:{}),...(distance!==null?{distanceKm:distance}:{}),
  eligibility:{status:e.eligibility_status,reasons:e.eligibility_reasons},...scored,
  reasons:[...reasons,...scored.reasons,...(scored.score===undefined?['Kişiselleştirme için veri yetersiz']:[])],
  demo:e.demo,preferenceStatus:preferenceStatus(mismatch,uncertain),applicationState:applicationState(e),weatherState:weather?.state??'unknown',
  timePrecision:e.time_precision??(e.ends_at?'exact':e.starts_at?'start':undefined)}
}
type Candidate=ReturnType<typeof candidate>
export function splitCandidates(rows:Candidate[],limit=20,alternative=false) {
 const order=(a:Candidate,b:Candidate)=>(b.score??-1)-(a.score??-1)||(a.startsAt??'9999').localeCompare(b.startsAt??'9999')||a.eventId.localeCompare(b.eventId)
 const allowed=rows.filter(x=>x.eligibility.status!=='INELIGIBLE'&&(!alternative||x.preferenceStatus!=='mismatch'))
 const primary=(x:Candidate)=>x.eligibility.status==='ELIGIBLE'&&(!alternative||x.preferenceStatus==='match')
 return {items:allowed.filter(primary).sort(order).slice(0,limit),review:allowed.filter(x=>!primary(x)).sort(order).slice(0,limit),algorithmVersion}
}
export async function recommendations(db:PoolClient,id:string,args:any) {
 const p=await profile(db,id)
 const rows=await candidates(db,id,p,args.cityId||p?.city_id||null,args.categoryId||null,args.maxFeeMinor==null?null:args.maxFeeMinor/100)
 const weather=await eventWeather(db,rows)
 return splitCandidates(rows.map(e=>candidate(e,p,weather.get(e.id))),Math.min(100,args.limit||20))
}
export async function alternatives(db:PoolClient,id:string,event:string) {
 const p=await profile(db,id)
 const source=await one(db,id,p,event)
 const rows=await candidates(db,id,p,source.city_id,source.category_id,null)
 const nearby=rows.filter(e=>e.id!==source.id&&(!e.starts_at||!source.starts_at||
  Math.abs(+e.starts_at-+source.starts_at)<=30*86400000))
 return splitCandidates(nearby.map(e=>candidate(e,p)),12,true)
}
export async function eventScore(db:PoolClient,id:string,event:string) {
 const p=await profile(db,id)
 return candidate(await one(db,id,p,event),p)
}
