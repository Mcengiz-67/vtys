<script setup lang="ts">
import { computed,ref,watch } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api/client'
import { useRequest } from '../features/useRequest'
import { datetime,eventFee,statusLabels } from '../types/events'
import type { EventItem } from '../types/events'
import RequestState from '../components/ui/RequestState.vue'
import EventActions from '../components/features/EventActions.vue'
import Recommendations from '../components/features/Recommendations.vue'
import { useSession } from '../stores/session'
import { metric } from '../features/metrics'
const route=useRoute(),session=useSession()
const {data,pending,error,load}=useRequest(()=>api<EventItem>('/events/'+route.params.id),false)
watch(()=>route.params.id,load,{immediate:true})
const eligibility=ref<any>(),alternatives=ref<any>(),problem=ref('')
const photoUnavailable=ref(false)
const endTimeKnown=computed(()=>data.value?.time_precision!=='date'&&data.value?.time_precision!=='start')
const displayEnd=computed(()=>endTimeKnown.value||Boolean(data.value?.ends_at&&
 datetime(data.value.ends_at,false)!==datetime(data.value.starts_at,false)))
async function showAlternatives(){
 if(!data.value)return
 try{alternatives.value=await api('/events/'+data.value.id+'/alternatives')}catch(e){problem.value=(e as Error).message}
}
watch(data,async(event)=>{
 eligibility.value=undefined;alternatives.value=undefined;problem.value='';photoUnavailable.value=false
 if(!event)return
 void metric(event.id,'impression').then(()=>metric(event.id,'view')).catch(()=>undefined)
 if(session.user)try{eligibility.value=await api('/events/'+event.id+'/eligibility');if(route.query.alternatif==='1')await showAlternatives()}catch(e){problem.value=(e as Error).message}
})
</script>
<template>
 <RequestState :pending="pending" :error="error" @retry="load">
  <article v-if="data">
   <p><RouterLink to="/kesfet">Keşfet</RouterLink> / {{ data.source_category || data.category_name }}</p>
   <header class="detail-head"><div class="row"><span v-if="data.demo" class="tag">Demo ilan</span><span class="tag">{{ statusLabels[data.lifecycle_state??data.status] }}</span></div><h1>{{ data.title }}</h1><p><RouterLink :to="'/kurum/'+data.institution_id">{{ data.institution_name }}</RouterLink> <span v-if="data.verification_status==='verified'" class="tag">Doğrulanmış kurum</span></p></header>
   <div class="detail-grid"><section class="panel stack">
    <img v-if="data.image_url&&!photoUnavailable" class="event-photo" :src="data.image_url" :alt="`${data.title} etkinlik görseli`" referrerpolicy="no-referrer" @error="photoUnavailable=true">
    <h2>Etkinlik hakkında</h2><p class="event-description">{{ data.description }}</p>
    <p v-if="data.source_url" class="muted">Kaynak <a :href="data.source_url" target="_blank" rel="noopener noreferrer">{{ data.source_name }}</a>
     <template v-if="data.license_url"> · <a :href="data.license_url" target="_blank" rel="noopener noreferrer">Açık veri lisansı</a></template></p>
    <p>{{ data.accessibility_info||'Erişilebilirlik bilgisi paylaşılmadı.' }}</p>
    <h2>Katılım koşulları</h2><div v-if="eligibility" class="stack compact"><strong>{{ statusLabels[eligibility.status] }}</strong><ul><li v-for="reason in eligibility.reasons" :key="reason">{{ reason }}</li></ul></div><RouterLink v-else-if="!session.user" :to="{path:'/giris',query:{next:route.fullPath}}">Uygunluğu görmek için giriş yap</RouterLink><p v-if="data.min_age!=null||data.max_age!=null">Yaş: {{ data.min_age??'Alt sınır yok' }} – {{ data.max_age??'Üst sınır yok' }}</p>
    <p v-if="data.requirements_status==='unknown'">Koşul bilgileri eksik.</p>
    <ul v-if="data.requirements?.length"><li v-for="r in data.requirements" :key="r.id">{{ r.description }}</li></ul>
    <h2>Gerekli belgeler</h2><ul v-if="data.documents?.length"><li v-for="d in data.documents" :key="d.id">{{ d.name }}</li></ul><p v-else>Belge bilgisi paylaşılmadı.</p>
   </section><aside class="panel stack">
    <h2>Tarih ve konum</h2><dl><dt>Başlangıç</dt><dd>{{ datetime(data.starts_at,data.time_precision!=='date') }}</dd>
    <template v-if="displayEnd"><dt>Bitiş</dt><dd>{{ datetime(data.ends_at,endTimeKnown) }}</dd></template>
    <template v-if="data.time_precision==='date'||data.time_precision==='start'"><dt>Saat bilgisi</dt><dd>{{ data.time_precision==='date'?'Kaynakta açıklanmadı':'Bitiş saati kaynakta açıklanmadı' }}</dd></template>
    <dt>Yer</dt><dd>{{ [data.venue_name,data.district_name,data.city_name].filter(Boolean).join(' · ') }}<br>{{ data.address }}</dd>
    <dt>Ücret</dt><dd>{{ eventFee(data) }}</dd><template v-if="data.admission"><dt>Giriş biçimi</dt><dd>{{ data.admission }}</dd></template><dt>Kontenjan</dt><dd>{{ data.capacity??'Bilinmiyor' }}</dd><dt>Son başvuru</dt><dd>{{ datetime(data.application_deadline) }}</dd>
    <dt>Alan</dt><dd>{{ data.environment==='outdoor'?'Açık':data.environment==='indoor'?'Kapalı':'Bilinmiyor' }}</dd></dl>
    <span class="tag">{{ statusLabels[data.application_state] }}</span><EventActions :key="data.id" :event="data" />
   </aside></div>
   <section v-if="session.user" class="section-block stack"><h2>Alternatif etkinlikler</h2><button v-if="!alternatives" class="button secondary" @click="showAlternatives">Alternatifleri gör</button><p v-if="problem" role="alert" class="notice error">{{ problem }}</p><template v-if="alternatives"><Recommendations :items="alternatives.items??[]" /><h3 v-if="alternatives.review?.length">Kontrol gereken seçenekler</h3><Recommendations v-if="alternatives.review?.length" :items="alternatives.review" /></template></section>
  </article>
 </RequestState>
</template>
<style scoped>
.event-photo { display:block; width:100%; max-height:32rem; object-fit:contain; object-position:center; border-radius:var(--radius-control); background:var(--accent-soft); }
.event-description { white-space:pre-line; overflow-wrap:anywhere; }
</style>
