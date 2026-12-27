import { afterEach,describe,expect,it,vi } from 'vitest'
import { databaseUrl } from '../../packages/data-access/src/db.ts'

describe('PostgreSQL bağlantı seçimi',()=>{
 afterEach(()=>vi.unstubAllEnvs())
 it('Compose içinde loopback adresini DB servisinin iç portuna taşır',()=>{
  vi.stubEnv('IN_COMPOSE','1')
  for(const host of ['localhost','127.0.0.1','[::1]']){
   vi.stubEnv('TEST_SANA_DATABASE_URL',`postgresql://demo:sample@${host}:55432/sana`)
   expect(databaseUrl('TEST_SANA_DATABASE_URL')).toBe('postgresql://demo:sample@db:5432/sana')
  }
 })
 it('yerel ve açıkça tanımlı diğer veritabanı adreslerini kullanır',()=>{
  vi.stubEnv('IN_COMPOSE','0')
  vi.stubEnv('TEST_SANA_DATABASE_URL','postgresql://demo:sample@localhost:55432/sana')
  expect(databaseUrl('TEST_SANA_DATABASE_URL')).toBe('postgresql://demo:sample@localhost:55432/sana')
  vi.stubEnv('IN_COMPOSE','1')
  vi.stubEnv('TEST_SANA_DATABASE_URL','postgresql://demo:sample@remote.invalid:6432/sana')
  expect(databaseUrl('TEST_SANA_DATABASE_URL')).toBe('postgresql://demo:sample@remote.invalid:6432/sana')
 })
})
