import jwt from 'jsonwebtoken'
import type { Actor } from '../../data-access/src/db.ts'

export class AppError extends Error {
  status: number
  code: string
  details?: unknown
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.status=status
    this.code=code
    this.details=details
  }
}
export function secret(key: string) {
  const value = process.env[key]
  if (!value || value.length<32) throw new Error(`${key} en az 32 karakter olmalı`)
  return value
}
const subject = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i
export function signActor(actor: Actor, audience: string, key: string, seconds=30) {
  return jwt.sign({role:actor.role},secret(key),{
    audience,issuer:'sana-gateway',subject:actor.id,expiresIn:seconds,algorithm:'HS256',
  })
}
export function verifyActor(raw: string, audience: string, key: string): Actor {
  try {
    const info = jwt.verify(raw,secret(key),{audience,issuer:'sana-gateway',algorithms:['HS256']})
    if (typeof info==='string' || typeof info.sub!=='string' || !subject.test(info.sub) ||
      !['citizen','institution','admin'].includes(info.role)) throw new Error('actor')
    return { id:info.sub, role:info.role }
  } catch {
    throw new AppError(401,'UNAUTHENTICATED','Geçerli oturum gerekli.')
  }
}
export function asAppError(error: unknown): AppError {
  if (error instanceof AppError) return error
  const raw = error as {code?:string,type?:string}
  if (raw.type==='entity.too.large') return new AppError(413,'TOO_LARGE','İstek boyutu çok büyük.')
  if (raw.type==='entity.parse.failed') return new AppError(422,'INVALID_INPUT','JSON içeriği geçersiz.')
  return ({
    '42501':new AppError(403,'FORBIDDEN','Bu işlemi yapmaya yetkiniz yok.'),
    P0002:new AppError(404,'NOT_FOUND','Kayıt bulunamadı.'),
    '23505':new AppError(409,'DUPLICATE','Bu kayıt zaten var.'),
    '40001':new AppError(409,'STALE_VERSION','Kayıt değişti. Veriyi yenileyin.'),
    '23503':new AppError(422,'INVALID_REFERENCE','Bağlı kayıt bulunamadı veya uyumsuz.'),
    '23514':new AppError(422,'INVALID_INPUT','Gönderilen değerler iş kurallarıyla uyuşmuyor.'),
    '23502':new AppError(422,'REQUIRED','Zorunlu alan eksik.'),
    '22P02':new AppError(422,'INVALID_INPUT','Gönderilen değer geçersiz.'),
  } as Record<string,AppError>)[raw.code ?? ''] ?? new AppError(500,'INTERNAL','İşlem tamamlanamadı.')
}
