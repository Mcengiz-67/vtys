import type { Request, Response, NextFunction } from 'express'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { database, transaction } from '../../../packages/data-access/src/db.ts'
import type { Actor } from '../../../packages/data-access/src/db.ts'
import { AppError, asAppError, verifyActor } from '../../../packages/domain/src/runtime.ts'

export const pool = database('GATEWAY_DB_URL')
export const uuid = z.guid()
export const smallText = z.string().trim().min(1).max(180)
export const isoDate = z.iso.date()
export const instant = z.iso.datetime({offset:true})
export const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/)
export const paging = z.object({
  page:z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize:z.coerce.number().int().min(1).max(100).default(20),
})
export type Page = z.infer<typeof paging>
export const offset = (page:Page) => (page.page-1)*page.pageSize

export function input<T>(schema:z.ZodType<T>, data:unknown):T {
  const result=schema.safeParse(data)
  if (!result.success) throw new AppError(422,'INVALID_INPUT','Alanları kontrol edin.',result.error.issues.map(i=>({field:i.path.join('.'),message:i.message})))
  return result.data
}
export function actor(req:Request):Actor|null { return req.res?.locals.actor ?? null }
export function authenticated(req:Request):Actor {
  const value=actor(req)
  if (!value) throw new AppError(401,'UNAUTHENTICATED','Bu işlem için giriş yapın.')
  return value
}
export function admin(req:Request):Actor {
  const value=authenticated(req)
  if(value.role!=='admin') throw new AppError(403,'FORBIDDEN','Yönetici yetkisi gerekli.')
  return value
}
export function missing(message='Kayıt bulunamadı.'):never { throw new AppError(404,'NOT_FOUND',message) }
export function minUnits(value:unknown) { return value==null ? null : Math.round(Number(value)*100) }

export async function context(req:Request,res:Response,next:NextFunction) {
  res.locals.requestId=randomUUID()
  res.set('x-request-id',res.locals.requestId)
  const authorization=req.get('authorization')
  if (authorization) {
    if (!authorization.startsWith('Bearer ')) throw new AppError(401,'UNAUTHENTICATED','Geçerli oturum gerekli.')
    const current=verifyActor(authorization.slice(7),'sana-web','JWT_SECRET')
    const row=await transaction(pool,current,async db=>(await db.query('select id,role,status from users where id=$1',[current.id])).rows[0])
    if (!row || row.status!=='active') throw new AppError(401,'UNAUTHENTICATED','Hesap etkin değil.')
    res.locals.actor={id:row.id,role:row.role}
  }
  next()
}
export function handleError(error:unknown,_req:Request,res:Response,_next:NextFunction) {
  void _next
  const formatted=asAppError(error)
  if(formatted.status===500) console.error('request failed',res.locals.requestId,(error as {code?:string}).code ?? (error as Error).name)
  res.status(formatted.status).json({code:formatted.code,message:formatted.message,details:formatted.details,requestId:res.locals.requestId})
}
