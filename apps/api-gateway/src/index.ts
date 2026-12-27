import express from 'express'
import { readFile } from 'node:fs/promises'
import swagger from 'swagger-ui-express'
import { parse } from 'yaml'
import cookieParser from 'cookie-parser'
import { AppError,secret } from '../../../packages/domain/src/runtime.ts'
import { context,handleError,pool } from './http.ts'
import { auth } from './auth.ts'
import { catalog } from './catalog.ts'
import { institutions } from './institutions.ts'
import { adminRoutes } from './admin.ts'
import { recommendationRoutes,rpc } from './recommendations.ts'
import { activities } from './activity.ts'
import { groupRoutes } from './groups.ts'
import { planRoutes } from './plans.ts'

secret('JWT_SECRET')
const app=express()
app.disable('x-powered-by')
app.use((_req,res,next)=>{
  res.set({'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','X-Frame-Options':'DENY'})
  next()
})
app.get('/health/live', (_req,res)=>res.json({status:'live'}))
const ready=async (_req:express.Request,res:express.Response)=>{
  try { await Promise.all([pool.query('select 1'),rpc(null,'ready',{}),fetch((process.env.INSTITUTION_URL??'http://127.0.0.1:4001/soap').replace(/\/soap$/, '/health/ready'),{signal:AbortSignal.timeout(1500)}).then(r=>{if(!r.ok)throw new Error('SOAP ready')})]);res.json({status:'ready'}) }
  catch { res.status(503).json({status:'unavailable'}) }
}
app.get('/health/ready',ready)
const api=express.Router()
api.use(context,express.json({limit:'96kb'}),cookieParser())
api.get('/health/live',(_req,res)=>res.json({status:'live'}))
api.get('/health/ready',ready)
api.use('/auth',auth)
api.use(catalog,institutions,recommendationRoutes,activities,groupRoutes,planRoutes)
api.use('/admin',adminRoutes)
app.use('/api/v1',api)
const specification=parse(await readFile(new URL('../../../packages/contracts/openapi.yaml',import.meta.url),'utf8'))
app.get('/api/openapi.json',(_req,res)=>res.json(specification))
app.use('/docs/api',swagger.serve,swagger.setup(specification))
app.use((_req,_res,next)=>next(new AppError(404,'NOT_FOUND','İstek yolu bulunamadı.')))
app.use(handleError)
app.listen(Number(process.env.API_PORT ?? 4000),process.env.API_HOST ?? '0.0.0.0')
