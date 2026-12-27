import type { PoolClient } from 'pg'
import { afterEach,describe,expect,it,vi } from 'vitest'
import { routes } from '../../packages/integrations/src/providers.ts'

const points=[{latitude:38.6205,longitude:27.4264},{latitude:38.6265,longitude:27.4333}]
const db={query:vi.fn(async()=>({rows:[]}))} as unknown as PoolClient

afterEach(()=>{
 vi.unstubAllEnvs()
 vi.unstubAllGlobals()
})

describe('HeiGIT rota uç noktası',()=>{
 it.each([undefined,'https://api.heigit.org/openrouteservice/','https://api.openrouteservice.org'])('HTTPS matris isteğini güncel adrese gönderir (%s)',async(base)=>{
  vi.stubEnv('ORS_BASE_URL',base)
  vi.stubEnv('ORS_API_KEY','test-key')
  const fetch=vi.fn(async()=>Response.json({durations:[[0,100],[100,0]],distances:[[0,200],[200,0]]}))
  vi.stubGlobal('fetch',fetch)

  expect((await routes(db,points,'foot')).duration(0,1)).toBe(100)
  expect(fetch).toHaveBeenCalledExactlyOnceWith('https://api.heigit.org/openrouteservice/v2/matrix/foot-walking',expect.objectContaining({
   method:'POST',redirect:'error',headers:{Authorization:'test-key','Content-Type':'application/json'},
  }))
 })

 it.each([
  [undefined,''],
  ['https://api.openrouteservice.org',''],
  ['http://api.heigit.org/openrouteservice','test-key'],
  ['https://api.heigit.org','test-key'],
 ])('anahtarsız veya geçersiz barındırılan ayarla ağ isteği yapmaz (%s)',async(base,key)=>{
  vi.stubEnv('ORS_BASE_URL',base)
  vi.stubEnv('ORS_API_KEY',key)
  const fetch=vi.fn()
  vi.stubGlobal('fetch',fetch)

  expect((await routes(db,points,'foot')).state).toBe('unknown')
  expect(fetch).not.toHaveBeenCalled()
 })
})
