import grpc from '@grpc/grpc-js'
import { z } from 'zod'
import { database,transaction } from '../../../packages/data-access/src/db.ts'
import type { Actor } from '../../../packages/data-access/src/db.ts'
import type { PoolClient } from 'pg'
import { AppError,asAppError,verifyActor } from '../../../packages/domain/src/runtime.ts'
import { RecommendationService } from '../../../packages/contracts/grpc.ts'
import { alternatives,eventScore,recommendations } from './recommend.ts'
import { conflicts } from './conflicts.ts'
import { groupRecommendations } from './groups.ts'
import { buildPlan } from './planning.ts'

const pool=database('RECOMMENDATION_DB_URL')
const server=new grpc.Server({'grpc.max_receive_message_length':128*1024})
const statuses:Record<number,grpc.status>={
 401:grpc.status.UNAUTHENTICATED,403:grpc.status.PERMISSION_DENIED,404:grpc.status.NOT_FOUND,
 409:grpc.status.ABORTED,422:grpc.status.INVALID_ARGUMENT,503:grpc.status.UNAVAILABLE,
}
function secured(run:(db:PoolClient,actor:Actor,args:any)=>Promise<any>) {
 return (call:grpc.ServerUnaryCall<any,any>,cb:grpc.sendUnaryData<any>)=>{
  ;(async()=>{
   const actor=verifyActor(String(call.metadata.get('authorization')[0]??''),'sana-recommendation','RECOMMENDATION_SECRET')
   return transaction(pool,actor,db=>run(db,actor,call.request))
  })().then(result=>cb(null,result)).catch(error=>{
   const e=asAppError(error)
   if(e.status===500)console.error('RPC failed',(error as {code?:string}).code??(error as Error).name)
   cb({code:statuses[e.status]??grpc.status.INTERNAL,details:e.message})
  })
 }
}
function id(value:unknown){
 const result=z.guid().safeParse(value)
 if(!result.success)throw new AppError(422,'INVALID_ID','Kaynak kimliği geçersiz.')
 return result.data
}
server.addService(RecommendationService.service,{
 getRecommendations:secured((db,actor,args)=>recommendations(db,actor.id,{
  ...args,...(args.cityId?{cityId:id(args.cityId)}:{}),...(args.categoryId?{categoryId:id(args.categoryId)}:{}),
 })),
 scoreEvent:secured((db,actor,args)=>eventScore(db,actor.id,id(args.eventId))),
 checkEligibility:secured(async(db,actor,args)=>(await eventScore(db,actor.id,id(args.eventId))).eligibility),
 getAlternatives:secured((db,actor,args)=>alternatives(db,actor.id,id(args.eventId))),
 getGroupRecommendations:secured((db,actor,args)=>groupRecommendations(db,actor.id,id(args.groupId),args.cityId?id(args.cityId):undefined)),
 generateActivityPlan:secured((db,actor,args)=>buildPlan(db,actor.id,{...args,kind:'activity'},'generate')),
 generateTravelPlan:secured((db,actor,args)=>buildPlan(db,actor.id,{...args,kind:'travel'},'generate')),
 validatePlan:secured((db,actor,args)=>buildPlan(db,actor.id,args,'validate')),
 checkConflicts:secured((db,actor,args)=>conflicts(db,actor.id,id(args.eventId))),
 ready:(_call:unknown,cb:grpc.sendUnaryData<any>)=>pool.query('select 1').then(()=>cb(null,{ready:true}),()=>cb({code:grpc.status.UNAVAILABLE,details:'PostgreSQL unavailable'})),
})
server.bindAsync(process.env.GRPC_BIND??'0.0.0.0:50051',grpc.ServerCredentials.createInsecure(),error=>{if(error)throw error})
