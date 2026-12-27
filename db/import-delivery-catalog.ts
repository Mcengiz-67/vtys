import { readFile } from 'node:fs/promises'
import { database, transaction } from '../packages/data-access/src/db.ts'

const file = new URL('./delivery-catalog.json', import.meta.url)
const snapshot = JSON.parse(await readFile(file, 'utf8'))
if (snapshot.version !== 1 || !Array.isArray(snapshot.events) || !snapshot.events.length) {
  throw new Error('Teslim katalog dosyası geçersiz.')
}

const db = database('DATABASE_MIGRATION_URL')
try {
  const counts = await transaction(db, null, async client => {
    await client.query("select pg_advisory_xact_lock(hashtext('sana:delivery-catalog'))")
    await client.query(`insert into institutions (id,name,city_id,official_url,verification_status,active)
      select id,name,city_id,official_url,verification_status,active
      from jsonb_populate_recordset(null::institutions,$1::jsonb)
      on conflict do nothing`, [JSON.stringify(snapshot.institutions)])
    await client.query(`insert into venues (id,district_id,name,address,latitude,longitude,accessibility_info)
      select id,district_id,name,address,latitude,longitude,accessibility_info
      from jsonb_populate_recordset(null::venues,$1::jsonb)
      on conflict do nothing`, [JSON.stringify(snapshot.venues)])
    const events = await client.query(`insert into events (id,institution_id,category_id,city_id,district_id,venue_id,title,
      description,starts_at,ends_at,fee,capacity,min_age,max_age,application_required,application_deadline,application_url,
      requirements_status,environment,accessibility_info,published_at,updated_at,source,status)
      select id,institution_id,category_id,city_id,district_id,venue_id,title,description,starts_at,ends_at,fee,capacity,
        min_age,max_age,application_required,application_deadline,application_url,requirements_status,environment,
        accessibility_info,published_at,updated_at,source,'published'
      from jsonb_populate_recordset(null::events,$1::jsonb)
      on conflict do nothing`, [JSON.stringify(snapshot.events)])
    const sources = await client.query(`insert into event_source_details (event_id,external_id,source_name,source_url,license_url,
      image_url,source_category,admission,venue_name,venue_address,latitude,longitude,time_precision,synced_at)
      select event_id,external_id,source_name,source_url,license_url,image_url,source_category,admission,venue_name,
        venue_address,latitude,longitude,time_precision,synced_at
      from jsonb_populate_recordset(null::event_source_details,$1::jsonb)
      on conflict do nothing`, [JSON.stringify(snapshot.sources)])
    return { snapshot: snapshot.events.length, inserted: events.rowCount, sourceLinks: sources.rowCount }
  })
  console.log('Teslim kataloğu hazır', counts)
} finally {
  await db.end()
}
