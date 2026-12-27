<script setup lang="ts">
import { computed,ref,watch } from 'vue'
import { useRoute } from 'vue-router'
import { api,withQuery } from '../api/client'
import { useRequest } from '../features/useRequest'
import { datetime } from '../types/events'
import PageNav from '../components/ui/PageNav.vue'
import EventCard from '../components/features/EventCard.vue'
import PageTitle from '../components/ui/PageTitle.vue'
import RequestState from '../components/ui/RequestState.vue'
const route=useRoute()
const modes:Record<string,{title:string;api:string}>={
 '/favoriler':{title:'Favoriler',api:'favorites'},'/takvim':{title:'Takvimim',api:'calendar'},
 '/takipler':{title:'Takip edilen kurumlar',api:'follows'},'/gecmis':{title:'Katılım geçmişi',api:'history'},
 '/bildirimler':{title:'Bildirimler',api:'notifications'},
}
const mode=computed(()=>modes[route.path]!)
const page=ref(1),read=ref(''),notifyType=ref(''),filter=ref(''),calendarMode=ref<'week'|'day'>('week'),edit=ref(''),date=ref('')
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
const selectedDay=ref(today())
const message=ref(''),problem=ref('')
const url=computed(()=>'/me/'+mode.value.api)
const {data,pending,error,load}=useRequest(()=>api(withQuery(url.value,{page:page.value,pageSize:20,read:read.value,type:notifyType.value})),false)
watch(()=>route.path,()=>{page.value=1;read.value='';notifyType.value='';filter.value='';edit.value='';message.value='';problem.value='';load()},{immediate:true})
const displayed=computed(()=>{
 const items=data.value?.items??[]
 if(mode.value.api==='calendar'){
  const end=new Date(+new Date(selectedDay.value)+(calendarMode.value==='week'?7:1)*86400000).toISOString().slice(0,10)
  return items.filter((e:any)=>{
   if(!e.starts_at)return false
   const d=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(e.starts_at))
   return d>=selectedDay.value&&d<end
  })
 }
 return filter.value?items.filter((i:any)=>i.title?.toLocaleLowerCase('tr').includes(filter.value.toLocaleLowerCase('tr'))):items
})
async function change(path:string,method:string,body?:object){
 message.value='';problem.value=''
 try{await api(url.value+path,method,body);message.value='Değişiklik kaydedildi.';edit.value='';await load()}
 catch(e){problem.value=(e as Error).message}
}
function saveDate(id:string){if(date.value)void change('/'+id,'PATCH',{attendedAt:new Date(date.value+'T12:00:00+03:00').toISOString()})}
</script>
<template>
 <PageTitle :title="mode.title" :description="mode.api==='history'?'Kendi beyanınıza dayanan katılım kayıtları.':undefined" />
 <div v-if="mode.api==='calendar'" class="row panel"><label>Başlangıç günü<input v-model="selectedDay" type="date"></label><label>Görünüm<select v-model="calendarMode"><option value="week">Hafta</option><option value="day">Gün</option></select></label></div>
 <div v-if="mode.api==='favorites'" class="row panel"><label>Kaydedilenlerde ara<input v-model="filter" type="search"></label></div>
 <div v-if="mode.api==='notifications'" class="row panel"><label>Okunma durumu<select v-model="read" @change="page=1;load()"><option value="">Tümü</option><option value="false">Okunmadı</option><option value="true">Okundu</option></select></label>
  <label>Tür<select v-model="notifyType" @change="page=1;load()"><option value="">Tümü</option><option value="published">Yeni ilan</option><option value="changed">Değişiklik</option><option value="cancelled">İptal</option><option value="event_reminder">Etkinlik hatırlatması</option><option value="deadline_reminder">Başvuru hatırlatması</option></select></label>
  <button class="button secondary" @click="change('/read-all','POST')">Tümünü okundu işaretle</button>
 </div>
 <p v-if="message" class="notice" role="status">{{ message }}</p><p v-if="problem" class="notice error" role="alert">{{ problem }}</p>
 <section class="section-block"><RequestState :pending="pending" :error="error" :empty="displayed.length===0" @retry="load">
  <div class="card-grid narrow">
   <template v-if="mode.api==='notifications'"><article v-for="item in displayed" :key="item.id" class="panel stack compact">
    <span class="tag">{{ item.read_at?'Okundu':'Okunmadı' }}</span><p>{{ item.message }}</p><small>{{ datetime(item.created_at) }}</small>
    <RouterLink v-if="item.event_id" :to="'/etkinlik/'+item.event_id">Etkinliği aç</RouterLink>
    <RouterLink v-if="['changed','cancelled'].includes(item.type)" :to="{path:'/etkinlik/'+item.event_id,query:{alternatif:'1'}}">Alternatifleri gör</RouterLink>
    <button class="button secondary" @click="change('/'+item.id,'PATCH',{read:!item.read_at})">{{ item.read_at?'Okunmadı işaretle':'Okundu işaretle' }}</button>
   </article></template>
   <template v-else-if="mode.api==='follows'"><article v-for="item in displayed" :key="item.id" class="panel stack"><h2><RouterLink :to="'/kurum/'+item.id">{{ item.name }}</RouterLink></h2>
    <button class="button secondary" @click="change('/'+item.id,'DELETE')">Takibi bırak</button></article></template>
   <template v-else><EventCard v-for="item in displayed" :key="item.id" :event="item">
    <p v-if="item.attended_at">Katılım: {{ datetime(item.attended_at) }}</p>
    <form v-if="edit===item.id" class="stack compact" @submit.prevent="saveDate(item.id)"><label>Katılım günü<input v-model="date" type="date" required></label><button class="button">Kaydet</button></form>
    <div class="row"><button v-if="mode.api==='history'" class="button secondary" @click="edit=item.id;date=item.attended_at.slice(0,10)">Düzenle</button>
     <button class="button secondary" @click="change('/'+item.id,'DELETE')">Kaldır</button></div>
   </EventCard></template>
  </div>
 </RequestState><PageNav v-if="data" v-bind="data" @change="page=$event;load()" /></section>
</template>
