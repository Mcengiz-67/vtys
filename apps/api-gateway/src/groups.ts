import { Router } from 'express'
import { createHash,randomBytes } from 'node:crypto'
import { z } from 'zod'
import { transaction } from '../../../packages/data-access/src/db.ts'
import { AppError } from '../../../packages/domain/src/runtime.ts'
import { authenticated,input,pool,smallText,uuid } from './http.ts'
import { rpc } from './recommendations.ts'

export const groupRoutes=Router()
const digest=(v:string)=>createHash('sha256').update(v).digest('hex')
groupRoutes.get('/groups',async(req,res)=>{
 const user=authenticated(req)
 const {rows}=await transaction(pool,user,db=>db.query(`select g.*,m.consent_at,m.status,
  (select count(*)::int from shared_group_members x where x.group_id=g.id and x.status='active') members_count
  from shared_groups g join shared_group_members m on m.group_id=g.id and m.user_id=$1
  where g.active and g.expires_at>now() and m.status='active' order by g.title,g.id`,[user.id]))
 res.json({items:rows})
})
groupRoutes.post('/groups',async(req,res)=>{
 const user=authenticated(req),{title}=input(z.object({title:smallText}),req.body)
 const group=await transaction(pool,user,async db=>{
  const {rows:[g]}=await db.query("insert into shared_groups(owner_id,title,expires_at) values($1,$2,now()+interval '30 days') returning *",[user.id,title])
  await db.query('insert into shared_group_members(group_id,user_id) values($1,$2)',[g.id,user.id])
  return g
 })
 res.status(201).json(group)
})
groupRoutes.post('/groups/:id/invite',async(req,res)=>{
 const user=authenticated(req),id=input(uuid,req.params.id)
 const token=randomBytes(32).toString('base64url')
 const row=await transaction(pool,user,async db=>{
  const {rows:[g]}=await db.query('select id from shared_groups where id=$1 and owner_id=$2 and active and expires_at>now()',[id,user.id])
  if(!g)throw new AppError(403,'GROUP_OWNER','Yalnız grup sahibi davet oluşturabilir.')
  return (await db.query(`insert into group_invites(group_id,token_hash,expires_at) values($1,$2,now()+interval '24 hours') returning expires_at`,
    [id,digest(token)])).rows[0]
 })
 res.status(201).json({token,expiresAt:row.expires_at})
})
groupRoutes.post('/groups/join',async(req,res)=>{
 const user=authenticated(req),{token}=input(z.object({token:z.string().regex(/^[\w-]{43}$/)}),req.body)
 const {rows:[row]}=await transaction(pool,user,db=>db.query('select sana_accept_invite($1) id',[digest(token)]))
 res.status(201).json(row)
})
for(const action of ['consent','leave']){
 groupRoutes.post('/groups/:id/'+action,async(req,res)=>{
  const user=authenticated(req),id=input(uuid,req.params.id)
  const consent=action==='consent'?input(z.object({consent:z.boolean()}),req.body).consent:false
  const {rows:[out]}=await transaction(pool,user,db=>db.query('select sana_group_membership($1,$2,$3) version',[id,consent,action==='leave']))
  res.json(out)
 })
}
groupRoutes.get('/groups/:id/recommendations',async(req,res)=>{
 const user=authenticated(req)
 const {cityId}=input(z.object({cityId:uuid.optional()}),req.query)
 res.json(await rpc(user,'getGroupRecommendations',{groupId:input(uuid,req.params.id),cityId}))
})
