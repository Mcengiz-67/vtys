import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import { createHash,randomUUID } from 'node:crypto'
import { database,transaction } from '../../packages/data-access/src/db.ts'

const migration=database('DATABASE_MIGRATION_URL')
const reporter=database('REPORT_DB_URL')
const gateway=database('GATEWAY_DB_URL')
const institution=database('INSTITUTION_DB_URL')
const recommendation=database('RECOMMENDATION_DB_URL')
const id=(kind:string,n:number)=>{
 const hash=createHash('md5').update(`sana-demo:${kind}:${n}`).digest('hex')
 return hash.replace(/^(........)(....)(....)(....)(............)$/,'$1-$2-$3-$4-$5')
}
const me={id:id('user',1),role:'citizen' as const}
const teenager={id:id('user',2),role:'citizen' as const}
const editor={id:id('user',6),role:'institution' as const}
const target=id('inst',1)
const views=['v_active_events','v_event_details','v_popular_events','v_institution_statistics','v_category_statistics','v_platform_statistics','v_masked_users']
after(async()=>{await Promise.all([migration,reporter,gateway,institution,recommendation].map(p=>p.end()))})

test('PG 17, ilişkisel varlıklar, temel anahtarlar ve yedi view',async()=>{
 const db=await migration.connect()
 try {
  const {rows:[{server_version_num}]}=await db.query('show server_version_num')
  assert.match(server_version_num,/^17/)
  const {rows:[inventory]}=await db.query(`select
  (select count(*)::int from information_schema.tables where table_schema='public' and table_type='BASE TABLE') tables,
  (select count(*)::int from pg_constraint where contype='f' and connamespace='public'::regnamespace) foreign_keys,
  (select count(*)::int from information_schema.views where table_schema='public' and table_name=any($1)) views`,[views])
  assert.ok(inventory.tables>=6);assert.ok(inventory.foreign_keys>=20);assert.equal(inventory.views,7)
  console.log({server_version_num,...inventory})
 } finally {db.release()}
})
test('Yetkili roller yedi view sorgular; ham kullanıcı ve oturum erişimi reddedilir',async()=>{
 for(const view of views) {
  const scope=view==='v_institution_statistics'?institution:view==='v_active_events'||view==='v_event_details'?gateway:reporter
  const actor=scope===institution?editor:null
  const {rows:[{count}]}=await transaction(scope,actor,db=>db.query(`select count(*)::int from ${view}`))
  assert.ok(count>0,view); console.log(view,count)
 }
 const {rows:[masked]}=await reporter.query("select email from v_masked_users where email='a***@example.org' limit 1")
 assert.equal(masked.email,'a***@example.org')
 for(const table of ['users','refresh_sessions'])await assert.rejects(reporter.query(`select * from ${table}`),{code:'42501'})
 const {rows:[user]}=await reporter.query('select current_user,rolsuper,rolbypassrls from pg_roles where rolname=current_user')
 assert.equal(user.rolsuper,false);assert.equal(user.rolbypassrls,false)
 console.log({masked:masked.email,role:user.current_user,raw_access:'42501'})
})
test('RLS kişisel profil ve kurum kapsamı',async()=>{
 const visible=await transaction(gateway,me,db=>db.query('select user_id from user_profiles'))
 assert.deepEqual(visible.rows,[{user_id:me.id}])
 assert.equal((await gateway.query('select user_id from user_profiles')).rowCount,0)
 const scoped=await transaction(institution,editor,db=>db.query('select id from v_institution_statistics'))
 assert.deepEqual(scoped.rows,[{id:target}])
 await assert.rejects(transaction(institution,editor,db=>db.query('call sp_create_event($1,$2,$3,null)',[editor.id,id('inst',2),'{}'])),{code:'42501'})
})
test('Dört uygulama fonksiyonu, yaş sınırı, bilinmeyen ve bitişik takvim',async()=>{
 const outcomes=[]
 for(const [actor,event,want] of [[teenager,4,'INELIGIBLE'],[me,4,'ELIGIBLE'],[me,7,'NEEDS_REVIEW']] as const) {
  const {rows:[row]}=await transaction(recommendation,actor,db=>db.query('select * from fn_event_eligibility($1,$2)',[actor.id,id('event',event)]))
  assert.equal(row.status,want);outcomes.push(row.status)
 }
 const {rows:[{distance,empty}]}=await recommendation.query('select fn_distance_km(0,0,0,1) distance,fn_distance_km(null,0,0,0) empty')
 assert.ok(distance>110 && distance<112);assert.equal(empty,null)
 const {rows:[{count}]}=await transaction(recommendation,me,db=>db.query(`select count(*)::int from fn_calendar_conflicts($1,'2026-12-16T00:00:00Z','2026-12-16T01:00:00Z',null)`,[me.id]))
 assert.equal(count,0)
 await transaction(gateway,me,async db=>{
  const event=id('event',1)
  const {rows:[slot]}=await db.query('select starts_at,ends_at from events where id=$1',[event])
  const inserted=await db.query('insert into calendar_entries(user_id,event_id) values($1,$2) on conflict do nothing returning id',[me.id,event])
  const intersection=await db.query('select * from fn_calendar_conflicts($1,$2,$3,null)',[me.id,slot.starts_at,slot.ends_at])
  assert.ok(intersection.rows.some(row=>row.event_id===event))
  const adjacent=await db.query("select * from fn_calendar_conflicts($1,$2,$2::timestamptz+interval '1 minute',null)",[me.id,slot.ends_at])
  assert.ok(adjacent.rows.every(row=>row.event_id!==event))
  if(inserted.rowCount)await db.query('delete from calendar_entries where id=$1',[inserted.rows[0].id])
 })
 console.log({outcomes,distance,empty,conflicts:count,email:'a***@example.org'})
})
test('Üç CALL, sürüm çakışması, rollback ve bütünlük kısıtları',async()=>{
 const category=id('category',1),city=id('city',1)
 const event={title:'SQL test '+randomUUID(),description:'SQL test ilanı',category_id:category,city_id:city,status:'draft'}
 let created=''
 await assert.rejects(transaction(institution,editor,async db=>{
  const {rows:[row]}=await db.query('call sp_create_event($1,$2,$3::jsonb,null)',[editor.id,target,JSON.stringify(event)])
  created=row.event_id
  await db.query('call sp_update_event($1,$2,$3,$4::jsonb)',[editor.id,created,1,'{"status":"published"}'])
  await db.query('call sp_cancel_event($1,$2,$3,$4)',[editor.id,created,2,'Test iptali'])
  const {rows:[last]}=await db.query('select version,status from events where id=$1',[created])
  assert.deepEqual(last,{version:3,status:'cancelled'})
  throw new Error('asserted rollback')
 }),/asserted rollback/)
 assert.equal((await migration.query('select from events where id=$1',[created])).rowCount,0)
 assert.equal((await migration.query('select from outbox_events where event_id=$1',[created])).rowCount,0)
 for(const [patch,code] of [[{fee:-1},'23514'],[{title:null},'23502'],[{city_id:randomUUID()},'23503']] as const) {
  await assert.rejects(transaction(institution,editor,db=>db.query('call sp_create_event($1,$2,$3::jsonb,null)',
   [editor.id,target,JSON.stringify({...event,...patch})])),{code})
 }
 await assert.rejects(transaction(gateway,me,db=>db.query('insert into favorites(user_id,event_id) values($1,$2)',[me.id,id('event',2)])),{code:'23505'})
 console.log({call:['create','update','cancel'],rolledBack:created,constraints:['23514','23502','23503','23505']})
})
