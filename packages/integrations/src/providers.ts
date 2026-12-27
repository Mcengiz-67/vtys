import type { PoolClient } from 'pg'
export type Availability='available'|'unknown'|'stale'
export type Point={latitude:number;longitude:number}
type ProviderResponse={state:Availability;data?:any}
export function pointKey(point:Point){return `${point.longitude.toFixed(4)},${point.latitude.toFixed(4)}`}
async function cached(db:PoolClient,provider:string,key:string,seconds:number,request:()=>Promise<unknown>):Promise<ProviderResponse>{
 const {rows:[entry]}=await db.query('select response,expires_at from provider_cache where provider=$1 and cache_key=$2',[provider,key])
 if(entry&&+new Date(entry.expires_at)>Date.now())return {state:'available',data:entry.response}
 for(let attempt=0;attempt<2;attempt++){
  try{
   const result=await request()
   await db.query(`insert into provider_cache(provider,cache_key,response,expires_at)
    values($1,$2,$3::jsonb,now()+make_interval(secs=>$4)) on conflict(provider,cache_key)
    do update set response=excluded.response,fetched_at=now(),expires_at=excluded.expires_at`,
     [provider,key,JSON.stringify(result),seconds])
   return {state:'available',data:result}
  }catch(error){if(error instanceof RangeError)break}
 }
 return entry?{state:'stale',data:entry.response}:{state:'unknown'}
}
async function json(url:string|URL,options:RequestInit={}){
 const res=await fetch(url,{...options,signal:AbortSignal.timeout(1800)})
 if(res.status===429||res.status>=400&&res.status<500)throw new RangeError('provider unavailable')
 if(!res.ok)throw new Error('provider unavailable')
 return res.json()
}
export async function forecast(db:PoolClient,point:Point){
 return cached(db,'open-meteo',pointKey(point),1800,async()=>{
  const url=new URL(process.env.WEATHER_BASE_URL??'https://api.open-meteo.com/v1/forecast')
  url.search=new URLSearchParams({latitude:String(point.latitude),longitude:String(point.longitude),
   hourly:'temperature_2m,precipitation_probability,weather_code,wind_speed_10m',timezone:'GMT',forecast_days:'7'}).toString()
  const result=await json(url)
  if(!Array.isArray(result.hourly?.time)||!Array.isArray(result.hourly?.precipitation_probability))throw new Error('invalid forecast')
  return result
 })
}
export function weatherAt(forecast:ProviderResponse,time:Date,environment:string){
 if(forecast.state!=='available')return {state:forecast.state}
 const hour=time.toISOString().slice(0,13)+':00'
 const index=forecast.data.hourly.time.indexOf(hour)
 const probability=forecast.data.hourly.precipitation_probability[index]
 if(index<0||typeof probability!=='number'||probability<0||probability>100||environment==='unknown')return {state:'unknown' as const}
 return {state:'available' as const,probability,value:probability>=60?(environment==='indoor'?1:0):(environment==='outdoor'?1:0.65)}
}
export async function eventWeather(db:PoolClient,rows:any[]){
 const unique=new Map<string,Point>()
 for(const e of rows){
  if(!e.starts_at||e.latitude==null||e.longitude==null||e.environment==='unknown'||+new Date(e.starts_at)>Date.now()+6.9*86400000)continue
  const point={latitude:e.latitude,longitude:e.longitude}
  unique.set(pointKey(point),point)
  if(unique.size>=4)break
 }
 const values=new Map(await Promise.all([...unique].map(async([key,p])=>[key,await forecast(db,p)] as const)))
 return new Map(rows.flatMap(e=>{
  if(!e.starts_at||e.latitude==null||e.longitude==null)return []
  const value=values.get(pointKey(e))
  return value?[[e.id,weatherAt(value,new Date(e.starts_at),e.environment)] as const]:[]
 }))
}
function orsProfile(mode:string){return mode==='driving'?'driving-car':'foot-walking'}
export const hostedOrsBaseUrl='https://api.heigit.org/openrouteservice'
const hostedOrs=new URL(hostedOrsBaseUrl)
const legacyOrsOrigin='https://api.openrouteservice.org'
export function resolveOrsBaseUrl(){
 const base=URL.parse(process.env.ORS_BASE_URL||hostedOrsBaseUrl)
 if(!base||!['http:','https:'].includes(base.protocol)||base.username||base.password||base.search||base.hash)return null
 const path=base.pathname.replace(/\/+$/,'')
 if(base.hostname==='api.openrouteservice.org'){
  return base.origin===legacyOrsOrigin&&path===''?new URL(hostedOrsBaseUrl):null
 }
 if(base.hostname===hostedOrs.hostname&&(base.origin!==hostedOrs.origin||path!==hostedOrs.pathname))return null
 return base
}
async function ors(db:PoolClient,endpoint:string,profile:string,points:Point[],body:object,valid:(data:any)=>boolean):Promise<ProviderResponse>{
 const token=process.env.ORS_API_KEY?.trim()
 const base=resolveOrsBaseUrl()
 if(!base||base.origin===hostedOrs.origin&&!token)return {state:'unknown'}
 const endpointBase=base.href.replace(/\/+$/,'')
 const key=`${endpointBase}:${endpoint}:${profile}:${points.map(pointKey).join(';')}`
 const result=await cached(db,'ors',key,3600,async()=>{
  const data=await json(endpointBase+`/v2/${endpoint.replace(':profile',profile)}`,{method:'POST',redirect:'error',headers:{
    ...(token?{Authorization:token}:{}),'Content-Type':'application/json',
  },body:JSON.stringify(body)})
  if(!valid(data))throw new Error('invalid routing data')
  return data
 })
 return result.state==='available'&&!valid(result.data)?{state:'unknown'}:result
}
const coords=(points:Point[])=>points.map(p=>[p.longitude,p.latitude])
const nonnegative=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value)&&value>=0
function validGrid(grid:unknown,sites:number){
 return Array.isArray(grid)&&grid.length===sites&&grid.every(row=>
  Array.isArray(row)&&row.length===sites&&row.every(value=>value===null||nonnegative(value)))
}
function geometry(data:any):[number,number][]|undefined {
 const line=data?.features?.[0]?.geometry
 if(line?.type!=='LineString'||!Array.isArray(line.coordinates)||line.coordinates.length<2)return
 const coordinates:[number,number][]=[]
 for(const point of line.coordinates){
  if(!Array.isArray(point)||!Number.isFinite(point[0])||!Number.isFinite(point[1])||Math.abs(point[0])>180||Math.abs(point[1])>90)return
  coordinates.push([point[0],point[1]])
 }
 return coordinates
}
export async function routes(db:PoolClient,points:Point[],mode:string){
 if(points.length<2)return {state:'available' as const,duration:()=>0,distance:()=>0}
 const result=await ors(db,'matrix/:profile',orsProfile(mode),points,{locations:coords(points),metrics:['duration','distance'],units:'m'},
   data=>validGrid(data?.durations,points.length)&&validGrid(data?.distances,points.length))
 const get=(field:string,a:number,b:number)=>{
  if(a===b)return 0
  const n=result.state==='available'?result.data?.[field]?.[a]?.[b]:null
  return nonnegative(n)?Math.ceil(n):null
 }
 return {state:result.state,duration:(a:number,b:number)=>get('durations',a,b),distance:(a:number,b:number)=>get('distances',a,b)}
}
export async function routeLine(db:PoolClient,points:Point[],mode:string){
 if(points.length<2)return {state:'available' as const,points}
 const r=await ors(db,'directions/:profile/geojson',orsProfile(mode),points,{coordinates:coords(points)},data=>Boolean(geometry(data)))
 const line=r.state==='available'?geometry(r.data):undefined
 if(!line)return {state:r.state==='stale'?'stale' as const:'unknown' as const,points:[]}
 return {state:'available' as const,points:line.map(([longitude,latitude])=>({longitude,latitude}))}
}
