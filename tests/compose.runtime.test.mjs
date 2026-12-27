import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:net'
import test from 'node:test'

test('Sıfırdan Compose kurulumu, sağlık ve uygulama üzerinden REST, SOAP ve gRPC', {timeout:900_000}, async()=>{
  const socket=createServer().listen(0,'127.0.0.1')
  await once(socket,'listening')
  const {port}=socket.address()
  await new Promise(resolve=>socket.close(resolve))
  const project='sana-check-'+randomBytes(5).toString('hex')
  const standalone=process.env.COMPOSE_CLI
  const compose=standalone??'docker'
  const args=[...(standalone?[]:['compose']),'--project-name',project,'--env-file','.env.example']
  const testPassword=randomBytes(24).toString('hex')
  const authSecret=()=>randomBytes(36).toString('hex')
  const dbUrl=user=>`postgresql://${user}:${testPassword}@db:5432/sana`
  const origin=`http://127.0.0.1:${port}`
  const env={...process.env,SANA_WEB_PORT:String(port),WEB_ORIGIN:origin,
    POSTGRES_DB:'sana',POSTGRES_USER:'postgres',POSTGRES_PASSWORD:testPassword,
    DATABASE_MIGRATION_URL:dbUrl('postgres'),GATEWAY_DB_URL:dbUrl('db_gateway'),REPORT_DB_URL:dbUrl('db_report_reader'),
    INSTITUTION_DB_URL:dbUrl('db_institution'),RECOMMENDATION_DB_URL:dbUrl('db_recommendation'),WORKER_DB_URL:dbUrl('db_worker'),
    JWT_SECRET:authSecret(),INSTITUTION_SECRET:authSecret(),RECOMMENDATION_SECRET:authSecret(),DEMO_PASSWORD:testPassword,SHOW_DEMO_CATALOG:'1',
    DEMO_ANCHOR_DATE:new Date().toISOString().slice(0,10),ORS_API_KEY:'',ORS_BASE_URL:'https://api.heigit.org/openrouteservice',
    VITE_PUBLIC_API_BASE:'/api/v1',
  }
  async function run(...command){
    const child=spawn(compose,[...args,...command],{env,stdio:['ignore','inherit','inherit']})
    const [code]=await once(child,'close')
    assert.equal(code,0,`Compose ${command.join(' ')} başarısız.`)
  }
  async function api(path,{token,body}={}){
    const response=await fetch(origin+'/api/v1'+path,{method:body?'POST':'GET',headers:{
      Origin:origin,...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{}),
    },...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(12_000)})
    assert.ok(response.ok,`${path} HTTP ${response.status}`)
    return response.json()
  }
  const login=email=>api('/auth/login',{body:{email,password:testPassword}})
  await run('ps')
  try{
    await run('up','-d','--wait','db')
    await run('run','--build','--rm','migrate')
    await run('run','--build','--rm','seed')
    await run('up','--build','--wait','--wait-timeout','150','web','api-gateway','institution-soap','recommendation-grpc','notification-worker')
    const health=await fetch(origin+'/health/ready',{signal:AbortSignal.timeout(8000)})
    assert.ok(health.ok)
    const rest=await api('/events?pageSize=2')
    assert.ok(rest.items.length)
    const staff=await login('kurum1@example.org')
    const account=await api('/auth/me',{token:staff.accessToken})
    assert.ok(account.memberships.length)
    const institution=await api(`/institutions/${account.memberships[0].institution_id}/events`,{token:staff.accessToken})
    assert.ok(institution.items.length)
    const citizen=await login('ahmet@example.org')
    const personal=await api('/recommendations?limit=2',{token:citizen.accessToken})
    assert.ok(personal.items.length)
    const cities=await api('/cities')
    const manisa=cities.items.find(city=>city.name==='Manisa')
    assert.ok(manisa)
    const day=new Date(Date.now()+15*86400000).toISOString().slice(0,10)
    const trip=await api('/plans/generate',{token:citizen.accessToken,body:{
      kind:'travel',cityId:manisa.id,startDate:day,endDate:day,localStart:'09:00',localEnd:'20:00',
      budgetMinor:50000,budgetScope:'daily',transportMode:'foot',
    }})
    assert.ok(trip.items.length)
    assert.equal(trip.transportUnknown,true)
    assert.deepEqual(trip.route,[])
    console.log('Compose: sağlık, katalog REST, kurum SOAP, öneri gRPC ve anahtarsız gezi akışları geçti.')
  }finally{
    await run('down','--volumes','--remove-orphans')
  }
})
