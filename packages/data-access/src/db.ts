import pg from 'pg'
import type { Pool, PoolClient } from 'pg'

export function databaseUrl(name: string): string {
  const input = process.env[name]
  if (!input) throw new Error(`${name} gerekli`)
  const url = new URL(input)
  if (process.env.IN_COMPOSE === '1' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    url.hostname = 'db'
    url.port = '5432'
  }
  return url.toString()
}

export function database(name: string): Pool {
  const connection = new URL(databaseUrl(name))
  if (process.env.SHOW_DEMO_CATALOG === '1') {
    const previous = connection.searchParams.get('options')
    connection.searchParams.set('options', [previous, '-c sana.show_demo_catalog=on'].filter(Boolean).join(' '))
  }
  return new pg.Pool({ connectionString: connection.toString(), max: 8, connectionTimeoutMillis: 3000 })
}

export interface Actor {
  id: string
  role: 'citizen' | 'institution' | 'admin'
}

export async function transaction<T>(
  pool: Pool, actor: Actor | null, run: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    await client.query("select set_config('sana.actor_id',$1,true)", [actor?.id ?? ''])
    const result = await run(client)
    await client.query('commit')
    return result
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}
