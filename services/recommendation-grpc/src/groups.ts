import type { PoolClient } from 'pg'
import { AppError } from '../../../packages/domain/src/runtime.ts'
import { available,groupScore } from '../../../packages/domain/src/score.ts'
import { candidate,candidates,profile,splitCandidates } from './recommend.ts'
import { eventWeather } from '../../../packages/integrations/src/providers.ts'

export async function groupData(db:PoolClient,id:string){
 const {rows:[{payload}]}=await db.query('select sana_group_inputs($1) payload',[id])
 if(!payload?.members?.length)throw new AppError(409,'GROUP_NOT_READY','Onaylı katılımcı bilgisi gerekli.')
 return payload as {members:any[];version:number}
}
export async function scoredForGroup(db:PoolClient,id:string,rows:any[],members:any[]){
 const {rows:rules}=await db.query(`select r.*,fn_distance_km(p.lat,p.lon,e.latitude,e.longitude) distance
 from sana_group_event_rules($1,$2::uuid[]) r join v_event_details e on e.id=r.event_id
 join jsonb_to_recordset($3) p(id uuid,lat float8,lon float8) on p.id=r.user_id`,
 [id,rows.map(e=>e.id),JSON.stringify(members.map(m=>({id:m.user_id,lat:m.origin_lat,lon:m.origin_lon})))])
 const byEvent=new Map<string,Map<string,any>>()
 for(const rule of rules) {
  if(!byEvent.has(rule.event_id))byEvent.set(rule.event_id,new Map())
  byEvent.get(rule.event_id)?.set(rule.user_id,rule)
 }
 const weather=await eventWeather(db,rows)
 return rows.flatMap(e=>{
  const list=byEvent.get(e.id)
  if(!list||list.size!==members.length)return []
  if([...list.values()].some(r=>r.status==='INELIGIBLE'||r.busy))return []
  const scores=members.map(m=>candidate({...e,distance:list.get(m.user_id).distance,eligibility_status:list.get(m.user_id).status},m,weather.get(e.id)))
  if(scores.some(s=>s.preferenceStatus==='mismatch'))return []
  const unknown=scores.some((s,i)=>s.eligibility.status==='NEEDS_REVIEW'||s.preferenceStatus==='unknown'||
    available(members[i].availability,e.starts_at,e.ends_at)===undefined)
  const common=scores.reduce((a,s)=>a.filter(reason=>s.reasons.includes(reason)),scores[0].reasons)
  const summary={...scores[0],eligibility:{status:unknown?'NEEDS_REVIEW':'ELIGIBLE',reasons:unknown?['Ortak zaman veya koşul bilgisi eksik.']:[]},
   score:groupScore(scores.flatMap(s=>s.score===undefined?[]:[s.score])),reasons:common,unknown:[],
   breakdown:{},distanceKm:undefined,preferenceStatus:unknown?'unknown':'match'}
  return [summary]
 })
}
export async function groupRecommendations(db:PoolClient,actor:string,group:string,city?:string){
 const {members}=await groupData(db,group)
 const p=await profile(db,actor)
 const rows=await candidates(db,actor,p,city||p?.city_id||null,null,null)
 return splitCandidates(await scoredForGroup(db,group,rows,members),35)
}
