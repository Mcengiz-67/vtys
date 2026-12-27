import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash,randomUUID } from 'node:crypto'
import { createClientAsync } from 'soap'
import { signActor } from '../../packages/domain/src/runtime.ts'
import { database } from '../../packages/data-access/src/db.ts'

const base=process.env.TEST_API_BASE??'http://127.0.0.1:4000/api/v1'
const origin=process.env.WEB_ORIGIN??'http://localhost:5173'
const password=process.env.DEMO_PASSWORD!
const soapBase=process.env.INSTITUTION_URL??'http://127.0.0.1:4001/soap'
const id=(kind:string,n:number)=>createHash('md5').update(`sana-demo:${kind}:${n}`).digest('hex')
 .replace(/^(........)(....)(....)(....)(............)$/,'$1-$2-$3-$4-$5')
async function request(path:string,{method='GET',token='',cookie='',body}:{
 method?:string;token?:string;cookie?:string;body?:unknown
}={}){
 const response=await fetch(base+path,{method,headers:{
  Origin:origin,...(token?{Authorization:'Bearer '+token}:{}),...(cookie?{Cookie:cookie}:{}),
  ...(body===undefined?{}:{'Content-Type':'application/json'}),
 },...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(14000)})
 return {status:response.status,data:response.status===204?null:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]}
}
async function login(email:string){
 const r=await request('/auth/login',{method:'POST',body:{email,password}})
 assert.equal(r.status,200,JSON.stringify(r.data))
 return {token:r.data.accessToken as string,cookie:r.cookie,user:r.data.user}
}
test('REST kayıt, refresh rotation ve tekrar, kişisel izolasyon, arama ve sayfalama',async()=>{
 const user=await request('/auth/register',{method:'POST',body:{email:`verify-${randomUUID()}@example.org`,displayName:'Test Vatandaşı',password}})
 assert.equal(user.status,201,JSON.stringify(user.data))
 assert.match(user.cookie??'',/^sana_refresh=/)
 const first=await request('/auth/refresh',{method:'POST',cookie:user.cookie})
 assert.equal(first.status,200)
 assert.notEqual(first.cookie,user.cookie)
 const reused=await request('/auth/refresh',{method:'POST',cookie:user.cookie})
 assert.equal(reused.status,401)
 const familyRevoked=await request('/auth/refresh',{method:'POST',cookie:first.cookie})
 assert.equal(familyRevoked.status,401)
 const token=first.data.accessToken
 assert.equal((await request('/me/preferences',{method:'PATCH',token,body:{age_min:15,age_max:17,budget_minor:0}})).status,200)
 assert.equal((await request('/admin/users',{token})).status,403)
 assert.equal((await request('/not-found')).status,404)
 assert.equal((await request('/events?pageSize=101')).status,422)
 assert.equal((await request('/me/favorites')).status,401)
 const found=await request('/events?q=YAZILIM&pageSize=1')
 assert.equal(found.status,200,JSON.stringify(found.data))
 assert.equal(found.data.items.length,1)
 assert.ok(found.data.total>=found.data.items.length)
 const other=await login('ahmet@example.org')
 assert.notEqual((await request('/me/preferences',{token:other.token})).data.age_min,15)
 assert.equal((await request('/auth/logout',{method:'POST',cookie:other.cookie})).status,204)
})
test('SOAP WSDL ve gerçek XML yaşam döngüsü, sürüm ve kurum sınırı',async()=>{
 const client=await createClientAsync(soapBase+'?wsdl',{endpoint:soapBase})
 const user=await login('kurum1@example.org'), other=await login('kurum2@example.org')
 const token=user.token
 const iid=id('inst',1)
 const args={institutionId:iid}
 const create=await request('/institutions/'+iid+'/events',{method:'POST',token,body:{
  title:'Demo SOAP doğrulaması '+randomUUID(),description:'Kurgusal entegrasyon testi.',
  cityId:id('city',1),categoryId:id('category',1),requirementsStatus:'complete',applicationRequired:'no',
  documents:[{name:'Demo belge',required:true}],
 }})
 assert.equal(create.status,201,JSON.stringify(create.data))
 const eventId=create.data.id
 const endpoint='/institutions/'+iid+'/events/'+eventId
 const publish=await request(endpoint+'/publish',{method:'POST',token,body:{expectedVersion:1}})
 assert.equal(publish.status,200,JSON.stringify(publish.data));assert.equal(publish.data.status,'published')
 const failed=await request(endpoint,{method:'PATCH',token,body:{expectedVersion:1,payload:{description:'Eski sürüm'}}})
 assert.equal(failed.status,409,JSON.stringify(failed.data))
 const updated=await request(endpoint,{method:'PATCH',token,body:{expectedVersion:2,payload:{description:'Güncel demo açıklama.'}}})
 assert.equal(updated.status,200,JSON.stringify(updated.data))
 assert.equal((await request('/institutions/'+iid+'/events',{token:other.token})).status,403)
 const canceled=await request(endpoint+'/cancel',{method:'POST',token,body:{expectedVersion:3,reason:'Demo doğrulaması'}})
 assert.equal(canceled.status,200,JSON.stringify(canceled.data));assert.equal(canceled.data.status,'cancelled')
 const archived=await request(endpoint+'/archive',{method:'POST',token,body:{expectedVersion:4}})
 assert.equal(archived.status,200,JSON.stringify(archived.data));assert.equal(archived.data.status,'archived')
 const auth='Bearer '+signActor(user.user,'sana-institution','INSTITUTION_SECRET')
 const [listed,xml]=await client.ListInstitutionEventsAsync({...args,page:1,pageSize:5},{timeout:3000},{Authorization:auth})
 assert.ok(listed.items.some((e:any)=>e.id===eventId));assert.match(xml,/Envelope/);assert.match(xml,/ListInstitutionEventsResponse/)
 console.log({soap:'HTTP SOAP XML',operations:['create','publish','update','cancel','archive','list'],faults:[409,403]})
})
test('gRPC öneri, uygunluk, filtre, grup gizliliği ve plan',async()=>{
 const [a,b,c]=await Promise.all(['ahmet','deniz','ece'].map(x=>login(x+'@example.org')))
 const id4=id('event',4),unknown=id('event',7)
 const e=(who:{token:string},event:string)=>request('/events/'+event+'/eligibility',{token:who.token})
 assert.equal((await e(a,id4)).data.status,'ELIGIBLE')
 assert.equal((await e(b,id4)).data.status,'INELIGIBLE')
 assert.equal((await e(a,unknown)).data.status,'NEEDS_REVIEW')
 const alternatives=await request('/events/'+id4+'/alternatives',{token:b.token})
 assert.equal(alternatives.status,200,JSON.stringify(alternatives.data))
 assert.ok([...alternatives.data.items,...alternatives.data.review].some((candidate:any)=>candidate.eventId===id('event',5)))
 const recs=await Promise.all([a,b].map(who=>request('/recommendations?cityId='+id('city',1),{token:who.token})))
 for(const r of recs){assert.equal(r.status,200,JSON.stringify(r.data));assert.ok(r.data.items.length)}
 assert.notDeepEqual(recs[0].data.items.map((e:any)=>e.eventId),recs[1].data.items.map((e:any)=>e.eventId))
 const per=await request('/events?cityId='+id('city',1)+'&eligibility=INELIGIBLE&pageSize=1',{token:b.token})
 assert.equal(per.status,200,JSON.stringify(per.data));assert.ok(per.data.total>=1)
 const group=await request('/groups',{method:'POST',token:a.token,body:{title:'Entegrasyon grubu'}})
 assert.equal(group.status,201,JSON.stringify(group.data))
 const url='/groups/'+group.data.id
 const invite=await request(url+'/invite',{method:'POST',token:a.token})
 assert.equal(invite.status,201,JSON.stringify(invite.data))
 assert.equal((await request('/groups/join',{method:'POST',token:b.token,body:{token:invite.data.token}})).status,201)
 assert.equal((await request('/groups/join',{method:'POST',token:c.token,body:{token:invite.data.token}})).status,409)
 assert.equal((await request(url+'/recommendations',{token:c.token})).status,403)
 for(const member of [a,b])assert.equal((await request(url+'/consent',{method:'POST',token:member.token,body:{consent:true}})).status,200)
 const groupRec=await request(url+'/recommendations',{token:a.token})
 assert.equal(groupRec.status,200,JSON.stringify(groupRec.data))
 assert.ok(!JSON.stringify(groupRec.data).includes(b.user.id))
 assert.equal((await request(url+'/leave',{method:'POST',token:b.token})).status,200)
 assert.equal((await request(url+'/recommendations',{token:b.token})).status,403)
 const start=new Date(Date.now()+86400000).toISOString().slice(0,10)
 const payload={kind:'activity',cityId:id('city',1),startDate:start,endDate:start,localStart:'09:00',localEnd:'20:00',
  budgetMinor:50000,budgetScope:'daily',transportMode:'foot'}
 const plan=await request('/plans/generate',{method:'POST',token:a.token,body:payload})
 assert.equal(plan.status,200,JSON.stringify(plan.data))
 assert.ok(plan.data.knownTotalMinor<=payload.budgetMinor)
 assert.ok(plan.data.items.length)
 const weekEnd=new Date(+new Date(start)+6*86400000).toISOString().slice(0,10)
 const week=await request('/plans/generate',{method:'POST',token:a.token,body:{...payload,endDate:weekEnd,budgetScope:'period'}})
 assert.equal(week.status,200,JSON.stringify(week.data));assert.ok(week.data.items.length)
 assert.ok(week.data.knownTotalMinor<=payload.budgetMinor)
 const body={...payload,acceptUnknown:true,items:plan.data.items.map((s:any)=>({
  ...(s.eventId?{eventId:s.eventId}:{placeId:s.placeId}),startsAt:s.startsAt,endsAt:s.endsAt,
 }))}
 const saved=await request('/plans',{method:'POST',token:a.token,body})
 assert.equal(saved.status,201,JSON.stringify(saved.data))
 const planUrl='/plans/'+saved.data.id
 assert.equal((await request(planUrl,{token:b.token})).status,404)
 assert.equal((await request(planUrl,{method:'PATCH',token:a.token,body:{...body,expectedVersion:1}})).status,200)
 assert.equal((await request(planUrl,{method:'DELETE',token:a.token})).status,204)
 console.log({grpc:'protobuf',eligible:'ELIGIBLE',ageBoundary:'INELIGIBLE',manualReview:'NEEDS_REVIEW',group:'consent and privacy',plan:'generated, saved, updated',weather:recs[0].data.items.some((e:any)=>e.weatherState==='available')})
})
test('Favori, belge, başvuru ve metrik, takvim, rapor ve harita',async()=>{
 const a=await login('ahmet@example.org'),b=await login('deniz@example.org'),manager=await login('admin@example.org')
 const event=id('event',1),doc=id('document',1),institution=id('inst',1)
 for(let attempt=0;attempt<2;attempt++)assert.equal((await request('/me/favorites',{method:'POST',token:a.token,body:{id:event}})).status,201)
 const favorites=await request('/me/favorites',{token:a.token})
 assert.equal(favorites.data.items.filter((item:any)=>item.id===event).length,1)
 const checklist='/me/checklists/'+event
 assert.equal((await request(checklist+'/document/'+doc,{method:'PATCH',token:a.token,body:{checked:true}})).status,200)
 assert.equal((await request(checklist,{token:b.token})).data.items[0].checked,false)
 assert.equal((await request('/me/calendar/preview',{method:'POST',token:a.token,body:{id:event}})).status,200)
 assert.equal((await request('/me/calendar',{method:'POST',token:a.token,body:{id:event,confirmed:true}})).status,201)
 const sessionKey=randomUUID()
 const impression=await request('/events/'+event+'/impression',{method:'POST',body:{sessionKey}})
 assert.ok(impression.data.exposureId,JSON.stringify(impression.data))
 const apply=await request('/events/'+event+'/apply-click',{method:'POST',body:{sessionKey,exposureId:impression.data.exposureId}})
 assert.equal(apply.status,200,JSON.stringify(apply.data));assert.equal(apply.data.url,'https://example.org/')
 const report=await request('/events/'+event+'/report',{method:'POST',token:a.token,body:{reason:'outdated',description:'Kurgusal test'}})
 assert.equal(report.status,201,JSON.stringify(report.data))
 assert.equal((await request('/admin/reports/'+report.data.id,{method:'PATCH',token:manager.token,body:{status:'resolved'}})).status,200)
 const pins=await request('/geo?south=38&north=39&west=27&east=28&cityId='+id('city',1))
 assert.equal(pins.status,200,JSON.stringify(pins.data));assert.ok(pins.data.items.length)
 const db=database('DATABASE_MIGRATION_URL')
 try{
  const {rows:[metric]}=await db.query('select event_id,metric_type from event_metrics where exposure_id=$1',[impression.data.exposureId])
  assert.deepEqual(metric,{event_id:event,metric_type:'apply_click'})
  assert.ok((await db.query('select count(*) n from favorites where user_id=$1 and event_id=$2',[a.user.id,event])).rows[0].n==='1')
 }finally{await db.end()}
 assert.equal((await request('/me/follows',{method:'POST',token:a.token,body:{id:institution}})).status,201)
 console.log({exposure:'associated click',pins:pins.data.items.length,checklist:'isolated'})
})

test('Katılım beyanı, hedef düzenleme ve kurum rozeti kamuya yansır',async()=>{
 const citizen=await login('deniz@example.org'),manager=await login('admin@example.org')
 const replay=id('event',19),org=id('inst',2)
 const history=await request('/me/history',{method:'POST',token:citizen.token,body:{id:replay,attendedAt:'2026-12-12T12:00:00+03:00'}})
 assert.equal(history.status,201,JSON.stringify(history.data))
 const changed=await request('/me/history/'+replay,{method:'PATCH',token:citizen.token,body:{attendedAt:'2026-12-12T13:00:00+03:00'}})
 assert.equal(changed.status,200,JSON.stringify(changed.data))
 const historyList=await request('/me/history',{token:citizen.token})
 assert.equal(historyList.data.items.find((i:any)=>i.id===replay).self_reported,true)
 assert.equal((await request('/me/history/'+replay,{method:'DELETE',token:citizen.token})).status,204)
 const goal=await request('/me/goals',{method:'POST',token:citizen.token,body:{title:'Gönüllülük · Demo',categories:[id('category',6)]}})
 assert.equal(goal.status,201,JSON.stringify(goal.data))
 const goalId=goal.data.id
 assert.equal((await request('/me/goals/'+goalId,{method:'PATCH',token:citizen.token,body:{status:'completed'}})).status,200)
 const goals=await request('/me/goals',{token:citizen.token})
 assert.equal(goals.data.items.find((i:any)=>i.id===goalId).status,'completed')
 assert.equal((await request('/me/goals/'+goalId,{method:'DELETE',token:citizen.token})).status,204)
 const original=await request('/institutions/'+org)
 try{
  const verified=await request('/admin/institutions/'+org,{method:'PATCH',token:manager.token,body:{verification_status:'verified'}})
  assert.equal(verified.status,200,JSON.stringify(verified.data))
  assert.equal((await request('/institutions/'+org)).data.verification_status,'verified')
 }finally{
  await request('/admin/institutions/'+org,{method:'PATCH',token:manager.token,body:{verification_status:original.data.verification_status}})
 }
})
