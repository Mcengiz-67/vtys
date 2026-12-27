import { Router } from 'express'
import type { Request, Response } from 'express'
import { randomBytes, randomUUID, createHash } from 'node:crypto'
import argon2 from 'argon2'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import type { PoolClient } from 'pg'
import { transaction } from '../../../packages/data-access/src/db.ts'
import type { Actor } from '../../../packages/data-access/src/db.ts'
import { AppError,signActor } from '../../../packages/domain/src/runtime.ts'
import { pool,input,authenticated,smallText } from './http.ts'

export const auth=Router()
const cookie='sana_refresh'
const cookieOptions={httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax' as const,path:'/api/v1/auth'}
const lifetime=14*86400*1000
const credentials=z.object({email:z.email().max(254).transform(e=>e.trim().toLowerCase()),password:z.string().min(12).max(128)})
const loginRate=rateLimit({windowMs:15*60*1000,limit:50,
  handler:(_req,res)=>res.status(429).json({code:'RATE_LIMIT',message:'Biraz sonra tekrar deneyin.',requestId:res.locals.requestId})})
const hash=(value:string)=>createHash('sha256').update(value).digest('hex')
const dummyHash=argon2.hash(randomBytes(32),{type:argon2.argon2id})

function requireOrigin(req:Request) {
  const origin=req.get('origin')
  const permitted=process.env.WEB_ORIGIN ?? 'http://localhost:5173'
  if (origin!==permitted) throw new AppError(403,'BAD_ORIGIN','İstek kaynağı doğrulanamadı.')
}
async function newSession(db:PoolClient,user:Actor,family=randomUUID()) {
  const token=randomBytes(32).toString('base64url')
  await db.query('insert into refresh_sessions(user_id,family_id,token_hash,expires_at) values($1,$2,$3,$4)',
    [user.id,family,hash(token),new Date(Date.now()+lifetime)])
  return token
}
function send(res:Response,user:Actor,token:string,status=200) {
  res.cookie(cookie,token,{...cookieOptions,maxAge:lifetime})
  res.status(status).json({user,accessToken:signActor(user,'sana-web','JWT_SECRET',600)})
}
auth.post('/register',loginRate,async(req,res)=>{
  requireOrigin(req)
  const body=input(credentials.extend({displayName:smallText}),req.body)
  const encoded=await argon2.hash(body.password,{type:argon2.argon2id})
  const result=await transaction(pool,null,async db=>{
    const {rows:[row]}=await db.query('select sana_register($1,$2) id',[body.email,encoded])
    const user={id:row.id,role:'citizen'} as const
    await db.query("select set_config('sana.actor_id',$1,true)",[user.id])
    await db.query('insert into user_profiles(user_id,display_name) values($1,$2)',[user.id,body.displayName])
    return {user,token:await newSession(db,user)}
  })
  send(res,result.user,result.token,201)
})
auth.post('/login',loginRate,async(req,res)=>{
  requireOrigin(req)
  const body=input(credentials,req.body)
  const {rows:[account]}=await pool.query('select * from sana_login($1)',[body.email])
  const valid=await argon2.verify(account?.password_hash ?? await dummyHash,body.password)
  if (!account || !valid || account.status!=='active') throw new AppError(401,'BAD_CREDENTIALS','E-posta veya parola geçersiz.')
  const user:Actor={id:account.id,role:account.role}
  send(res,user,await transaction(pool,user,db=>newSession(db,user)))
})
auth.get('/me',async(req,res)=>{
  const user=authenticated(req)
  const result=await transaction(pool,user,async db=>{
    const {rows:[profile]}=await db.query('select display_name,onboarding_done from user_profiles where user_id=$1',[user.id])
    const {rows:memberships}=await db.query(`select m.institution_id,i.name,m.permission
      from institution_members m join institutions i on i.id=m.institution_id
      where m.user_id=$1 and m.status='active' and i.active order by i.name`,[user.id])
    return {...user,...profile,memberships}
  })
  res.json(result)
})
async function refreshAction(req:Request,rotate:boolean) {
  requireOrigin(req)
  const raw=req.cookies[cookie]
  if(typeof raw!=='string' || raw.length!==43) return null
  const digest=hash(raw)
  return transaction(pool,null,async db=>{
    const {rows:[mapped]}=await db.query('select sana_refresh_owner($1) id',[digest])
    if(!mapped.id) return null
    await db.query("select set_config('sana.actor_id',$1,true)",[mapped.id])
    const {rows:[entry]}=await db.query('select * from refresh_sessions where token_hash=$1',[digest])
    if(!entry) return null
    await db.query("select pg_advisory_xact_lock(hashtextextended($1,0))",[entry.family_id])
    const {rows:[latest]}=await db.query('select * from refresh_sessions where id=$1 for update',[entry.id])
    if(!rotate || latest.used_at) {
      await db.query('update refresh_sessions set revoked_at=coalesce(revoked_at,now()) where family_id=$1',[entry.family_id])
      return null
    }
    if(latest.revoked_at || new Date(latest.expires_at).getTime()<=Date.now()) return null
    const {rows:[account]}=await db.query('select id,role,status from users where id=$1',[mapped.id])
    if(account?.status!=='active') return null
    await db.query('update refresh_sessions set used_at=now() where id=$1',[entry.id])
    const user:Actor={id:account.id,role:account.role}
    return {user,token:await newSession(db,user,entry.family_id)}
  })
}
auth.post('/refresh',async(req,res)=>{
  const result=await refreshAction(req,true)
  if(!result) {
    res.clearCookie(cookie,cookieOptions)
    throw new AppError(401,'INVALID_REFRESH','Oturum sona erdi. Yeniden giriş yapın.')
  }
  send(res,result.user,result.token)
})
auth.post('/logout',async(req,res)=>{
  await refreshAction(req,false)
  res.clearCookie(cookie,cookieOptions).status(204).end()
})
