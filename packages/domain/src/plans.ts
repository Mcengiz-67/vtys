import { z } from 'zod'
const id=z.guid()
const date=z.iso.date()
const hour=z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
const money=z.number().int().min(0).max(999999999999)
const point=z.object({latitude:z.number().min(-90).max(90),longitude:z.number().min(-180).max(180)})
const instant=z.iso.datetime({offset:true})
export const planItemInput=z.object({eventId:id.optional(),placeId:id.optional(),startsAt:instant,endsAt:instant})
 .refine(v=>Boolean(v.eventId)!==Boolean(v.placeId),'Etkinlik veya ziyaret noktası seçin')
export const planRequest=z.object({
 cityId:id,startDate:date,endDate:date,localStart:hour,localEnd:hour,budgetMinor:money,
 budgetScope:z.enum(['daily','period']),transportMode:z.enum(['foot','driving']),kind:z.enum(['activity','travel']),
 groupId:id.optional(),freeFirst:z.boolean().default(false),categoryIds:z.array(id).max(30).default([]),
 transportEstimateMinor:money.optional(),origin:point.optional(),destination:point.optional(),
 items:z.array(planItemInput).max(30).default([]),acceptUnknown:z.boolean().default(false),
}).refine(v=>[0,6].includes((+new Date(v.endDate)-+new Date(v.startDate))/86400000),'Bir gün veya yedi günlük kapsam gerekli')
 .refine(v=>v.localStart<v.localEnd,'Bitiş saati başlangıçtan sonra olmalı')
export type PlanRequest=z.infer<typeof planRequest>
export const asInstant=(date:string,time:string)=>new Date(date+'T'+time+':00+03:00')
export const dayOffset=(date:string,n:number)=>new Date(+new Date(date)+n*86400000).toISOString().slice(0,10)
export function budgetAllows(items:{feeMinor:number;day:string;travelCostMinor?:number}[],budget:number,scope:'daily'|'period'){
 const totals=new Map<string,number>()
 for(const item of items){
  const key=scope==='period'?'period':item.day
  const total=(totals.get(key)??0)+item.feeMinor+(item.travelCostMinor??0)
  if(total>budget)return false
  totals.set(key,total)
 }
 return true
}
export function overlaps(start:Date,end:Date,otherStart:Date,otherEnd:Date){
 return +start<+otherEnd&&+otherStart<+end
}
