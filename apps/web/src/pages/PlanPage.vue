<script setup lang="ts">
import { computed,nextTick,ref,watch } from 'vue'
import { useRoute,useRouter } from 'vue-router'
import { api } from '../api/client'
import { useSession } from '../stores/session'
import { useRequest } from '../features/useRequest'
import type { RefItem } from '../types/events'
import { datetime,money } from '../types/events'
import PageTitle from '../components/ui/PageTitle.vue'
import RequestState from '../components/ui/RequestState.vue'
import MapPanel from '../components/features/MapPanel.vue'
import ItineraryChoices from '../components/features/ItineraryChoices.vue'
type PlanPoint={latitude:number;longitude:number}
type PlanStop={eventId?:string;placeId?:string;title:string;startsAt:string;endsAt:string;venueName?:string;point?:PlanPoint;
 feeMinor?:number;travelSeconds?:number;changed?:boolean;demo?:boolean}
type Itinerary={items:PlanStop[];knownTotalMinor:number;transportUnknown:boolean}
type PlanResult=Itinerary&{route?:PlanPoint[];routeSegments?:{points:PlanPoint[]}[];warnings:string[];
 itineraries?:Itinerary[];review?:Option[];alternatives?:Option[]}
const route=useRoute(),router=useRouter(),session=useSession()
const isTravel=computed(()=>route.path==='/gezi'||form.value.kind==='travel'&&Boolean(route.params.id))
const today=()=>new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Europe/Istanbul'}).format(new Date())
const dayOffset=(day:string,days:number)=>new Date(Date.parse(day)+days*86400000).toISOString().slice(0,10)
const firstDay=()=>Number(new Intl.DateTimeFormat('en-GB',{hour:'2-digit',hourCycle:'h23',timeZone:'Europe/Istanbul'}).format(new Date()))>=20
 ?dayOffset(today(),1):today()
const initial=()=>({cityId:typeof route.query.cityId==='string'?route.query.cityId:'',startDate:firstDay(),localStart:'09:00',localEnd:'23:00',budget:500,
 budgetScope:'daily',transportMode:'foot',freeFirst:false,groupId:typeof route.query.groupId==='string'?route.query.groupId:'',
 kind:route.path==='/gezi'?'travel':'activity',categoryIds:[] as string[],transportEstimate:'',originLat:'',originLon:'',destinationLat:'',destinationLon:''})
const form=ref(initial())
const week=ref(false),result=ref<PlanResult>(),stored=ref<any>(),notice=ref(''),problem=ref(''),waiting=ref(false),accepted=ref(false)
const itineraries=ref<Itinerary[]>([]),selected=ref(0),generatedForm=ref('')
const formKey=computed(()=>JSON.stringify([form.value,week.value]))
const resultArea=ref<HTMLElement>()
const {data:refs,error:refsError,load:loadRefs}=useRequest(async()=>{
 const [cities,categories,groups,plans,profile]=await Promise.all([api<{items:RefItem[]}>('/cities'),api<{items:RefItem[]}>('/categories'),
  api('/groups').catch(()=>null),api('/plans').catch(()=>null),api<{city_id?:string}>('/me/profile').catch(()=>null)])
 const preferredCity=profile?.city_id??cities.items[0]?.id??''
 if(!cities.items.some(city=>city.id===form.value.cityId))form.value.cityId=preferredCity
 return {cities:cities.items,categories:categories.items,groups:groups?.items,plans:plans?.items,preferredCity}
})
const {data:record,load:loadRecord,pending,error}=useRequest(()=>api('/plans/'+route.params.id),false)
watch(()=>route.fullPath,()=>{form.value=initial();week.value=false;result.value=undefined;stored.value=undefined;accepted.value=false;problem.value='';notice.value=''
 itineraries.value=[];selected.value=0;generatedForm.value=''
 if(route.params.id)void loadRecord();else if(!form.value.cityId&&refs.value)form.value.cityId=refs.value.preferredCity
},{immediate:true})
watch(record,p=>{
 if(!p||!route.params.id||p.id!==route.params.id)return
 const o=p.settings
 form.value={...initial(),...o,budget:o.budgetMinor/100,transportEstimate:o.transportEstimateMinor!==undefined?String(o.transportEstimateMinor/100):'',
  originLat:o.origin?.latitude??'',originLon:o.origin?.longitude??'',destinationLat:o.destination?.latitude??'',destinationLon:o.destination?.longitude??''}
 week.value=o.endDate!==o.startDate
 stored.value=p;result.value=p
})
const editable=computed(()=>!stored.value||stored.value.ownerId===session.user?.id)
const markers=computed(()=>result.value?.items.flatMap((stop,index)=>{
 const id=stop.eventId??stop.placeId
 return id&&stop.point?[{id,title:`${index+1}. durak · ${stop.title}`,number:index+1,...stop.point}]:[]
})??[])
const line=computed(()=>result.value?.route??[])
type Option={eventId:string;title:string;startsAt?:string;timePrecision?:string;feeMinor?:number;reasons:string[]}
const options=computed<{title:string;items:Option[];retryDate:boolean}[]>(()=>[
 {title:'Kontrol edilebilecek etkinlikler',items:result.value?.review??[],retryDate:false},
 {title:'Başka günlerdeki seçenekler',items:result.value?.alternatives??[],retryDate:true},
].filter(section=>section.items.length))
const point=(lat:string,lon:string)=>lat!==''&&lon!==''?{latitude:Number(lat),longitude:Number(lon)}:undefined
function request(stops:PlanStop[]=[]){
 const f=form.value
 const endDate=week.value?dayOffset(f.startDate,6):f.startDate
 return {kind:f.kind,cityId:f.cityId,startDate:f.startDate,endDate,localStart:f.localStart,localEnd:f.localEnd,budgetMinor:Math.round(f.budget*100),
  budgetScope:week.value?f.budgetScope:'daily',transportMode:f.transportMode,freeFirst:f.freeFirst,groupId:f.groupId||undefined,categoryIds:f.categoryIds,
  origin:point(f.originLat,f.originLon),destination:point(f.destinationLat,f.destinationLon),
  transportEstimateMinor:f.transportEstimate===''?undefined:Math.round(Number(f.transportEstimate)*100),acceptUnknown:accepted.value,
  items:stops.map(s=>({...(s.eventId?{eventId:s.eventId}:{placeId:s.placeId}),startsAt:s.startsAt,endsAt:s.endsAt})),
 }
}
async function work(mode:'generate'|'validate'|'save'|'delete'){
 waiting.value=true;problem.value='';notice.value=''
 try{
  if(mode==='generate'){
   if(!form.value.startDate||form.value.startDate<today())throw new Error('Bugün veya ileri bir tarih seçin.')
   if(form.value.localStart>=form.value.localEnd)throw new Error('En geç saat, en erken saatten sonra olmalı.')
   accepted.value=false
  }
  const current=typeof route.params.id==='string'?route.params.id:''
  if(mode==='delete'){
   await api('/plans/'+current,'DELETE');await router.replace(isTravel.value?'/gezi':'/planlayici');return
  }
  if(mode==='save'){
   const r=await api(current?'/plans/'+current:'/plans',current?'PATCH':'POST',{...request(result.value?.items),...(current?{expectedVersion:stored.value?.version}:{})})
   if(!current){await router.push('/planlar/'+r.id);return}
   await loadRecord();notice.value='Plan kaydedildi.'
  }else{
   const key=formKey.value
   const plan=await api<PlanResult>('/plans/generate','POST',request(mode==='validate'?result.value?.items:[]))
   result.value=plan
   if(mode==='generate'){
    itineraries.value=plan.items.length?[plan,...(plan.itineraries??[])].map(itinerary=>({...itinerary,items:itinerary.items.map(stop=>({...stop}))})):[]
    selected.value=0;generatedForm.value=key
   }
   await nextTick()
   resultArea.value?.focus({preventScroll:false})
  }
 }catch(e){problem.value=(e as Error).message}finally{waiting.value=false}
}
async function chooseItinerary(index:number){
 const itinerary=itineraries.value[index]
 if(!itinerary||formKey.value!==generatedForm.value||waiting.value)return
 waiting.value=true;problem.value='';notice.value='Rota doğrulanıyor…';accepted.value=false
 try{
  const plan=await api<PlanResult>('/plans/generate','POST',request(itinerary.items))
  result.value={...plan,review:result.value?.review,alternatives:result.value?.alternatives}
  selected.value=index
  notice.value=`Rota ${index+1} seçildi.`
 }catch(e){notice.value='';problem.value=(e as Error).message}finally{waiting.value=false}
}
function tryDate(date:string){
 form.value.startDate=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Europe/Istanbul'}).format(new Date(date))
 void work('generate')
}
async function addToCalendar(id:string){
 problem.value='';notice.value=''
 try{const p=await api('/me/calendar/preview','POST',{id})
  const confirmed=Boolean(p.conflicts?.length||p.transportUnknown)
  if(confirmed&&!window.confirm('Takvim çakışması veya ulaşım belirsizliği var. Yine de eklensin mi?'))return
  await api('/me/calendar','POST',{id,confirmed});notice.value='Etkinlik takvime eklendi.'
 }catch(e){problem.value=(e as Error).message}
}
const editTime=(value:string)=>new Date(+new Date(value)+3*3600000).toISOString().slice(0,16)
function clearRoute(){
 if(!result.value)return
 result.value.route=[];result.value.routeSegments=[];accepted.value=false
 notice.value='Duraklar değişti. Planı yeniden doğrulayın.'
}
function removeStop(index:number){
 result.value?.items.splice(index,1)
 clearRoute()
}
function moveVisit(item:PlanStop,dateTime:string){
 if(!dateTime)return
 const duration=+new Date(item.endsAt)-+new Date(item.startsAt)
 const start=new Date(dateTime+':00+03:00')
 item.startsAt=start.toISOString()
 item.endsAt=new Date(+start+duration).toISOString()
 clearRoute()
}
</script>
<template><PageTitle :title="route.params.id?'Kayıtlı plan':isTravel?'Gezi asistanı':'Etkinlik planlayıcı'">
 <nav class="pill-list" aria-label="Planlama türü">
  <RouterLink class="pill" :class="{selected:!isTravel}" to="/planlayici">Aktivite</RouterLink>
  <RouterLink class="pill" :class="{selected:isTravel}" to="/gezi">Gezi</RouterLink>
  <RouterLink class="pill" to="/birlikte">Birlikte</RouterLink>
 </nav>
</PageTitle>
<RequestState :pending="pending" :error="error" @retry="loadRecord">
 <div class="detail-grid plan-layout">
 <form v-if="editable" class="panel stack" aria-labelledby="plan-form-title" @submit.prevent="work('generate')">
  <h2 id="plan-form-title">{{ isTravel?'Rota oluştur':'Plan oluştur' }}</h2>
  <div class="form-grid"><label>Şehir<select v-model="form.cityId" required><option v-for="c in refs?.cities" :key="c.id" :value="c.id">{{ c.name }}</option></select></label>
  <label>Süre<select v-model="week"><option :value="false">Bir gün</option><option :value="true">Bir hafta</option></select></label>
  <label>Başlangıç günü<input v-model="form.startDate" :min="today()" type="date" required></label><label>Bütçe (₺)<input v-model.number="form.budget" type="number" required min="0" step="0.01"></label>
  <label>En erken saat<input v-model="form.localStart" type="time" required></label><label>En geç saat<input v-model="form.localEnd" type="time" required></label>
  <label v-if="week">Bütçe kapsamı<select v-model="form.budgetScope"><option value="daily">Her gün</option><option value="period">Haftanın tamamı</option></select></label>
  <label>Ulaşım<select v-model="form.transportMode"><option value="foot">Yürüyüş</option><option value="driving">Sürüş</option></select></label>
  <label>Ulaşım tahmini (₺)<input v-model="form.transportEstimate" type="number" min="0" step=".01"></label>
  <label>Ortak grup<select v-model="form.groupId"><option value="">Kişisel</option><option v-for="g in refs?.groups??[]" :key="g.id" :value="g.id">{{ g.title }}</option></select></label></div>
  <label class="check"><input v-model="form.freeFirst" type="checkbox"> Ücretsiz etkinlikleri öncele</label>
  <details><summary>İlgi kategorileri ve başlangıç/bitiş noktası</summary>
   <div class="check-grid"><label v-for="c in refs?.categories" :key="c.id" class="check"><input v-model="form.categoryIds" type="checkbox" :value="c.id">{{ c.name }}</label></div>
   <div class="form-grid"><label>Başlangıç enlemi<input v-model="form.originLat" type="number" step="any" min="-90" max="90"></label><label>Başlangıç boylamı<input v-model="form.originLon" type="number" step="any" min="-180" max="180"></label>
   <label>Bitiş enlemi<input v-model="form.destinationLat" type="number" step="any" min="-90" max="90"></label><label>Bitiş boylamı<input v-model="form.destinationLon" type="number" step="any" min="-180" max="180"></label></div>
  </details>
  <p v-if="refsError" role="alert">{{ refsError }} <button type="button" class="button secondary" @click="loadRefs">Tekrar dene</button></p>
  <button class="button" :disabled="waiting||!refs?.cities.length">{{ waiting?'Plan hazırlanıyor…':'Plan oluştur' }}</button>
 </form>
 <section ref="resultArea" class="stack" tabindex="-1" aria-label="Plan sonuçları">
  <p v-if="problem" class="notice error" role="alert">{{ problem }}</p><p v-if="notice" class="notice" role="status">{{ notice }}</p>
  <ItineraryChoices v-if="itineraries.length>1&&formKey===generatedForm" :plans="itineraries" :selected="selected" :disabled="waiting" @select="chooseItinerary" />
  <div v-if="result" class="panel stack"><h2>Zaman çizelgesi</h2>
   <p v-if="result.items?.length">Bilinen toplam: <strong>{{ money(result.knownTotalMinor) }}</strong></p><ul v-if="result.warnings?.length"><li v-for="w in result.warnings" :key="w">{{ w }}</li></ul>
   <ol v-if="result.items?.length" class="timeline">
    <li v-for="(item,index) in result.items" :key="item.eventId??item.placeId" class="stack compact"><div class="row"><strong>{{ index+1 }}. durak · <RouterLink v-if="item.eventId" :to="'/etkinlik/'+item.eventId">{{ item.title }}</RouterLink><template v-else>{{ item.title }}</template></strong><span v-if="item.demo" class="tag">Demo</span></div>
    <p v-if="item.venueName" class="muted">{{ item.venueName }}</p>
    <p>{{ datetime(item.startsAt) }} – {{ datetime(item.endsAt) }} · {{ money(item.feeMinor) }}</p>
    <p v-if="item.travelSeconds!=null">Ulaşım: {{ Math.ceil(item.travelSeconds/60) }} dk</p>
    <label v-if="item.placeId&&editable">Ziyaret saati<input type="datetime-local" :value="editTime(item.startsAt)" @change="moveVisit(item,($event.target as HTMLInputElement).value)"></label>
    <p v-if="item.changed" class="notice">İlan değişti. Planı yeniden doğrulayın.</p>
    <div class="row"><button v-if="editable" class="button secondary" @click="removeStop(index)">Duraktan kaldır</button><button v-if="item.eventId" class="button secondary" @click="addToCalendar(item.eventId)">Takvime ekle</button></div></li>
   </ol>
   <MapPanel v-if="markers.length" :markers="markers" :line="line" :segments="result.routeSegments" />
   <label v-if="result.transportUnknown&&editable" class="check"><input v-model="accepted" type="checkbox"> Ulaşım belirsizliğini onaylıyorum</label>
   <div v-if="editable" class="row"><button v-if="result.items?.length" class="button" :disabled="waiting" @click="work('save')">Planı kaydet</button>
   <button v-if="result.items?.length" class="button secondary" :disabled="waiting" @click="work('validate')">Yeniden doğrula</button>
   <button v-if="stored" class="button secondary" :disabled="waiting" @click="work('delete')">Planı sil</button></div>
  </div>
  <div v-for="section in options" :key="section.title" class="panel stack"><h2>{{ section.title }}</h2>
   <ul class="stack"><li v-for="option in section.items" :key="option.eventId">
    <RouterLink :to="'/etkinlik/'+option.eventId">{{ option.title }}</RouterLink>
    <p>{{ datetime(option.startsAt,option.timePrecision!=='date') }} · {{ money(option.feeMinor) }}</p>
    <p v-if="option.reasons.length" class="muted">{{ option.reasons.join(' ') }}</p>
    <button v-if="section.retryDate&&option.startsAt" class="button secondary" :disabled="waiting" @click="tryDate(option.startsAt)">Bu tarih için plan oluştur</button>
   </li></ul>
  </div>
  <div class="panel stack"><h2>Kayıtlı planlar</h2><RouterLink v-for="p in refs?.plans??[]" :key="p.id" :to="'/planlar/'+p.id">{{ p.city_name }} · {{ p.start_date }} · {{ p.kind==='travel'?'Gezi':'Aktivite' }}</RouterLink><p v-if="!refs?.plans?.length">Henüz kayıtlı plan yok.</p></div>
 </section></div>
</RequestState>
</template>
