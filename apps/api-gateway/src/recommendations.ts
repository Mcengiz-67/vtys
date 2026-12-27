import { Router } from 'express'
import grpc from '@grpc/grpc-js'
import { z } from 'zod'
import { RecommendationService } from '../../../packages/contracts/grpc.ts'
import { AppError,signActor } from '../../../packages/domain/src/runtime.ts'
import type { Actor } from '../../../packages/data-access/src/db.ts'
import { authenticated,input,uuid,pool,smallText,missing } from './http.ts'
import { transaction } from '../../../packages/data-access/src/db.ts'

const client=new RecommendationService(process.env.RECOMMENDATION_TARGET??'127.0.0.1:50051',grpc.credentials.createInsecure())
const planningCalls=new Set(['generateActivityPlan','generateTravelPlan','validatePlan'])
export function rpc(user:Actor|null,name:string,args:object):Promise<any> {
 const metadata=new grpc.Metadata()
 if(user)metadata.add('authorization',signActor(user,'sana-recommendation','RECOMMENDATION_SECRET'))
 const timeout=name==='ready'?1400:planningCalls.has(name)?14000:6500
 return new Promise((resolve,reject)=>client[name](args,metadata,{deadline:Date.now()+timeout},(error:grpc.ServiceError|null,result:unknown)=>{
  if(!error)return resolve(result)
  const status=({3:422,5:404,7:403,10:409,16:401} as Record<number,number>)[error.code]??503
  reject(new AppError(status,status===503?'GRPC_UNAVAILABLE':'RECOMMENDATION_ERROR',
    status===503?'Öneri hizmetine ulaşılamadı.':error.details))
 }))
}
export const recommendationRoutes=Router()
recommendationRoutes.get('/recommendations',async(req,res)=>{
 const args=input(z.object({cityId:uuid.optional(),categoryId:uuid.optional(),limit:z.coerce.number().int().min(1).max(100).optional(),
  maxFeeMinor:z.coerce.number().int().min(0).optional()}),req.query)
 res.json(await rpc(authenticated(req),'getRecommendations',args))
})
for(const [path,method] of Object.entries({eligibility:'checkEligibility',alternatives:'getAlternatives',score:'scoreEvent'})){
 recommendationRoutes.get('/events/:id/'+path,async(req,res)=>{
  res.json(await rpc(authenticated(req),method,{eventId:input(uuid,req.params.id)}))
 })
}
const goal=z.object({title:smallText,status:z.enum(['active','completed']).default('active'),categories:z.array(uuid).max(30).default([])})
recommendationRoutes.get('/me/goals',async(req,res)=>{
 const user=authenticated(req)
 const items=await transaction(pool,user,async db=>(await db.query(`select g.*,coalesce((select array_agg(category_id order by category_id)
  from goal_categories where goal_id=g.id),'{}') categories from goals g where user_id=$1 order by g.title,g.id`,[user.id])).rows)
 res.json({items})
})
recommendationRoutes.post('/me/goals',async(req,res)=>{
 const user=authenticated(req),body=input(goal,req.body)
 const id=await transaction(pool,user,async db=>{
  const {rows:[g]}=await db.query('insert into goals(user_id,title,status) values($1,$2,$3) returning id',[user.id,body.title,body.status])
  await db.query('insert into goal_categories select $1,unnest($2::uuid[]) on conflict do nothing',[g.id,body.categories])
  return g.id
 })
 res.status(201).json({id,...body})
})
recommendationRoutes.patch('/me/goals/:id',async(req,res)=>{
 const user=authenticated(req),id=input(uuid,req.params.id),body=input(goal.partial(),req.body)
 await transaction(pool,user,async db=>{
  const {rowCount}=await db.query('update goals set title=coalesce($2,title),status=coalesce($3,status) where id=$1 and user_id=$4',
    [id,body.title??null,body.status??null,user.id])
  if(!rowCount)missing()
  if(body.categories){
   await db.query('delete from goal_categories where goal_id=$1',[id])
   await db.query('insert into goal_categories select $1,unnest($2::uuid[]) on conflict do nothing',[id,body.categories])
  }
 })
 res.json({id,...body})
})
recommendationRoutes.delete('/me/goals/:id',async(req,res)=>{
 const user=authenticated(req)
 const result=await transaction(pool,user,db=>db.query('delete from goals where id=$1 and user_id=$2',[input(uuid,req.params.id),user.id]))
 if(!result.rowCount)missing()
 res.status(204).end()
})
