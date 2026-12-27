import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import test from 'node:test'

test('Compose çözümlenmiş servisler, sağlık kontrolleri ve web ayarları',()=>{
  const standalone=process.env.COMPOSE_CLI
  const tile='https://example.invalid/tiles/{z}/{x}/{y}.png'
  const attribution='Sana Uygun doğrulama haritası'
  const publisherToken='test-only-publisher-token'
  const env={...process.env,SANA_WEB_PORT:'48317',VITE_MAP_TILE_URL:tile,VITE_MAP_ATTRIBUTION:attribution,
    ETKINLIK_IO_TOKEN:publisherToken}
  delete env.ORS_BASE_URL
  const output=execFileSync(standalone??'docker',[
    ...(standalone?[]:['compose']),'--env-file','.env.example','config','--format','json',
  ],{encoding:'utf8',env})
  const {services}=JSON.parse(output)
  for(const name of ['db','api-gateway','web'])assert.ok(services[name].healthcheck?.test?.length,name)
  assert.equal(services.web.environment.VITE_MAP_TILE_URL,tile)
  assert.equal(services.web.environment.VITE_MAP_ATTRIBUTION,attribution)
  assert.equal(services.web.depends_on['api-gateway'].condition,'service_healthy')
  assert.match(services.db.healthcheck.test[1],/pg_isready -h 127\.0\.0\.1/)
  for(const [name,service] of Object.entries(services)){
    assert.equal(Boolean(service.ports?.length),name==='web',name)
    assert.equal(service.environment?.ETKINLIK_IO_TOKEN,name==='migrate'?publisherToken:undefined,name)
  }
  assert.equal(services.web.ports[0].host_ip,'127.0.0.1')
  assert.equal(String(services.web.ports[0].published),'48317')
  assert.equal(services['recommendation-grpc'].environment.ORS_BASE_URL,'https://api.heigit.org/openrouteservice')
  console.log('Web harita ayarları, 3 healthcheck, 8 servis, loopback web portu ve güncel ORS adresi doğrulandı.')
})
