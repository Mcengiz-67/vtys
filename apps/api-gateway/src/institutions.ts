import { Router } from 'express'
import { createClientAsync } from 'soap'
import type { Client } from 'soap'
import { z } from 'zod'
import { AppError,signActor } from '../../../packages/domain/src/runtime.ts'
import { eventInput } from '../../../packages/domain/src/institution.ts'
import type { Actor } from '../../../packages/data-access/src/db.ts'
import { authenticated,input,isoDate,paging,uuid } from './http.ts'

export const institutions=Router()
const soapUrl=process.env.INSTITUTION_URL ?? 'http://127.0.0.1:4001/soap'
let pending:Promise<Client>|undefined
export async function institutionCall(user:Actor,operation:string,args:Record<string,unknown>) {
 try {
  pending??=createClientAsync(soapUrl+'?wsdl',{endpoint:soapUrl,wsdl_options:{timeout:3000}}).catch(e=>{pending=undefined;throw e})
  const client=await pending
  const [body]=await client[operation+'Async'](args,{timeout:4000},{
    Authorization:'Bearer '+signActor(user,'sana-institution','INSTITUTION_SECRET'),
  })
  return body
 } catch(error) {
  const fault=(error as any).root?.Envelope?.Body?.Fault
  const status=Number(fault?.detail?.httpStatus)
  if([401,403,404,409,422].includes(status))throw new AppError(status,fault.detail.code,fault.faultstring)
  throw new AppError(503,'SOAP_UNAVAILABLE','Kurum hizmetine ulaşılamadı.')
 }
}
function panelActor(user:Actor) {
 if(user.role==='citizen')throw new AppError(403,'FORBIDDEN','Kurum yetkisi gerekli.')
 return user
}
function unpackEvent(event:any) {
 return {...event,documents:event?.documents??[],requirements:event?.requirements??[],interestIds:event?.interestIds??[]}
}
institutions.get('/institutions/:id/manage',async(req,res)=>{
 const {institution}=await institutionCall(panelActor(authenticated(req)),'GetInstitution',{institutionId:input(uuid,req.params.id)})
 res.json(institution)
})
institutions.get('/institutions/:id/events',async(req,res)=>{
 const result=await institutionCall(panelActor(authenticated(req)),'ListInstitutionEvents',{institutionId:input(uuid,req.params.id),...input(paging,req.query)})
 res.json({...result,items:(result.items??[]).map(unpackEvent)})
})
institutions.post('/institutions/:id/events',async(req,res)=>{
 const payload=input(eventInput.required({title:true,description:true,categoryId:true,cityId:true}),req.body)
 const {event}=await institutionCall(panelActor(authenticated(req)),'CreateEvent',{institutionId:input(uuid,req.params.id),payload})
 res.status(201).json(unpackEvent(event))
})
const edit=z.object({expectedVersion:z.number().int().positive(),payload:eventInput})
const transition=z.object({expectedVersion:z.number().int().positive(),reason:z.string().trim().max(500).optional()})
institutions.patch('/institutions/:id/events/:eventId',async(req,res)=>{
 const {event}=await institutionCall(panelActor(authenticated(req)),'UpdateEvent',{
  institutionId:input(uuid,req.params.id),eventId:input(uuid,req.params.eventId),...input(edit,req.body),
 })
 res.json(unpackEvent(event))
})
for(const [path,operation] of Object.entries({publish:'PublishEvent',cancel:'CancelEvent',archive:'ArchiveEvent'})) {
 institutions.post('/institutions/:id/events/:eventId/'+path,async(req,res)=>{
  const {event}=await institutionCall(panelActor(authenticated(req)),operation,{
    institutionId:input(uuid,req.params.id),eventId:input(uuid,req.params.eventId),...input(transition,req.body),
  })
  res.json(unpackEvent(event))
 })
}
institutions.get('/institutions/:id/statistics',async(req,res)=>{
 const filters=input(z.object({from:isoDate.optional(),to:isoDate.optional()}),req.query)
 const {statistics}=await institutionCall(panelActor(authenticated(req)),'GetStatistics',{institutionId:input(uuid,req.params.id),...filters})
 res.json(statistics)
})
