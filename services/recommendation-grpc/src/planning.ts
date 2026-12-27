import type { PoolClient } from 'pg'
import { bookingState } from '../../../packages/data-access/src/booking.ts'
import { AppError } from '../../../packages/domain/src/runtime.ts'
import { asInstant,budgetAllows,dayOffset,overlaps,planRequest } from '../../../packages/domain/src/plans.ts'
import { available } from '../../../packages/domain/src/score.ts'
import { eventWeather,pointKey,routes,routeLine } from '../../../packages/integrations/src/providers.ts'
import type { Point } from '../../../packages/integrations/src/providers.ts'
import { applicationState,candidate,candidates,profile } from './recommend.ts'
import { groupData,scoredForGroup } from './groups.ts'
import { itineraryOptions } from './itineraries.ts'

type Stop={
 eventId?:string;placeId?:string;venueId?:string;venueName?:string;point?:Point;title:string;feeMinor:number;eventVersion?:number;demo:boolean;
 start?:Date;end?:Date;duration:number;windows:{start:Date;end:Date}[];score:number;
}
type Placed=Stop&{start:Date;end:Date}
const point=(r:any)=>r.latitude==null||r.longitude==null?undefined:{latitude:r.latitude as number,longitude:r.longitude as number}
const timeText=(value:string)=>value.slice(0,5)
const amount=(val:unknown)=>Math.round(Number(val)*100)
const localDay=(value:Date)=>new Date(+value+3*3600000).toISOString().slice(0,10)
const chronological=(items:Placed[])=>[...items].sort((a,b)=>+a.start-+b.start)
const transferBuffer=300
export async function buildPlan(db:PoolClient,user:string,raw:any,mode:'generate'|'validate'){
 const parsed=planRequest.safeParse({...raw,
  groupId:raw.groupId||undefined,categoryIds:raw.categoryIds??[],items:(raw.items??[]).map((i:any)=>({
   eventId:i.eventId||undefined,placeId:i.placeId||undefined,startsAt:i.startsAt,endsAt:i.endsAt,
  })),
 })
 if(!parsed.success)throw new AppError(422,'INVALID_PLAN','Tarih, bütçe, saat veya plan öğeleri geçersiz.')
 const p=parsed.data
 const persona=await profile(db,user)
 const group=p.groupId?await groupData(db,p.groupId):undefined
 const booking=await bookingState(db,user,p)
 const bookedIds=booking.rows.map(item=>item.event_id)
 const {rows:bookedPlaces}=await db.query('select id,venue_id,latitude,longitude from v_event_details where id=any($1::uuid[])',[bookedIds])
 const bookedLocation=new Map(bookedPlaces.map(item=>[item.id,item]))
 const busy=booking.rows.map(item=>({...item,location:bookedLocation.get(item.event_id)}))
 const dates=Array.from({length:p.startDate===p.endDate?1:7},(_,i)=>dayOffset(p.startDate,i))
 const dayWindows=dates.map(day=>({day,start:asInstant(day,p.localStart),end:asInstant(day,p.localEnd)}))
 const {rows:places}=await db.query(`select p.*,v.name venue_name,v.latitude,v.longitude,
  coalesce((select jsonb_agg(to_jsonb(h) order by h.weekday,h.opens) from venue_hours h where h.venue_id=v.id),'[]') hours
  from places p join venues v on v.id=p.venue_id join districts d on d.id=v.district_id
  where d.city_id=$1 order by p.id limit 300`,[p.cityId])
 const events=await candidates(db,user,persona,p.cityId,null,null,asInstant(p.startDate,'00:00').toISOString(),
  asInstant(dayOffset(p.endDate,1),'00:00').toISOString(),p.categoryIds)
 const weather=await eventWeather(db,events)
 const ranked=group&&p.groupId?await scoredForGroup(db,p.groupId,events,group.members):events.map(e=>candidate(e,persona,weather.get(e.id)))
 const byEvent=new Map(ranked.map(r=>[r.eventId,r]))
 const exact=(e:any)=>e.starts_at&&e.ends_at&&(!e.time_precision||e.time_precision==='exact')&&
   localDay(e.starts_at)===localDay(e.ends_at)
 const inWindow=(e:any)=>dayWindows.some(w=>w.start<=e.starts_at&&w.end>=e.ends_at)
 const withinBudget=(e:any)=>e.fee==null||amount(e.fee)+(p.transportEstimateMinor??0)<=p.budgetMinor
 const actionable=(e:any)=>['open','not_required'].includes(applicationState(e))
 const stops:Stop[]=[]
 for(const e of events){
  const ranked=byEvent.get(e.id)
  if(!ranked||ranked.eligibility.status!=='ELIGIBLE'||ranked.preferenceStatus==='mismatch'||e.fee==null||!exact(e)||
     !actionable(e)||!inWindow(e)||!withinBudget(e))continue
  stops.push({eventId:e.id,title:e.title,venueId:e.venue_id,venueName:e.venue_name,point:point(e),feeMinor:amount(e.fee),eventVersion:e.version,
    demo:e.demo,start:e.starts_at,end:e.ends_at,duration:+e.ends_at-+e.starts_at,windows:[],score:ranked.score??0})
 }
 for(const place of places){
  if(place.estimated_fee==null||!place.duration_minutes||!place.hours.length||p.categoryIds.length&&!p.categoryIds.includes(place.category_id))continue
  const windows=dayWindows.flatMap(w=>{
   const weekday=(new Date(w.day+'T12:00:00Z').getUTCDay()+6)%7+1
   return place.hours.filter((h:any)=>h.weekday===weekday).map((h:any)=>({
    start:new Date(Math.max(+w.start,+asInstant(w.day,timeText(h.opens)))),
    end:new Date(Math.min(+w.end,+asInstant(w.day,timeText(h.closes)))),
   })).filter((h:any)=>+h.start+place.duration_minutes*60000<=+h.end)
  })
  if(windows.length)stops.push({placeId:place.id,title:place.name,venueId:place.venue_id,venueName:place.venue_name,point:point(place),
   feeMinor:amount(place.estimated_fee),demo:place.demo,duration:place.duration_minutes*60000,windows,
   score:persona?.categories?.includes(place.category_id)?70:p.kind==='travel'?50:35})
 }
 stops.sort((a,b)=>b.score-a.score||(p.freeFirst?a.feeMinor-b.feeMinor:0)||
   (a.start??a.windows[0]?.start)?.getTime()-(b.start??b.windows[0]?.start)?.getTime()||String(a.eventId??a.placeId).localeCompare(String(b.eventId??b.placeId)))
 const selected=mode==='validate'?stops.filter(s=>p.items.some(i=>s.eventId?i.eventId===s.eventId:i.placeId===s.placeId)):stops.slice(0,30)
 const indexed=new Map<string,number>()
 const points:Point[]=[]
 const scheduledPoints=busy.flatMap(item=>item.location&&point(item.location)?[point(item.location)]:[])
 for(const position of [p.origin,...selected.map(s=>s.point),p.destination,...scheduledPoints]){
  if(points.length>=50)break
  if(!position||indexed.has(pointKey(position)))continue
  indexed.set(pointKey(position),points.length)
  points.push(position)
 }
 const route=await routes(db,points,p.transportMode)
 const travel=(a?:Point,b?:Point,venueA?:string,venueB?:string)=>{
  if(venueA&&venueA===venueB)return {seconds:0,distance:0}
  if(!a||!b)return {seconds:null,distance:null}
  if(pointKey(a)===pointKey(b))return {seconds:0,distance:0}
  const i=indexed.get(pointKey(a)),j=indexed.get(pointKey(b))
  return i===undefined||j===undefined?{seconds:null,distance:null}:{seconds:route.duration(i,j),distance:route.distance(i,j)}
 }
 const neighboringTravel=(stop:Placed)=>{
  const relevant=busy.filter(b=>b.event_id!==stop.eventId)
  const prior=relevant.filter(b=>+b.ends_at<=+stop.start).sort((a,b)=>+b.ends_at-+a.ends_at)[0]
  const next=relevant.filter(b=>+b.starts_at>=+stop.end).sort((a,b)=>+a.starts_at-+b.starts_at)[0]
  const legs=[]
  if(prior&&+stop.start-+prior.ends_at<6*3600000){
   const location=prior.location
   legs.push({gap:+stop.start-+prior.ends_at,leg:travel(location?point(location):undefined,stop.point,location?.venue_id,stop.venueId)})
  }
  if(next&&+next.starts_at-+stop.end<6*3600000){
   const location=next.location
   legs.push({gap:+next.starts_at-+stop.end,leg:travel(stop.point,location?point(location):undefined,stop.venueId,location?.venue_id)})
  }
  return legs
 }
 const now=Date.now()
 const fitsTravel=(gap:number,seconds:number|null)=>gap>=(seconds===null?transferBuffer:seconds+(seconds?transferBuffer:0))*1000
 const check=(stop:Placed,placed:Placed[])=>{
  if(+stop.start<now||+stop.end<=+stop.start||
   placed.some(i=>overlaps(i.start,i.end,stop.start,stop.end))||
   busy.some(b=>b.event_id!==stop.eventId&&overlaps(b.starts_at,b.ends_at,stop.start,stop.end)))return false
  if(neighboringTravel(stop).some(({gap,leg})=>!fitsTravel(gap,leg.seconds)))return false
  if((group?.members??[persona]).some(m=>m?.availability&&available(m.availability,stop.start,stop.end)!==1))return false
  const day=localDay(stop.start)
  const timeline=chronological([...placed,stop])
  const priced=timeline.map((s,i)=>({day:localDay(s.start),feeMinor:s.feeMinor,
   travelCostMinor:i===0||p.budgetScope==='daily'&&localDay(timeline[i-1].start)!==localDay(s.start)?p.transportEstimateMinor:undefined}))
  if(!budgetAllows(priced,p.budgetMinor,p.budgetScope))return false
  const sameDay=timeline.filter(i=>localDay(i.start)===day)
  const w=dayWindows.find(w=>w.day===day)
  if(!w)return false
  for(let j=0;j<sameDay.length;j++){
   const item=sameDay[j],previous=sameDay[j-1]
   if(!previous&&!p.origin)continue
   const leg=travel(previous?previous.point:p.origin,item.point,previous?.venueId,item.venueId)
   const ending=previous?.end??w.start
   if(!fitsTravel(+item.start-+ending,leg.seconds))return false
  }
  const last=sameDay.at(-1)!
  const exit=p.destination?travel(last.point,p.destination,last.venueId):null
  return !exit||fitsTravel(+w.end-+last.end,exit.seconds)
 }
 const arrange=(items:Placed[])=>{
  let pending=0,travelTime=0,knownTotalMinor=0
  const sorted=chronological(items)
  const days=new Map<string,Point[]>()
  const stops=sorted.map(({start,end,windows,duration,score,...stop},i)=>{
   void windows;void duration;void score
   const date=localDay(start),previous=sorted[i-1],next=sorted[i+1]
   const first=!previous||localDay(previous.start)!==date
   const last=!next||localDay(next.start)!==date
   if(neighboringTravel(sorted[i]).some(({leg})=>leg.seconds===null))pending++
   if(p.destination&&last&&travel(stop.point,p.destination,stop.venueId).seconds===null)pending++
   const leg=first&&!p.origin?undefined:travel(first?p.origin:previous.point,stop.point,first?undefined:previous.venueId,stop.venueId)
   if(leg?.seconds===null)pending++
   travelTime+=leg?.seconds??0
   const travelCostMinor=i===0||first&&p.budgetScope==='daily'?p.transportEstimateMinor:undefined
   knownTotalMinor+=stop.feeMinor+(travelCostMinor??0)
   const points=days.get(date)??[]
   if(first&&p.origin)points.push(p.origin)
   if(stop.point)points.push(stop.point)
   if(last&&p.destination)points.push(p.destination)
   days.set(date,points)
   return {...stop,startsAt:start.toISOString(),endsAt:end.toISOString(),travelCostMinor,
    travelSeconds:leg?.seconds??undefined,travelDistanceM:leg?.distance??undefined}
  })
  return {stops,pending,travelTime,knownTotalMinor,days}
 }
 let journeys:Placed[][]
 if(mode==='validate'){
  if(!p.items.length)throw new AppError(422,'EMPTY_PLAN','Kayıt için en az bir durak gerekli.')
  const placed:Placed[]=[]
  const seen=new Set<string>()
  for(const i of [...p.items].sort((a,b)=>a.startsAt.localeCompare(b.startsAt))){
   const key=(i.eventId??i.placeId)!,s=selected.find(x=>i.eventId?x.eventId===i.eventId:x.placeId===i.placeId)
   const start=new Date(i.startsAt),end=new Date(i.endsAt)
   if(!s||seen.has(key)||+end-+start!==s.duration||s.start&&+s.start!==+start||
      !s.start&&!s.windows.some(w=>w.start<=start&&w.end>=end)||!check({...s,start,end},placed))
    throw new AppError(409,'INVALID_PLAN_ITEM','Bir plan öğesi güncel saat, bütçe, erişim veya ulaşım koşullarını karşılamıyor.')
   seen.add(key);placed.push({...s,start,end})
  }
  journeys=[placed]
 }else{
  journeys=itineraryOptions(selected,(s,items)=>{
   if(s.start&&s.end){
    const fixed={...s,start:s.start,end:s.end}
    return check(fixed,items)?fixed:undefined
   }
   for(const w of s.windows){
    const earliest=Math.max(+w.start,Math.ceil(now/900000)*900000)
    for(let t=earliest;t+s.duration<=+w.end;t+=900000){
     const item={...s,start:new Date(t),end:new Date(t+s.duration)}
     if(check(item,items))return item
    }
   }
   return undefined
  },items=>{
   const plan=arrange(items)
   const unmapped=p.kind==='travel'?items.filter(item=>!item.point).length:0
   return {pending:plan.pending+unmapped,score:items.reduce((sum,item)=>sum+item.score,0),travel:plan.travelTime}
  },item=>item.eventId?JSON.stringify([item.title.trim().replace(/\s+/g,' ').toLocaleLowerCase('tr'),+item.start]):item.placeId!)
 }
 const [primary,...otherJourneys]=journeys
 const summary=(items:Placed[])=>{
  const plan=arrange(items)
  const verified=plan.pending===0
  const unmapped=p.kind==='travel'&&items.some(item=>!item.point)
  const warnings=[]
  if(!items.length)warnings.push('Seçili şartlarla bütçeye ve zamana uyan durak bulunamadı.')
  if(!verified)warnings.push('Bazı duraklar arasında ulaşım süresi doğrulanamadı.')
  if(unmapped)warnings.push('Bazı durakların harita konumu doğrulanamadı.')
  if(p.transportEstimateMinor===undefined&&items.length)warnings.push('Ulaşım maliyeti bilinmiyor. Gösterilen toplam bilinen kalemlerden oluşur.')
  return {items:plan.stops,knownTotalMinor:plan.knownTotalMinor,transportUnknown:!verified||unmapped,
   warnings}
 }
 const output={...summary(primary??[]),routeSegments:[],route:[],routeState:'unknown'}
 const main=arrange(primary??[])
 if(primary?.length&&main.pending===0&&primary.every(stop=>stop.point)){
  const uniqueDays=[...main.days.values()].map(points=>points.filter((point,index)=>index===0||pointKey(point)!==pointKey(points[index-1])))
  const lines=await Promise.all(uniqueDays.map(points=>routeLine(db,points,p.transportMode)))
  const routeSegments=lines.filter(line=>line.points.length>1).map(line=>({points:line.points}))
  Object.assign(output,{routeSegments,route:uniqueDays.length===1?lines[0].points:[],
   routeState:lines.every(line=>line.state==='available')?'available':'unknown'})
 }
 if(p.kind==='travel'&&primary?.length&&output.routeState==='unknown'){
  if(!output.transportUnknown)output.warnings.push('Harita rotası doğrulanamadı.')
  output.transportUnknown=true
 }
 const placedIds=new Set(journeys.flat().map(item=>item.eventId))
 const requiresReview=(e:any,ranked:ReturnType<typeof candidate>|undefined)=>{
  if(!ranked||ranked.eligibility.status==='INELIGIBLE'||ranked.preferenceStatus==='mismatch'||
    ranked.applicationState==='closed'||!withinBudget(e))return []
  const reasons=[
   ...ranked.eligibility.status==='NEEDS_REVIEW'?['Katılım koşulları kontrol edilmeli.']:[],
   ...e.fee==null?['Ücreti açıklanmamış.']:[],
   ...!exact(e)?[e.time_precision==='start'?'Bitiş saati doğrulanamadı.':'Etkinliğin kesin saat aralığı doğrulanamadı.']:[],
   ...!actionable(e)?['Başvuru durumu kontrol edilmeli.']:[],
  ]
  return [{...ranked,timePrecision:e.time_precision??(e.ends_at?'exact':'start'),reasons}]
 }
 const review=mode==='generate'?events.filter(e=>!placedIds.has(e.id)).flatMap(e=>requiresReview(e,byEvent.get(e.id)).flatMap(item=>{
  const reasons=exact(e)&&!inWindow(e)?[...item.reasons,'Seçilen saat aralığına sığmıyor.']:item.reasons
  return reasons.length?[{...item,reasons}]:[]
 })).slice(0,12):[]
 let alternatives:typeof review=[]
 if(mode==='generate'&&!primary?.length&&!group){
  const nearby=await candidates(db,user,persona,p.cityId,null,null,asInstant(dayOffset(p.endDate,1),'00:00').toISOString(),
   asInstant(dayOffset(p.endDate,15),'00:00').toISOString(),p.categoryIds)
  alternatives=nearby.flatMap(e=>requiresReview(e,candidate(e,persona)).flatMap(item=>{
   if(!exact(e))return item.timePrecision==='start'?[item]:[]
   const day=localDay(e.starts_at)
   if(asInstant(day,p.localStart)>e.starts_at||asInstant(day,p.localEnd)<e.ends_at)return []
   return [item]
  })).sort((a,b)=>a.reasons.length-b.reasons.length||(a.startsAt??'').localeCompare(b.startsAt??'')).slice(0,8)
 }
 return {...output,itineraries:otherJourneys.map(items=>summary(items)),groupVersion:group?.version,
  calendarStamp:booking.stamp,review,alternatives}
}
