<script setup lang="ts">
import { ref,watch } from 'vue'
import { useRoute,useRouter } from 'vue-router'
import { api } from '../api/client'
import { useSession } from '../stores/session'
import { useRequest } from '../features/useRequest'
import type { EventItem,Page } from '../types/events'
import EventCard from '../components/features/EventCard.vue'
import PageTitle from '../components/ui/PageTitle.vue'
import RequestState from '../components/ui/RequestState.vue'
const route=useRoute(),router=useRouter(),session=useSession()
const status=ref(''),problem=ref('')
const {data,pending,error,load}=useRequest(async()=>{
 const [institution,events]=await Promise.all([api('/institutions/'+route.params.id),api<Page<EventItem>>('/institutions/'+route.params.id+'/public-events')])
 return {institution,events}
},false)
watch(()=>route.params.id,load,{immediate:true})
async function follow(){
 if(!session.user){await router.push({path:'/giris',query:{next:route.fullPath}});return}
 try{await api('/me/follows','POST',{id:route.params.id});status.value='Kurum takip ediliyor.'}
 catch(e){problem.value=(e as Error).message}
}
</script>
<template><RequestState :pending="pending" :error="error" @retry="load"><template v-if="data">
 <PageTitle :title="data.institution.name"><button class="button" @click="follow">Kurumu takip et</button></PageTitle>
 <div class="row"><span class="tag">{{ data.institution.verification_status==='verified'?'Doğrulanmış kurum':'Doğrulama bekliyor' }}</span><span v-if="data.institution.demo" class="tag">Demo kurum</span></div>
 <p v-if="status" role="status" class="notice">{{ status }}</p><p v-if="problem" role="alert" class="notice error">{{ problem }}</p>
 <section class="section-block stack"><h2>Yayımlanan etkinlikler</h2><div class="card-grid"><EventCard v-for="e in data.events.items" :key="e.id" :event="e" /></div><p v-if="!data.events.items.length">Aktif etkinlik bulunamadı.</p></section>
</template></RequestState></template>
