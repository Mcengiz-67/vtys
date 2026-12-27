import { readFile } from 'node:fs/promises'
import argon2 from 'argon2'
import pg from 'pg'
import { databaseUrl } from '../packages/data-access/src/db.ts'

const password = process.env.DEMO_PASSWORD
const database = new URL(databaseUrl('DATABASE_MIGRATION_URL'))
if (!password || password.length<12) throw new Error('Demo için en az 12 karakterli DEMO_PASSWORD gerekli')
if (process.env.NODE_ENV==='production') throw new Error('Demo seed yalnız geliştirme ortamında çalıştırılır')
const db = new pg.Client({connectionString:database.toString()})
await db.connect()
try {
  await db.query('begin')
  await db.query("select pg_advisory_xact_lock(hashtext('sana:seed'))")
  await db.query("insert into demo_config(name,value) values('anchor',$1::date::text) on conflict do nothing",
    [process.env.DEMO_ANCHOR_DATE ?? '2026-12-14'])
  await db.query("select set_config('sana.demo_hash',$1,true)",[await argon2.hash(password,{type:argon2.argon2id})])
  await db.query(await readFile(new URL('./seeds/001_demo.sql',import.meta.url),'utf8'))
  await db.query('commit')
  const {rows:[counts]} = await db.query(`select (select count(*) from cities) cities,(select count(*) from categories) categories,
    (select count(*) from institutions where demo) demo_institutions,(select count(*) from events where demo) demo_events,
    (select count(*) from places where demo) demo_places`)
  console.log(counts)
} catch (error) {
  await db.query('rollback')
  throw error
} finally { await db.end() }
