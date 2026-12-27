import { readdir, readFile } from 'node:fs/promises'
import pg from 'pg'
import { databaseUrl } from '../packages/data-access/src/db.ts'

const admin = databaseUrl('DATABASE_MIGRATION_URL')
const runtime = {
  db_gateway: 'GATEWAY_DB_URL', db_institution: 'INSTITUTION_DB_URL',
  db_recommendation: 'RECOMMENDATION_DB_URL', db_worker: 'WORKER_DB_URL',
  db_report_reader: 'REPORT_DB_URL',
}
const pool = new pg.Pool({ connectionString: admin, max: 1 })
const db = await pool.connect()
try {
  await db.query("select pg_advisory_lock(hashtext('sana:migrations'))")
  for (const role of ['db_migrator','db_auth_owner','db_mask_owner','db_group_owner', ...Object.keys(runtime)]) {
    if (!(await db.query('select 1 from pg_roles where rolname=$1',[role])).rowCount) {
      await db.query(`create role ${role} nologin nosuperuser nobypassrls`)
    }
  }
  for (const [role, env] of Object.entries(runtime)) {
    const configured = new URL(databaseUrl(env))
    if (configured.username !== role || !configured.password) throw new Error(`${env} rolü veya parolası hatalı`)
    const pwd = pg.escapeLiteral(decodeURIComponent(configured.password))
    await db.query(`alter role ${role} login password ${pwd}`)
  }
  await db.query('create extension if not exists pg_trgm')
  await db.query('revoke all on schema public from public')
  const databaseName = pg.escapeIdentifier((await db.query('select current_database() as name')).rows[0].name)
  await db.query(`grant create on database ${databaseName} to db_migrator`)
  await db.query('grant usage,create on schema public to db_migrator')
  await db.query('grant usage on schema public to db_auth_owner,db_mask_owner,db_group_owner,db_gateway,db_institution,db_recommendation,db_worker,db_report_reader')
  await db.query('grant db_auth_owner,db_mask_owner,db_group_owner to db_migrator')
  await db.query('grant create on schema public to db_auth_owner,db_mask_owner,db_group_owner')
  await db.query('set role db_migrator')
  await db.query('create table if not exists sana_migrations (name text primary key, applied_at timestamptz not null default now())')
  const folder = new URL('./migrations/', import.meta.url)
  for (const name of (await readdir(folder)).filter(name => name.endsWith('.sql')).sort()) {
    if ((await db.query('select 1 from sana_migrations where name=$1',[name])).rowCount) continue
    await db.query('begin')
    try {
      await db.query(await readFile(new URL(name, folder),'utf8'))
      await db.query('insert into sana_migrations(name) values($1)',[name])
      await db.query('commit')
      console.log(`applied ${name}`)
    } catch (error) {
      await db.query('rollback')
      throw error
    }
  }
  await db.query('reset role')
  await db.query('revoke create on schema public from db_auth_owner,db_mask_owner,db_group_owner')
  console.log('Migration hazır')
} finally {
  db.release()
  await pool.end()
}
