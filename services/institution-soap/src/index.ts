import { createServer } from 'node:http'
import type { IncomingMessage,ServerResponse } from 'node:http'
import { readFile } from 'node:fs/promises'
import { listen } from 'soap'
import { z } from 'zod'
import type { PoolClient } from 'pg'
import { database,transaction } from '../../../packages/data-access/src/db.ts'
import { AppError,asAppError,verifyActor } from '../../../packages/domain/src/runtime.ts'
import { eventInput,eventSql,eventWire,wireCamel,checkedUrl } from '../../../packages/domain/src/institution.ts'

const pool=database('INSTITUTION_DB_URL')
const wsdl=await readFile(new URL('../../../packages/contracts/institution.wsdl',import.meta.url),'utf8')
function parse<T>(schema:z.ZodType<T>,raw:unknown) {
 const result=schema.safeParse(raw)
 if(!result.success)throw new AppError(422,'INVALID_INPUT','SOAP girdileri geçersiz.')
 return result.data
}
const selectEvent=`select e.*,
 coalesce((select jsonb_agg(to_jsonb(d) - 'id' - 'event_id' order by name) from event_documents d where d.event_id=e.id),'[]') documents,
 coalesce((select jsonb_agg(to_jsonb(r) - 'id' - 'event_id' order by description) from event_requirements r where r.event_id=e.id),'[]') requirements,
 coalesce((select array_agg(interest_id order by interest_id) from event_interests i where i.event_id=e.id),'{}') interest_ids
 from events e`
function operation(run:(db:PoolClient,iid:string,args:any)=>Promise<unknown>,write=false) {
 return async(args:any,_callback:unknown,_headers:unknown,req:IncomingMessage)=>{
  try {
   const actor=verifyActor(req.headers.authorization?.replace(/^Bearer /,'') ?? '','sana-institution','INSTITUTION_SECRET')
   const iid=parse(z.guid(),args.institutionId)
   return await transaction(pool,actor,async db=>{
     const {rows:[permission]}=await db.query('select sana_can_manage($1,$2) allowed',[iid,write])
     if(!permission.allowed)throw new AppError(403,'FORBIDDEN','Bu kurum için yetki gerekli.')
     return run(db,iid,{...args,actor})
   })
  } catch(error) {
    const e=asAppError(error)
    if(e.status===500)console.error('SOAP failed',(error as {code?:string}).code ?? (error as Error).name)
    throw {Fault:{faultcode:e.status>=500?'Server':'Client',faultstring:e.message,detail:{code:e.code,httpStatus:e.status}}}
  }
 }
}
async function readEvent(db:PoolClient,iid:string,id:string) {
 const {rows:[row]}=await db.query(selectEvent+' where e.id=$1 and e.institution_id=$2',[id,iid])
 if(!row)throw new AppError(404,'NOT_FOUND','Kurum ilanı bulunamadı.')
 return eventWire(row)
}
async function payload(db:PoolClient,iid:string,raw:unknown) {
 const value=parse(eventInput,raw)
 if(value.applicationUrl) {
  const {rows:[i]}=await db.query(`select official_url,demo,
    coalesce((select array_agg(hostname) from institution_application_hosts where institution_id=$1),'{}') hosts
    from institutions where id=$1`,[iid])
  if(i.official_url) { try { i.hosts.push(new URL(i.official_url).hostname) } catch { /* eski bağlantı geçersiz */ } }
  value.applicationUrl=checkedUrl(value.applicationUrl,i.hosts,i.demo)
 }
 return eventSql(value)
}
function editEvent(action:'update'|'published'|'archived'|'cancelled') {
 return operation(async(db,iid,args)=>{
  const id=parse(z.guid(),args.eventId)
  const expected=parse(z.coerce.number().int().positive(),args.expectedVersion)
  await readEvent(db,iid,id)
  if(action==='cancelled') {
   const reason=parse(z.string().max(500).optional(),args.reason)
   await db.query('call sp_cancel_event($1,$2,$3,$4)',[args.actor.id,id,expected,reason??null])
  } else {
   const patch=action==='update'?await payload(db,iid,args.payload):{status:action}
   await db.query('call sp_update_event($1,$2,$3,$4::jsonb)',[args.actor.id,id,expected,JSON.stringify(patch)])
  }
  return {event:await readEvent(db,iid,id)}
 },true)
}
const services={InstitutionEventService:{InstitutionPort:{
 GetInstitution:operation(async(db,id)=>{
  const {rows:[row]}=await db.query('select id,name,city_id,official_url,verification_status,demo from institutions where id=$1',[id])
  if(!row)throw new AppError(404,'NOT_FOUND','Kurum bulunamadı.')
  return {institution:wireCamel(row)}
 }),
 ListInstitutionEvents:operation(async(db,id,args)=>{
  const page=parse(z.coerce.number().int().min(1).max(100000).default(1),args.page)
  const pageSize=parse(z.coerce.number().int().min(1).max(100).default(20),args.pageSize)
  const {rows}=await db.query(selectEvent+' where e.institution_id=$1 order by updated_at desc,id limit $2 offset $3',[id,pageSize,(page-1)*pageSize])
  const {rows:[total]}=await db.query('select count(*)::int total from events where institution_id=$1',[id])
  return {items:rows.map(eventWire),total:total.total,page,pageSize}
 }),
 CreateEvent:operation(async(db,id,args)=>{
  const values=await payload(db,id,args.payload)
  const {rows:[out]}=await db.query('call sp_create_event($1,$2,$3::jsonb,null)',[args.actor.id,id,JSON.stringify(values)])
  return {event:await readEvent(db,id,out.event_id)}
 },true),
 UpdateEvent:editEvent('update'),PublishEvent:editEvent('published'),ArchiveEvent:editEvent('archived'),CancelEvent:editEvent('cancelled'),
 GetStatistics:operation(async(db,id,args)=>{
  const from=parse(z.iso.date().optional(),args.from)
  const to=parse(z.iso.date().optional(),args.to)
  const {rows:[row]}=await db.query('select * from v_institution_statistics where id=$1',[id])
  if(!row)throw new AppError(404,'NOT_FOUND','Kurum bulunamadı.')
  if(from||to) {
   const {rows:[metrics]}=await db.query(`with scoped as (
     select m.id,m.metric_type,m.occurred_at,m.exposure_id from event_metrics m join events e on e.id=m.event_id where e.institution_id=$1
   ), period as (
     select * from scoped where ($2::date is null or occurred_at >= $2::date::timestamp at time zone 'Europe/Istanbul')
       and ($3::date is null or occurred_at < ($3::date+1)::timestamp at time zone 'Europe/Istanbul')
   ), totals as(select count(*) filter(where metric_type='impression') impressions,
     count(*) filter(where metric_type='view') views,count(*) filter(where metric_type='apply_click') clicks from period
   ), exposures as (select count(distinct p.id) clicked_exposures from period p join scoped s on s.exposure_id=p.id and s.metric_type='apply_click'
     where p.metric_type='impression')
   select *,round(clicked_exposures::numeric/nullif(impressions,0),4) ctr from totals cross join exposures`,[id,from??null,to??null])
   Object.assign(row,metrics)
  }
  return {statistics:wireCamel(row)}
 })
}}}

const server=createServer()
listen(server,{path:'/soap',services,xml:wsdl,returnFault:true})
const [handle]=server.listeners('request') as ((req:IncomingMessage,res:ServerResponse)=>void)[]
server.removeAllListeners('request')
server.on('request',async(req,res)=>{
 if(req.url==='/health/ready') {
  try { await pool.query('select 1');res.writeHead(200).end('ready') }
  catch { res.writeHead(503).end('unavailable') }
  return
 }
 if(!req.url?.startsWith('/soap')){res.writeHead(404).end();return}
 if(req.method==='POST') {
  if(req.headers['content-encoding'] && req.headers['content-encoding']!=='identity'){res.writeHead(415).end();return}
  const chunks:Buffer[]=[]
  let bytes=0
  try {
   for await(const chunk of req){
    bytes+=chunk.length
    if(bytes>128*1024){res.writeHead(413).end();return}
    chunks.push(chunk)
   }
  } catch {res.writeHead(400).end();return}
  const body=Buffer.concat(chunks).toString('utf8')
  if(!body.trim()||/<!\s*(doctype|entity)/i.test(body)){res.writeHead(400).end();return}
  Object.assign(req,{body})
 }
 handle(req,res)
})
server.listen(Number(process.env.SOAP_PORT ?? 4001))
