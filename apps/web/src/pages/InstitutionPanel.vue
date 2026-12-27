<script setup lang="ts">
import { computed,ref,watch } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api/client'
import { useSession } from '../stores/session'
import { useRequest } from '../features/useRequest'
import { datetime,money,statusLabels } from '../types/events'
import type { RefItem } from '../types/events'
import PageTitle from '../components/ui/PageTitle.vue'
import RequestState from '../components/ui/RequestState.vue'
import PageNav from '../components/ui/PageNav.vue'
const route=useRoute(),session=useSession()
const iid=ref(session.user?.memberships?.[0]?.institution_id??''),page=ref(1),editing=ref<any>(),preview=ref(false)
const errorAction=ref(''),message=ref(''),busy=ref(false)
const formRoute=computed(()=>route.path.endsWith('/yeni')||Boolean(editing.value))
const url=computed(()=>'/institutions/'+iid.value+'/events')
const defaultForm=()=>({title:'',description:'',categoryId:'',cityId:'',districtId:'',venueId:'',startsAt:'',
 endsAt:'',fee:'',capacity:'',minAge:'',maxAge:'',applicationRequired:'unknown',applicationDeadline:'',applicationUrl:'',
 requirementsStatus:'unknown',environment:'unknown',accessibilityInfo:'',requirements:[] as any[],documents:[] as any[],interestIds:[] as string[]})
const form=ref(defaultForm())
const {data:refs}=useRequest(async()=>{
 const info=await Promise.all(['cities','districts','categories','interests','venues'].map(x=>api<{items:(RefItem&{district_id?:string})[]}>('/'+x)))
 return {cities:info[0]!.items,districts:info[1]!.items,categories:info[2]!.items,interests:info[3]!.items,venues:info[4]!.items}
})
const {data,pending,error,load}=useRequest(()=>iid.value?api(url.value+'?page='+page.value):Promise.resolve({items:[],total:0,page:1,pageSize:20}),false)
watch([iid,()=>route.path],()=>{editing.value=undefined;form.value=defaultForm();preview.value=false;page.value=1;load()},{immediate:true})
const districts=computed(()=>refs.value?.districts.filter(x=>x.city_id===form.value.cityId))
const venues=computed(()=>refs.value?.venues.filter(x=>x.district_id===form.value.districtId))
const editable=computed(()=>session.user?.memberships?.find(x=>x.institution_id===iid.value)?.permission==='editor')
const local=(value?:string)=>{
 if(!value)return ''
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value))
 const get=(type:string)=>parts.find(p=>p.type===type)?.value
 return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`
}
function startEdit(row:any){
 editing.value=row;preview.value=false
 form.value={...defaultForm(),...row,requirements:(row.requirements??[]).map((x:any)=>({...x})),documents:(row.documents??[]).map((x:any)=>({...x})),
  startsAt:local(row.startsAt),endsAt:local(row.endsAt),applicationDeadline:local(row.applicationDeadline),fee:row.feeMinor==null?'':String(row.feeMinor/100)}
}
function payload(){
 const fields=form.value
 const values:Record<string,unknown>={title:fields.title,description:fields.description,cityId:fields.cityId,categoryId:fields.categoryId,
  applicationRequired:fields.applicationRequired,requirementsStatus:fields.requirementsStatus,environment:fields.environment,
  replaceRequirements:true,replaceDocuments:true,replaceInterests:true,interestIds:fields.interestIds,
  documents:fields.documents,requirements:fields.requirements.map(({kind,value,description,operator,required})=>({kind,description,required,
   operator:kind==='manual'?'manual':operator==='neq'?'neq':'eq',...(value&&kind!=='manual'?{value}:{})})),clear:[]}
 const optional:Record<string,unknown>={
  districtId:fields.districtId,venueId:fields.venueId,
  startsAt:fields.startsAt?new Date(fields.startsAt+':00+03:00').toISOString():null,
  endsAt:fields.endsAt?new Date(fields.endsAt+':00+03:00').toISOString():null,
  applicationDeadline:fields.applicationDeadline?new Date(fields.applicationDeadline+':00+03:00').toISOString():null,
  feeMinor:fields.fee===''?null:Math.round(Number(fields.fee)*100),capacity:fields.capacity===''?null:Number(fields.capacity),
  minAge:fields.minAge===''?null:Number(fields.minAge),maxAge:fields.maxAge===''?null:Number(fields.maxAge),
  applicationUrl:fields.applicationUrl,accessibilityInfo:fields.accessibilityInfo,
 }
 for(const [key,val] of Object.entries(optional)){
  if(val==null||val===''){if(editing.value)(values.clear as string[]).push(key)}else values[key]=val
 }
 return values
}
async function run(action:()=>Promise<unknown>){
 errorAction.value='';message.value='';busy.value=true
 try{await action();message.value='İlan güncellendi.';await load()}
 catch(e){errorAction.value=(e as Error).message}finally{busy.value=false}
}
function save(){
 return run(async()=>{
  const fields=payload(),row=editing.value
  const result=await api(url.value+(row?'/'+row.id:''),row?'PATCH':'POST',row?{expectedVersion:row.version,payload:fields}:fields)
  if(row)startEdit(result);else{form.value=defaultForm();preview.value=false}
 })
}
function change(item:any,action:string){
 return run(async()=>{
  const updated=await api(url.value+'/'+item.id+'/'+action,'POST',{expectedVersion:item.version})
  if(editing.value?.id===item.id)startEdit(updated)
 })
}
</script>
<template>
 <PageTitle :title="formRoute?(editing?'İlanı düzenle':'Yeni ilan'):'Kurum etkinlikleri'"><RouterLink v-if="!formRoute&&editable" class="button" to="/kurum-paneli/yeni">Yeni ilan</RouterLink></PageTitle>
 <label class="panel">Kurum<select v-model="iid"><option v-for="m in session.user?.memberships" :key="m.institution_id" :value="m.institution_id">{{ m.name }}</option></select></label>
 <p v-if="!iid" class="notice">Aktif kurum üyeliği bulunamadı.</p>
 <p v-if="errorAction" class="notice error" role="alert">{{ errorAction }}</p><p v-if="message" class="notice" role="status">{{ message }}</p>
 <form v-if="formRoute&&iid&&editable" class="panel stack section-block" @submit.prevent="save">
  <div class="form-grid"><label>İlan adı<input v-model="form.title" required maxlength="180"></label><label>Kategori<select v-model="form.categoryId" required><option disabled value="">Seçin</option><option v-for="c in refs?.categories" :key="c.id" :value="c.id">{{ c.name }}</option></select></label></div>
  <label>Açıklama<textarea v-model="form.description" required maxlength="8000"></textarea></label>
  <div class="form-grid">
   <label>Şehir<select v-model="form.cityId" required @change="form.districtId='';form.venueId=''"><option disabled value="">Seçin</option><option v-for="c in refs?.cities" :key="c.id" :value="c.id">{{ c.name }}</option></select></label>
   <label>İlçe<select v-model="form.districtId" @change="form.venueId=''"><option value="">Bilinmiyor</option><option v-for="c in districts" :key="c.id" :value="c.id">{{ c.name }}</option></select></label>
   <label>Mekân<select v-model="form.venueId"><option value="">Bilinmiyor</option><option v-for="v in venues" :key="v.id" :value="v.id">{{ v.name }}</option></select></label>
   <label>Başlangıç<input v-model="form.startsAt" type="datetime-local"></label><label>Bitiş<input v-model="form.endsAt" type="datetime-local"></label>
   <label>Ücret (₺)<input v-model="form.fee" type="number" min="0" step=".01"></label><label>Kontenjan<input v-model="form.capacity" type="number" min="1"></label>
   <label>En küçük yaş<input v-model="form.minAge" type="number" min="0" max="120"></label><label>En büyük yaş<input v-model="form.maxAge" type="number" min="0" max="120"></label>
   <label>Alan<select v-model="form.environment"><option value="unknown">Bilinmiyor</option><option value="indoor">Kapalı</option><option value="outdoor">Açık</option></select></label>
   <label>Erişilebilirlik<input v-model="form.accessibilityInfo" maxlength="1000"></label>
   <label>Başvuru gerekli mi?<select v-model="form.applicationRequired"><option value="unknown">Bilinmiyor</option><option value="yes">Evet</option><option value="no">Hayır</option></select></label>
   <label>Son başvuru<input v-model="form.applicationDeadline" type="datetime-local"></label><label>Resmi bağlantı<input v-model="form.applicationUrl" type="url"></label>
  </div>
  <fieldset class="stack"><legend>Koşullar</legend><label>Koşul bilgisi<select v-model="form.requirementsStatus"><option value="unknown">Doğrulanmadı</option><option value="complete">Eksiksiz</option></select></label>
   <div v-for="(r,i) in form.requirements" :key="i" class="form-grid">
    <label>Tür<select v-model="r.kind"><option value="manual">Kurum incelemesi</option><option value="occupation">Statü</option><option value="education">Eğitim</option></select></label>
    <label>Açıklama<input v-model="r.description" required maxlength="180"></label><label v-if="r.kind!=='manual'">Beklenen değer<input v-model="r.value" required maxlength="180"></label>
    <label v-if="r.kind!=='manual'">İşlem<select v-model="r.operator"><option value="eq">Eşit</option><option value="neq">Farklı</option></select></label>
    <label class="check"><input v-model="r.required" type="checkbox"> Zorunlu</label><button type="button" class="button secondary" @click="form.requirements.splice(i,1)">Koşulu kaldır</button>
   </div><button type="button" class="button secondary" @click="form.requirements.push({kind:'manual',description:'',required:true,operator:'eq'})">Koşul ekle</button>
  </fieldset>
  <fieldset class="stack"><legend>Belgeler</legend><div v-for="(d,i) in form.documents" :key="i" class="form-grid"><label>Belge adı<input v-model="d.name" required maxlength="180"></label><label class="check"><input v-model="d.required" type="checkbox"> Zorunlu</label><button type="button" class="button secondary" @click="form.documents.splice(i,1)">Belgeyi kaldır</button></div>
  <button type="button" class="button secondary" @click="form.documents.push({name:'',required:true})">Belge ekle</button></fieldset>
  <fieldset class="check-grid"><legend>İlgi alanları</legend><label v-for="i in refs?.interests" :key="i.id" class="check"><input v-model="form.interestIds" type="checkbox" :value="i.id">{{ i.name }}</label></fieldset>
  <div v-if="preview" class="notice stack compact"><h2>{{ form.title||'İlan başlığı' }}</h2><p>{{ form.description }}</p><p>{{ form.startsAt||'Tarih açıklanmadı' }} · {{ money(form.fee===''?null:Number(form.fee)*100) }}</p></div>
  <div class="row"><button class="button" :disabled="busy">{{ editing?'Değişiklikleri kaydet':'Taslağı oluştur' }}</button><button type="button" class="button secondary" @click="preview=!preview">Önizleme</button>
  <button v-if="editing" type="button" class="button secondary" @click="editing=undefined;form=defaultForm()">Kapat</button></div>
 </form>
 <section v-if="iid" class="section-block">
  <RequestState :pending="pending" :error="error" :empty="!data?.items?.length" @retry="load"><div class="stack">
   <article v-for="item in data?.items" :key="item.id" class="panel row spread"><div><h3>{{ item.title }}</h3><p>{{ datetime(item.startsAt) }}</p><span class="tag">{{ statusLabels[item.status] }}</span> <span v-if="item.demo" class="tag">Demo</span></div>
    <div v-if="editable" class="row"><button v-if="item.status!=='archived'" class="button secondary" @click="startEdit(item)">Düzenle</button>
     <button v-if="item.status==='draft'" class="button" :disabled="busy" @click="change(item,'publish')">Yayımla</button>
     <button v-if="item.status==='published'" class="button secondary" :disabled="busy" @click="change(item,'cancel')">İptal et</button>
     <button v-if="item.status!=='archived'" class="button secondary" :disabled="busy" @click="change(item,'archive')">Arşivle</button></div>
   </article>
  </div></RequestState><PageNav v-if="data" v-bind="data" @change="page=$event;load()" />
 </section>
</template>
