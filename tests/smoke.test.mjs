import test from 'node:test'
import assert from 'node:assert/strict'

const base = process.env.SMOKE_BASE_URL ?? 'http://localhost:4000'
test('gateway live and PostgreSQL ready', async () => {
  for (const name of ['live', 'ready']) {
    const response = await fetch(new URL(`/health/${name}`, base), { signal: AbortSignal.timeout(5000) })
    assert.equal(response.status,200)
    assert.equal((await response.json()).status,name)
  }
})
