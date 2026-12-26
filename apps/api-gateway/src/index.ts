import express from 'express'
import { context,handleError } from './http.ts'
const app=express()
app.disable('x-powered-by')
app.get('/health/live',(_req,res)=>res.json({status:'live'}))
const api=express.Router()
api.use(context,express.json({limit:'96kb'}))
api.get('/health/live',(_req,res)=>res.json({status:'live'}))
app.use('/api/v1',api)
app.use(handleError)
app.listen(Number(process.env.API_PORT ?? 4000),process.env.API_HOST ?? '0.0.0.0')
