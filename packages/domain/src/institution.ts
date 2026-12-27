import { z } from 'zod'
import { AppError } from './runtime.ts'

const text=z.string().trim().min(1).max(180)
const nullable={
 districtId:z.guid(),venueId:z.guid(),startsAt:z.iso.datetime({offset:true}),endsAt:z.iso.datetime({offset:true}),
 feeMinor:z.coerce.number().int().min(0).max(999_999_999_999),capacity:z.coerce.number().int().positive(),
 minAge:z.coerce.number().int().min(0).max(120),maxAge:z.coerce.number().int().min(0).max(120),
 applicationDeadline:z.iso.datetime({offset:true}),applicationUrl:z.url().max(2048),accessibilityInfo:z.string().trim().max(1000),
}
const clearable=Object.keys(nullable) as [keyof typeof nullable,...(keyof typeof nullable)[]]
const list=<T>(item:z.ZodType<T>,max:number)=>z.preprocess(value=>Array.isArray(value)?value:value==null?[]:[value],z.array(item).max(max))
export const eventInput=z.object({
 categoryId:z.guid(),cityId:z.guid(),title:text,description:z.string().trim().min(1).max(8000),
 ...nullable,applicationRequired:z.enum(['yes','no','unknown']),requirementsStatus:z.enum(['complete','unknown']),
 environment:z.enum(['indoor','outdoor','unknown']),status:z.enum(['draft','published']),
 clear:list(z.enum(clearable),16),requirements:list(z.object({
  kind:z.enum(['occupation','education','manual']),value:text.optional(),description:text,operator:z.enum(['eq','neq','manual']),required:z.boolean(),
 }),40),documents:list(z.object({name:text,required:z.boolean()}),40),interestIds:list(z.guid(),40),
 replaceRequirements:z.boolean(),replaceDocuments:z.boolean(),replaceInterests:z.boolean(),
}).partial().strict()
export type EventInput=z.infer<typeof eventInput>
const snake=(key:string)=>key.replace(/[A-Z]/g,l=>'_'+l.toLowerCase())
const camel=(key:string)=>key.replace(/_([a-z])/g,(_,l:string)=>l.toUpperCase())
export function eventSql(p:EventInput) {
 const {clear,replaceRequirements,replaceDocuments,replaceInterests,feeMinor,requirements,documents,interestIds,...values}=p
 const normalized:Record<string,unknown>=Object.fromEntries(Object.entries(values).map(([key,value])=>[snake(key),value]))
 for(const key of clear ?? [])normalized[key==='feeMinor'?'fee':snake(key)]=null
 if(feeMinor!==undefined)normalized.fee=feeMinor/100
 if(requirements||replaceRequirements)normalized.requirements=requirements ?? []
 if(documents||replaceDocuments)normalized.documents=documents ?? []
 if(interestIds||replaceInterests)normalized.interest_ids=interestIds ?? []
 return normalized
}
export function eventWire(row:any) {
 const {id,institution_id,version,demo,updated_at,requirements,documents,interest_ids,fee}=row
 const values:Record<string,unknown>={id,institutionId:institution_id,version,demo,updatedAt:new Date(updated_at).toISOString(),requirements,documents,interestIds:interest_ids}
 for(const key of ["categoryId","cityId","districtId","venueId","title","description","startsAt","endsAt","capacity","minAge","maxAge","applicationRequired","applicationDeadline","applicationUrl","requirementsStatus","environment","accessibilityInfo","status"]) {
  const val=row[snake(key)]
  if(val!=null)values[key]=val instanceof Date?val.toISOString():val
 }
 if(fee!=null)values.feeMinor=Math.round(Number(fee)*100)
 return values
}
export function wireCamel(row:Record<string,unknown>) {
 return Object.fromEntries(Object.entries(row).filter(([,value])=>value!=null).map(([key,value])=>[camel(key),value]))
}
export function checkedUrl(raw:string,hosts:string[],demo:boolean) {
 let url:URL
 try { url=new URL(raw) } catch { throw new AppError(422,'INVALID_URL','Bağlantıyı kontrol edin.') }
 if(url.protocol!=='https:' || url.username || url.password || url.port || !url.hostname.includes('.') ||
    !(hosts.includes(url.hostname)||demo&&url.hostname==='example.org'))
   throw new AppError(422,'UNAPPROVED_HOST','Bağlantı izinli bir kurum alan adında olmalı.')
 return url.href
}
