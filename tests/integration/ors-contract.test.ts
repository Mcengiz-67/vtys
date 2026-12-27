import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { createServer as reservePort } from 'node:net'
import type { AddressInfo } from 'node:net'
import test from 'node:test'
import grpc from '@grpc/grpc-js'
import { RecommendationService } from '../../packages/contracts/grpc.ts'
import { database } from '../../packages/data-access/src/db.ts'
import { signActor } from '../../packages/domain/src/runtime.ts'
import { routeLine,routes } from '../../packages/integrations/src/providers.ts'

const points=[{latitude:38.6213,longitude:27.4269},{latitude:38.6251,longitude:27.4334}]
const dummyKey='local-ors-fixture'
const id=(kind:string,n:number)=>createHash('md5').update(`sana-demo:${kind}:${n}`).digest('hex')
 .replace(/^(........)(....)(....)(....)(............)$/,'$1-$2-$3-$4-$5')

async function routingFixture(){
 const requests:{path:string;body:Record<string,unknown>;authorization?:string}[]=[]
 const server=createServer(async(req,res)=>{
  const chunks=[]
  for await(const chunk of req)chunks.push(chunk)
  const path=req.url??''
  const body=JSON.parse(Buffer.concat(chunks).toString())
  requests.push({path,body,authorization:req.headers.authorization})
  if(path.startsWith('/quota')){res.writeHead(429).end();return}
  if(path.includes('/matrix/')){
   const count=body.locations.length
   const grid=(metric:number)=>Array.from({length:count},(_,i)=>Array.from({length:count},(_,j)=>i===j?0:metric))
   res.setHeader('Content-Type','application/json')
   res.end(JSON.stringify(path.startsWith('/invalid')?{durations:[[0]]}:{durations:grid(480.05),distances:grid(270.01)}))
   return
  }
  const coordinates=path.startsWith('/invalid')?[[27,38],null]:body.coordinates
  res.setHeader('Content-Type','application/json')
  res.end(JSON.stringify({type:'FeatureCollection',features:[{geometry:{type:'LineString',coordinates}}]}))
 })
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 return {server,requests,base:`http://127.0.0.1:${(server.address() as AddressInfo).port}`}
}

test('Yerel ORS HTTP örneği: matris, GeoJSON, önbellek, kota ve geçersiz yanıt',async()=>{
 const {server,requests,base}=await routingFixture()
 const originalKey=process.env.ORS_API_KEY,originalBase=process.env.ORS_BASE_URL
 process.env.ORS_API_KEY=dummyKey
 process.env.ORS_BASE_URL=base+'/'
 const pool=database('RECOMMENDATION_DB_URL')
 try{
  const client=await pool.connect()
  try{
   await client.query('create temporary table provider_cache (like public.provider_cache including all)')
   const matrix=await routes(client,points,'foot')
   assert.equal(matrix.state,'available')
   assert.equal(matrix.duration(0,1),481)
   assert.equal(matrix.distance(0,1),271)
   assert.equal(matrix.duration(0,0),0)
   assert.deepEqual(await routeLine(client,points,'foot'),{state:'available',points})
   assert.deepEqual(requests[0].body,{locations:[[27.4269,38.6213],[27.4334,38.6251]],metrics:['duration','distance'],units:'m'})
   assert.deepEqual(requests.map(r=>r.path),['/v2/matrix/foot-walking','/v2/directions/foot-walking/geojson'])
   assert.ok(requests.every(r=>r.authorization===dummyKey))
   assert.equal((await routes(client,points,'foot')).duration(0,1),481)
   assert.equal(requests.length,2,'PostgreSQL önbelleği yeni HTTP çağrısını önlemeli')

   delete process.env.ORS_API_KEY
   process.env.ORS_BASE_URL=base+'/self-hosted'
   assert.equal((await routes(client,points,'foot')).duration(0,1),481)
   assert.equal(requests.at(-1)?.authorization,undefined,'Yerel sunucuya yapay Authorization başlığı gönderilmemeli')
   process.env.ORS_BASE_URL='https://api.heigit.org/openrouteservice'
   assert.equal((await routes(client,points,'foot')).state,'unknown')
   assert.equal(requests.length,3,'Anahtarsız barındırılan uç noktaya istek gönderilmemeli')

   process.env.ORS_API_KEY=dummyKey

   process.env.ORS_BASE_URL=base+'/quota'
   const denied=await routes(client,points,'foot')
   assert.equal(denied.state,'unknown')
   assert.equal(denied.duration(0,1),null)
   assert.equal(requests.length,4,'429 tekrar denenmemeli')

   process.env.ORS_BASE_URL=base+'/invalid'
   assert.equal((await routes(client,points,'foot')).state,'unknown')
   assert.deepEqual(await routeLine(client,points,'foot'),{state:'unknown',points:[]})
   const {rows:[cache]}=await client.query('select count(*)::int as count from provider_cache')
   assert.equal(cache.count,3,'Hatalı cevaplar önbelleğe yazılmamalı')
   console.log('Yerel ORS örneği | 481 sn / 271 m | 2 GeoJSON noktası | önbellek, kota ve yanıt doğrulaması geçti')
  }finally{client.release()}
 }finally{
  if(originalKey===undefined)delete process.env.ORS_API_KEY;else process.env.ORS_API_KEY=originalKey
  if(originalBase===undefined)delete process.env.ORS_BASE_URL;else process.env.ORS_BASE_URL=originalBase
  server.close()
  await pool.end()
 }
})

test('Gerçek gRPC gezi taslağı, yerel ORS HTTP örneğinden süre ve çizgi alır',async()=>{
 const {server,requests,base}=await routingFixture()
 const holder=reservePort().listen(0,'127.0.0.1')
 await once(holder,'listening')
 const target=`127.0.0.1:${(holder.address() as AddressInfo).port}`
 await new Promise<void>((resolve,reject)=>holder.close(error=>error?reject(error):resolve()))
 const processEnv={...process.env,GRPC_BIND:target,ORS_API_KEY:dummyKey,ORS_BASE_URL:base}
 const child=spawn(process.execPath,['services/recommendation-grpc/src/index.ts'],{env:processEnv,stdio:'inherit'})
 const client=new RecommendationService(target,grpc.credentials.createInsecure())
 try{
  await new Promise<void>((resolve,reject)=>client.waitForReady(new Date(Date.now()+5000),error=>error?reject(error):resolve()))
  const metadata=new grpc.Metadata()
  const actor={id:id('user',1),role:'citizen'} as const
  metadata.set('authorization',signActor(actor,'sana-recommendation','RECOMMENDATION_SECRET'))
  const day=new Date(Date.now()+15*86400000).toISOString().slice(0,10)
  const reply=await new Promise<any>((resolve,reject)=>client.generateTravelPlan({
   kind:'travel',cityId:id('city',1),startDate:day,endDate:day,localStart:'09:00',localEnd:'20:00',
   budgetMinor:50000,budgetScope:'daily',transportMode:'foot',origin:points[0],destination:points[1],
  },metadata,{deadline:new Date(Date.now()+8000)},(error:Error|null,result:unknown)=>error?reject(error):resolve(result)))
  assert.equal(reply.routeState,'available')
  assert.notEqual(reply.transportUnknown,true)
  assert.ok(reply.items.some((stop:{travelSeconds?:number;travelDistanceM?:number})=>stop.travelSeconds===481&&stop.travelDistanceM===271))
  assert.ok(reply.route.length>=2)
  assert.ok(requests.some(r=>r.path==='/v2/matrix/foot-walking'))
  assert.ok(requests.some(r=>r.path==='/v2/directions/foot-walking/geojson'))
  console.log(`Gerçek gRPC + yerel ORS HTTP örneği | ${reply.items.length} durak | ${reply.route.length} rota noktası`)

  // The seed's first two demo events touch at noon and use different venues.
  const secondary={id:id('user',2),role:'citizen'} as const
  const admin=database('DATABASE_MIGRATION_URL')
  try{
   const existing=id('event',1),next=id('event',2)
   const {rows:[entry]}=await admin.query('insert into calendar_entries(user_id,event_id) values($1,$2) on conflict do nothing returning id',[secondary.id,existing])
   try{
    const calendarMeta=new grpc.Metadata()
    calendarMeta.set('authorization',signActor(secondary,'sana-recommendation','RECOMMENDATION_SECRET'))
    const checked=await new Promise<{conflicts:{eventId:string;type:string}[];transportUnknown?:boolean}>((resolve,reject)=>
     client.checkConflicts({eventId:next},calendarMeta,{deadline:new Date(Date.now()+5000)},
      (error:Error|null,result:any)=>error?reject(error):resolve(result)))
    assert.deepEqual(checked.conflicts.filter(item=>item.eventId===existing).map(item=>item.type),['travel'])
    assert.notEqual(checked.transportUnknown,true)
    console.log('Bitişik demo takvim saatleri | saat örtüşmesi yok | rota kaynaklı ulaşım çakışması var')
   }finally{
    if(entry)await admin.query('delete from calendar_entries where id=$1',[entry.id])
   }
  }finally{await admin.end()}
 }finally{
  client.close()
  child.kill()
  server.close()
 }
})
