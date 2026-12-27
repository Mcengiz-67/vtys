import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash,randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { database } from '../../packages/data-access/src/db.ts'
import { forecast,hostedOrsBaseUrl,resolveOrsBaseUrl,weatherAt } from '../../packages/integrations/src/providers.ts'

const base=process.env.TEST_API_BASE??'http://127.0.0.1:4000/api/v1'
const origin=process.env.WEB_ORIGIN??'http://localhost:5173'
const id=(kind:string,n:number)=>createHash('md5').update(`sana-demo:${kind}:${n}`).digest('hex')
 .replace(/^(........)(....)(....)(....)(............)$/,'$1-$2-$3-$4-$5')
const token=async(email:string)=>{
 const res=await fetch(base+'/auth/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
  body:JSON.stringify({email,password:process.env.DEMO_PASSWORD})})
 assert.equal(res.status,200)
 return (await res.json()).accessToken as string
}
async function request(path:string,access:string,method='GET',body?:unknown){
 const response=await fetch(path.startsWith('http')?path:base+path,{method,
  headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},
  ...(body!==undefined?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(9000)})
 return {status:response.status,data:response.status===204?null:await response.json()}
}
test('Bildirim outbox tekrar işlenince tekil kalır ve iptal eski hatırlatmayı üretmez',async()=>{
 const db=database('DATABASE_MIGRATION_URL')
 const a=await token('ahmet@example.org'),b=await token('kurum1@example.org'),iid=id('inst',1)
 const {status:follow}=await request('/me/follows',a,'POST',{id:iid})
 assert.equal(follow,201)
 const starts=new Date(Date.now()+12*3600000).toISOString(),ends=new Date(Date.now()+13*3600000).toISOString()
 const created=await request('/institutions/'+iid+'/events',b,'POST',{
  title:'Bildirim testi · Demo '+randomUUID(),description:'Kurgusal outbox doğrulaması.',cityId:id('city',1),categoryId:id('category',1),
  status:'published',startsAt:starts,endsAt:ends,requirementsStatus:'complete',applicationRequired:'no',
 })
 assert.equal(created.status,201,JSON.stringify(created.data))
 const eid=created.data.id
 try{
  const state=async(type:string)=>{
   for(let i=0;i<45;i++){
    const result=await db.query('select status,id from outbox_events where event_id=$1 and type=$2',[eid,type])
    if(result.rows[0]?.status==='done')return result.rows[0].id as string
    if(result.rows[0]?.status==='failed')throw new Error('Worker failed')
    await delay(275)
   }
   throw new Error('Worker timeout for '+type)
  }
  const published=await state('published')
  assert.equal((await request('/me/favorites',a,'POST',{id:eid})).status,201)
  const canceled=await request('/institutions/'+iid+'/events/'+eid+'/cancel',b,'POST',{expectedVersion:1})
  assert.equal(canceled.status,200,JSON.stringify(canceled.data))
  // Fixture for a calendar entry that still references an already cancelled event.
  await db.query('insert into calendar_entries(user_id,event_id) values($1,$2) on conflict do nothing',[id('user',1),eid])
  const cancel=await state('cancelled')
  await db.query("update outbox_events set status='pending' where id=$1",[cancel])
  assert.equal(await state('cancelled'),cancel)
  const {rows}=await db.query(`select type,count(*)::int n from notifications where event_id=$1 and user_id=$2 group by type order by type`,[eid,id('user',1)])
  assert.deepEqual(rows,[{type:'cancelled',n:1},{type:'published',n:1}])
  const listed=await request('/me/notifications?type=cancelled',a)
  const notification=listed.data.items.find((n:any)=>n.event_id===eid)
  assert.ok(notification)
  assert.equal((await request('/me/notifications/'+notification.id,a,'PATCH',{read:true})).status,200)
  console.log({worker:'outbox retry',types:rows,publishedProcessed:Boolean(published),read:true})
 }finally{await db.end()}
})
test('Canlı Open-Meteo, tarihle eşleşen saat ve açık/kapalı alan bileşeni',async(t)=>{
 if(process.env.SKIP_LIVE_WEATHER==='1'){t.skip('Canlı hava testi bu çalıştırmada kapatıldı');return}
 const db=database('RECOMMENDATION_DB_URL')
 const conn=await db.connect()
 try{
  const sample=await forecast(conn,{latitude:38.6161,longitude:27.4391})
  assert.equal(sample.state,'available')
  const timestamp=new Date(Math.ceil(Date.now()/3600000)*3600000+3600000)
  const inside=weatherAt(sample,timestamp,'indoor')
  const outside=weatherAt(sample,timestamp,'outdoor')
  assert.equal(inside.state,'available')
  assert.notEqual(inside.value,outside.value)
  console.log({provider:'Open-Meteo',utcHour:timestamp.toISOString(),precipitationProbability:inside.probability,inside:inside.value,outside:outside.value})
 }finally{conn.release();await db.end()}
})
test('Servis kesintisinde SOAP ve gRPC 503, readiness yeniden sınırlandırılır',async()=>{
 const port=44841
 const child=spawn(process.execPath,['apps/api-gateway/src/index.ts'],{env:{...process.env,API_PORT:String(port),API_HOST:'127.0.0.1',
  INSTITUTION_URL:'http://127.0.0.1:44842/soap',RECOMMENDATION_TARGET:'127.0.0.1:44843'},stdio:'ignore'})
 try{
  const endpoint='http://127.0.0.1:'+port
  const [institution,citizen]=await Promise.all([token('kurum1@example.org'),token('ahmet@example.org')])
  let live=false
  for(let attempt=0;attempt<40;attempt++){
   try{live=(await fetch(endpoint+'/health/live',{signal:AbortSignal.timeout(350)})).ok}catch{/* process starts */}
   if(live)break
   await delay(120)
  }
  assert.ok(live)
  const [soap,grpc,ready]=await Promise.all([
   request(endpoint+'/api/v1/institutions/'+id('inst',1)+'/events',institution),
   request(endpoint+'/api/v1/recommendations',citizen),
   fetch(endpoint+'/health/ready'),
  ])
  assert.deepEqual([soap.status,grpc.status,ready.status],[503,503,503])
  assert.equal(soap.data.code,'SOAP_UNAVAILABLE')
  assert.equal(grpc.data.code,'GRPC_UNAVAILABLE')
 }finally{child.kill()}
})
test('Tarihli rapor, sıfır payda ve ORS anahtarsız gezi belirsizliği',async()=>{
 const admin=await token('admin@example.org')
 const result=await request('/admin/statistics?from=2000-01-01&to=2000-01-02',admin)
 assert.equal(result.status,200,JSON.stringify(result.data))
 assert.equal(Number(result.data.summary.impressions),0)
 assert.equal(result.data.summary.ctr,null)
 const start=new Date(Date.now()+86400000).toISOString().slice(0,10)
 const citizen=await token('ahmet@example.org')
 const trip=await request('/plans/generate',citizen,'POST',{
  kind:'travel',cityId:id('city',1),startDate:start,endDate:start,localStart:'09:00',localEnd:'20:00',budgetMinor:50000,
  budgetScope:'daily',transportMode:'foot',
 })
 assert.equal(trip.status,200,JSON.stringify(trip.data));assert.ok(trip.data.items.length)
 if(!process.env.ORS_API_KEY?.trim()&&resolveOrsBaseUrl()?.href.replace(/\/+$/,'')===hostedOrsBaseUrl){
  assert.equal(trip.data.transportUnknown,true)
  assert.deepEqual(trip.data.route,[])
 }
 console.log({dateReportZeroCtr:null,travel:trip.data.routeState,knownItems:trip.data.items.length})
})
