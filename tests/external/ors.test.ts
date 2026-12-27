import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { database } from '../../packages/data-access/src/db.ts'
import { hostedOrsBaseUrl,resolveOrsBaseUrl,routes,routeLine } from '../../packages/integrations/src/providers.ts'

test('Gerçek OpenRouteService motoru: süre, metre ve GeoJSON çizgisi',async(t)=>{
 const local=process.env.ORS_TEST_SELF_HOSTED==='1'
 if(!local&&!process.env.ORS_API_KEY?.trim())return t.skip('Barındırılan ORS doğrulaması için ORS_API_KEY gerekli.')
 const endpoint=resolveOrsBaseUrl()
 assert.ok(endpoint,'ORS temel adresi geçerli olmalı.')
 if(local){
  assert.ok(['127.0.0.1','localhost','[::1]'].includes(endpoint.hostname)||endpoint.origin==='http://ors:8082',
   'Yerel doğrulama için loopback veya Compose ORS gerekli.')
  const health=await fetch(endpoint.href.replace(/\/+$/,'')+'/v2/health',{signal:AbortSignal.timeout(4000)})
  assert.ok(health.ok)
  assert.equal((await health.json()).status,'ready')
 }else{
  assert.equal(endpoint.href.replace(/\/+$/,''),hostedOrsBaseUrl,'Barındırılan ORS doğrulaması için resmi uç nokta gerekli.')
 }
 const db=database('RECOMMENDATION_DB_URL')
 try{
  const client=await db.connect()
  try{
   // A separate cache forces both provider requests to run during this test.
   await client.query('create temporary table provider_cache (like public.provider_cache including all)')
   const manisa=process.env.ORS_TEST_DATASET==='manisa'
   const points=manisa
    ?[{latitude:38.6205,longitude:27.4264},{latitude:38.6265,longitude:27.4333}]
    :[{latitude:49.41461,longitude:8.681495},{latitude:49.420318,longitude:8.687872}]
   for(const mode of manisa?['foot','driving']:['foot']){
    const matrix=await routes(client,points,mode)
    assert.equal(matrix.state,'available')
    const duration=matrix.duration(0,1),distance=matrix.distance(0,1)
    assert.ok(duration!==null&&duration>0,'ORS yolculuk süresi gerekli.')
    assert.ok(distance!==null&&distance>0,'ORS yolculuk mesafesi gerekli.')
    const line=await routeLine(client,points,mode)
    assert.equal(line.state,'available')
    assert.ok(line.points.length>1)
    console.log({provider:local?'OpenRouteService self-hosted':'OpenRouteService hosted API',dataset:manisa?'Manisa':'Heidelberg',
     profile:mode==='foot'?'foot-walking':'driving-car',durationSeconds:duration,distanceMeters:distance,routePoints:line.points.length})
   }
  }finally{client.release()}
 }finally{await db.end()}
})

test('Manisa gezi taslağı ve takvim çakışması gerçek ORS sonuçlarını kullanır',async(t)=>{
 const root=process.env.ORS_TEST_APP_BASE
 if(!root)return t.skip('Uygulama akışı için ORS_TEST_APP_BASE gerekli.')
 assert.equal(process.env.ORS_TEST_DATASET,'manisa')
 const local=process.env.ORS_TEST_SELF_HOSTED==='1'
 if(!local){
  assert.ok(process.env.ORS_API_KEY?.trim(),'Barındırılan uygulama akışı için ORS_API_KEY gerekli.')
  assert.equal(resolveOrsBaseUrl()?.href.replace(/\/+$/,''),hostedOrsBaseUrl)
 }
 const base=new URL(root)
 assert.ok(['127.0.0.1','localhost','[::1]'].includes(base.hostname)||base.origin==='http://api-gateway:4000')
 assert.ok(process.env.DEMO_PASSWORD,'Demo hesabı yapılandırılmalı.')
 const id=(kind:string,n:number)=>createHash('md5').update(`sana-demo:${kind}:${n}`).digest('hex')
  .replace(/^(........)(....)(....)(....)(............)$/,'$1-$2-$3-$4-$5')
 const post=async(path:string,body:object,token?:string)=>{
  const response=await fetch(base.origin+'/api/v1'+path,{method:'POST',headers:{
   Origin:process.env.WEB_ORIGIN??'http://localhost:5173','Content-Type':'application/json',
   ...(token?{Authorization:'Bearer '+token}:{}),
  },body:JSON.stringify(body),signal:AbortSignal.timeout(12000)})
  assert.ok(response.ok,`${path} HTTP ${response.status}`)
  return response.json()
 }
 const signIn=(email:string)=>post('/auth/login',{email,password:process.env.DEMO_PASSWORD})
 const {accessToken}=await signIn('ahmet@example.org')
 const startDate=new Date(Date.now()+15*86400000).toISOString().slice(0,10)
 const plan=await post('/plans/generate',{
  kind:'travel',cityId:id('city',1),startDate,endDate:startDate,localStart:'09:00',localEnd:'20:00',budgetMinor:50000,
  budgetScope:'daily',transportMode:'foot',origin:{latitude:38.6205,longitude:27.4264},destination:{latitude:38.6265,longitude:27.4333},
 },accessToken)
 assert.equal(plan.routeState,'available')
 assert.notEqual(plan.transportUnknown,true)
 assert.ok(plan.items.length>=2)
 assert.ok(plan.route.length>plan.items.length)
 const legs=plan.items.filter((stop:{travelSeconds?:number;travelDistanceM?:number})=>
  Number(stop.travelSeconds)>0&&Number(stop.travelDistanceM)>0)
 assert.ok(legs.length>0)
 console.log({flow:'REST → gRPC → ORS',provider:local?'self-hosted':'hosted API',city:'Manisa',stops:plan.items.length,routePoints:plan.route.length,
  firstLegSeconds:legs[0].travelSeconds,firstLegMeters:legs[0].travelDistanceM})

 const pool=database('DATABASE_MIGRATION_URL')
 try{
  const citizen=await signIn('deniz@example.org')
  const first=id('event',1),second=id('event',2)
  const {rows:[entry]}=await pool.query('insert into calendar_entries(user_id,event_id) values($1,$2) on conflict do nothing returning id',
   [id('user',2),first])
  try{
   const result=await post('/me/calendar/preview',{id:second},citizen.accessToken)
   assert.notEqual(result.transportUnknown,true)
   assert.ok(result.conflicts.some((item:{eventId:string;type:string})=>item.eventId===first&&item.type==='travel'))
   console.log({flow:'REST → gRPC → ORS',calendar:'Bitişik saatli iki demo etkinlik için ulaşım çakışması'})
  }finally{
   if(entry)await pool.query('delete from calendar_entries where id=$1',[entry.id])
  }
 }finally{await pool.end()}
})
