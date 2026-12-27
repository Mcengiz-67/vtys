import { randomBytes } from 'node:crypto'

const secret = () => randomBytes(32).toString('hex')
const databaseUrl = (role, password) => `postgresql://${role}:${password}@localhost:5432/sana`
const postgres = secret()
const istanbulDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' }).format(new Date())
const config = {
  POSTGRES_DB: 'sana',
  POSTGRES_USER: 'postgres',
  POSTGRES_PASSWORD: postgres,
  DATABASE_MIGRATION_URL: databaseUrl('postgres', postgres),
  GATEWAY_DB_URL: databaseUrl('db_gateway', secret()),
  REPORT_DB_URL: databaseUrl('db_report_reader', secret()),
  INSTITUTION_DB_URL: databaseUrl('db_institution', secret()),
  RECOMMENDATION_DB_URL: databaseUrl('db_recommendation', secret()),
  WORKER_DB_URL: databaseUrl('db_worker', secret()),
  JWT_SECRET: secret(),
  INSTITUTION_SECRET: secret(),
  RECOMMENDATION_SECRET: secret(),
  SANA_WEB_PORT: '5173',
  WEB_ORIGIN: 'http://localhost:5173',
  ORS_API_KEY: '',
  ETKINLIK_IO_TOKEN: '',
  DEMO_PASSWORD: secret().slice(0, 24),
  DEMO_ANCHOR_DATE: istanbulDate,
  SHOW_DEMO_CATALOG: '0',
}

for (const [key, value] of Object.entries(config)) console.log(`${key}=${value}`)
