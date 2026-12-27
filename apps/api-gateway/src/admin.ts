import { Router } from 'express'
import { z } from 'zod'
import { database,transaction } from '../../../packages/data-access/src/db.ts'
import { admin,input,isoDate,missing,offset,paging,pool,smallText,uuid } from './http.ts'

export const adminRoutes=Router()
const reports=database('REPORT_DB_URL')
adminRoutes.use((req,_res,next)=>{admin(req);next()})
adminRoutes.get('/users',async(req,res)=>{
 const page=input(paging,req.query)
 const {rows:[result]}=await reports.query(`select (select count(*)::int from v_masked_users) total,
 coalesce((select jsonb_agg(t) from (select * from v_masked_users order by created_at desc,id limit $1 offset $2) t),'[]') items`,[page.pageSize,offset(page)])
 res.json({...result,...page})
})
adminRoutes.patch('/users/:id',async(req,res)=>{
 const current=admin(req),id=input(uuid,req.params.id)
 const {status}=input(z.object({status:z.enum(['active','suspended'])}),req.body)
 if(current.id===id&&status==='suspended')return res.status(422).json({code:'SELF_SUSPEND',message:'Kendi hesabınızı askıya alamazsınız.',requestId:res.locals.requestId})
 const result=await transaction(pool,current,db=>db.query('update users set status=$1 where id=$2',[status,id]))
 if(!result.rowCount)missing()
 res.json({id,status})
})
adminRoutes.get('/institutions',async(req,res)=>{
 const result=await transaction(pool,admin(req),db=>db.query(`select i.*,c.name city_name,
 coalesce((select jsonb_agg(jsonb_build_object('user_id',m.user_id,'permission',m.permission,'status',m.status) order by m.user_id)
 from institution_members m where m.institution_id=i.id),'[]') members
 from institutions i join cities c on c.id=i.city_id order by i.name,i.id`))
 res.json({items:result.rows})
})
const webUrl=z.url().refine(url=>{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port},'HTTPS bağlantısı gerekli')
const institutionSchema=z.object({name:smallText,city_id:uuid,official_url:webUrl.nullable(),active:z.boolean(),verification_status:z.enum(['pending','verified','rejected']),hosts:z.array(z.hostname().transform(x=>x.toLowerCase())).max(30)})
adminRoutes.post('/institutions',async(req,res)=>{
 const current=admin(req)
 const value=input(institutionSchema.pick({name:true,city_id:true,official_url:true}),req.body)
 const {rows:[row]}=await transaction(pool,current,db=>db.query('insert into institutions(name,city_id,official_url) values($1,$2,$3) returning *',
  [value.name,value.city_id,value.official_url]))
 res.status(201).json(row)
})
adminRoutes.patch('/institutions/:id',async(req,res)=>{
 const current=admin(req),id=input(uuid,req.params.id)
 const {hosts,...values}=input(institutionSchema.partial().strict(),req.body)
 const row=await transaction(pool,current,async db=>{
  const {rows:[existing]}=await db.query('select * from institutions where id=$1 for update',[id])
  if(!existing)missing()
  const payload={...existing,...values}
  const {rows:[updated]}=await db.query(`update institutions set name=$2,city_id=$3,official_url=$4,active=$5,verification_status=$6,
    verified_by=case when $6='verified' then coalesce(verified_by,$7::uuid) end,
    verified_at=case when $6='verified' then coalesce(verified_at,now()) end where id=$1 returning *`,
    [id,payload.name,payload.city_id,payload.official_url,payload.active,payload.verification_status,current.id])
  if(hosts){
   await db.query('delete from institution_application_hosts where institution_id=$1',[id])
   await db.query('insert into institution_application_hosts(institution_id,hostname) select $1,unnest($2::text[]) on conflict do nothing',[id,hosts])
  }
  return updated
 })
 res.json(row)
})
adminRoutes.patch('/institutions/:id/members/:user',async(req,res)=>{
 const current=admin(req),iid=input(uuid,req.params.id),user=input(uuid,req.params.user)
 const value=input(z.object({permission:z.enum(['reader','editor']),status:z.enum(['active','revoked'])}),req.body)
 if(current.id===user)return res.status(422).json({code:'INVALID_MEMBER',message:'Yönetici hesabını kurum hesabına dönüştüremezsiniz.',requestId:res.locals.requestId})
 const member=await transaction(pool,current,async db=>{
  const {rows:[account]}=await db.query('select role from users where id=$1',[user])
  if(!account||account.role==='admin')missing('Uygun hesap bulunamadı.')
  if(value.status==='active')await db.query("update users set role='institution' where id=$1",[user])
  const {rows:[row]}=await db.query(`insert into institution_members(institution_id,user_id,permission,status) values($1,$2,$3,$4)
   on conflict(institution_id,user_id) do update set permission=excluded.permission,status=excluded.status returning *`,
   [iid,user,value.permission,value.status])
  return row
 })
 res.json(member)
})
adminRoutes.get('/categories',async(_req,res)=>res.json({items:(await pool.query('select * from categories order by name,id')).rows}))
adminRoutes.post('/categories',async(req,res)=>{
 const {name}=input(z.object({name:smallText}),req.body)
 const {rows:[row]}=await pool.query('insert into categories(name) values($1) returning *',[name])
 res.status(201).json(row)
})
adminRoutes.patch('/categories/:id',async(req,res)=>{
 const {name,active}=input(z.object({name:smallText.optional(),active:z.boolean().optional()}),req.body)
 const {rows:[row]}=await pool.query('update categories set name=coalesce($2,name),active=coalesce($3,active) where id=$1 returning *',[input(uuid,req.params.id),name??null,active??null])
 if(!row)missing()
 res.json(row)
})
adminRoutes.get('/events',async(req,res)=>{
 const page=input(paging,req.query)
 const result=await transaction(pool,admin(req),async db=>(await db.query(`select (select count(*)::int from events) total,
  coalesce((select jsonb_agg(t) from (select e.id,e.institution_id,e.title,e.status,e.version,e.demo from events e
    order by e.updated_at desc,e.id limit $1 offset $2) t),'[]') items`,[page.pageSize,offset(page)])).rows[0])
 res.json({...result,...page})
})
adminRoutes.get('/reports',async(req,res)=>{
 const current=admin(req)
 const result=await transaction(pool,current,db=>db.query(`select r.*,e.title from event_reports r join events e on e.id=r.event_id
  order by r.created_at desc,r.id limit 100`))
 res.json({items:result.rows})
})
adminRoutes.patch('/reports/:id',async(req,res)=>{
 const current=admin(req)
 const {status}=input(z.object({status:z.enum(['open','in_review','resolved','rejected'])}),req.body)
 const result=await transaction(pool,current,db=>db.query(`update event_reports set status=$2,reviewed_by=$3,reviewed_at=now() where id=$1 returning *`,
  [input(uuid,req.params.id),status,current.id]))
 if(!result.rowCount)missing()
 res.json(result.rows[0])
})
adminRoutes.get('/statistics',async(req,res)=>{
 const dates=input(z.object({from:isoDate.optional(),to:isoDate.optional()}),req.query)
 if(dates.from||dates.to){
  const {rows:[row]}=await reports.query('select sana_period_statistics($1,$2) data',[dates.from??null,dates.to??null])
  res.json(row.data);return
 }
 const [{rows:[summary]},{rows:popular},{rows:categories},{rows:[period]}]=await Promise.all([
  reports.query('select * from v_platform_statistics'),
  reports.query('select * from v_popular_events order by views desc,id limit 100'),
  reports.query('select * from v_category_statistics order by views desc,id'),
  reports.query('select sana_period_statistics(null,null) data'),
 ])
 res.json({summary,popular,categories,institutions:period.data.institutions})
})