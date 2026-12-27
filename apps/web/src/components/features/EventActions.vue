<script setup lang="ts">
import { ref } from 'vue'
import { useRoute,useRouter } from 'vue-router'
import { api } from '../../api/client'
import { useSession } from '../../stores/session'
import { datetime } from '../../types/events'
import type { EventItem } from '../../types/events'
import { metric } from '../../features/metrics'
const props=defineProps<{event:EventItem}>()
const router=useRouter(),route=useRoute(),session=useSession()
const notice=ref(''),error=ref(''),pending=ref(false),application=ref(''),reportOpen=ref(false)
const reason=ref('wrong_date'),description=ref('')
const conflicts=ref<{title:string;startsAt:string}[]>([])
const conflictOpen=ref(false),transportUnknown=ref(false)
async function action(run:()=>Promise<void>,personal=true){
 if(personal&&!session.user){await router.push({path:'/giris',query:{next:route.fullPath}});return}
 notice.value='';error.value='';pending.value=true
 try{await run()}catch(e){error.value=(e as Error).message}finally{pending.value=false}
}
function favorite(){return action(async()=>{await api('/me/favorites','POST',{id:props.event.id});notice.value='Etkinlik favorilere eklendi.'})}
function calendar(confirmed=false){
 return action(async()=>{
  if(!confirmed){
   const result=await api('/me/calendar/preview','POST',{id:props.event.id})
   conflicts.value=result.conflicts??[]
   transportUnknown.value=result.transportUnknown
   if(conflicts.value.length||transportUnknown.value){conflictOpen.value=true;return}
  }
  await api('/me/calendar','POST',{id:props.event.id,confirmed})
  notice.value='Etkinlik takvime eklendi.'
  conflictOpen.value=false
 })
}
function apply(){return action(async()=>{
 const result=await metric(props.event.id,'apply-click')
 if(result.url){application.value=result.url;window.open(result.url,'_blank','noopener,noreferrer')}
},false)}
function report(){return action(async()=>{
 await api('/events/'+props.event.id+'/report','POST',{reason:reason.value,description:description.value})
 reportOpen.value=false;notice.value='İlan bildirimi alındı.'
})}
function history(){return action(async()=>{
 await api('/me/history','POST',{id:props.event.id,attendedAt:props.event.starts_at??new Date().toISOString()})
 notice.value='Kişisel katılım beyanı kaydedildi.'
})}
</script>
<template><section class="stack">
 <button v-if="event.application_url&&event.application_state!=='closed'" class="button" :disabled="pending" @click="apply">{{ event.demo?'Demo başvuru bağlantısı':'Resmi başvuru sayfası' }}</button>
 <a v-if="application" :href="application" target="_blank" rel="noopener noreferrer">Başvuru bağlantısını aç</a>
 <div class="row"><button class="button secondary" :disabled="pending" @click="favorite">Favoriye ekle</button>
 <button v-if="event.starts_at&&event.ends_at&&event.status==='published'&&(!event.time_precision||event.time_precision==='exact')" class="button secondary" :disabled="pending" @click="calendar()">Takvime ekle</button></div>
 <RouterLink :to="'/etkinlik/'+event.id+'/kontrol-listesi'">Başvuru kontrol listesi</RouterLink>
 <button v-if="event.ends_at&&Date.parse(event.ends_at)<=Date.now()" class="button secondary" @click="history">Katılım geçmişine ekle</button>
 <button class="button secondary" type="button" @click="reportOpen=!reportOpen">Hatalı ilan bildir</button>
 <form v-if="reportOpen" class="stack" @submit.prevent="report">
  <label>Sebep<select v-model="reason"><option value="wrong_date">Yanlış tarih</option><option value="wrong_place">Yanlış konum</option><option value="invalid_link">Geçersiz bağlantı</option><option value="outdated">Güncel değil</option><option value="misleading">Yanıltıcı</option><option value="other">Diğer</option></select></label>
  <label>Açıklama<textarea v-model="description" maxlength="1000"></textarea></label><button class="button">Bildir</button>
 </form>
 <div v-if="conflictOpen" class="notice stack" role="alert">
  <strong>Takvim uyarısı</strong><p v-if="transportUnknown">Ulaşım süresi doğrulanamadı.</p>
  <ul v-if="conflicts.length"><li v-for="c in conflicts" :key="c.title">{{ c.title }} · {{ datetime(c.startsAt) }}</li></ul>
  <div class="row"><button class="button" @click="calendar(true)">Yine de ekle</button><button class="button secondary" @click="conflictOpen=false">Vazgeç</button></div>
 </div>
 <p v-if="notice" class="notice" role="status">{{ notice }}</p><p v-if="error" class="notice error" role="alert">{{ error }}</p>
</section></template>
