<script setup lang="ts">
import { ref } from 'vue'
import { useRoute,useRouter } from 'vue-router'
import { api } from '../api/client'
import { useSession } from '../stores/session'
import { useRequest } from '../features/useRequest'
import PageTitle from '../components/ui/PageTitle.vue'
import RequestState from '../components/ui/RequestState.vue'
import Recommendations from '../components/features/Recommendations.vue'
const route=useRoute(),router=useRouter(),session=useSession()
const title=ref(''),token=ref(typeof route.query.davet==='string'?route.query.davet:''),link=ref(''),problem=ref(''),message=ref(''),recommend=ref<any>(),active=ref('')
const {data,pending,error,load}=useRequest(()=>api('/groups'))
async function run(action:()=>Promise<void>){problem.value='';message.value='';try{await action()}catch(e){problem.value=(e as Error).message}}
function create(){return run(async()=>{await api('/groups','POST',{title:title.value});title.value='';await load()})}
function join(){return run(async()=>{await api('/groups/join','POST',{token:token.value.trim()});token.value='';await router.replace('/birlikte');await load();message.value='Davet kabul edildi. Öneriler için onay verin.'})}
function invite(id:string){return run(async()=>{const r=await api('/groups/'+id+'/invite','POST');link.value=new URL('/birlikte?davet='+r.token,location.origin).href;message.value='Davet 24 saat içinde bir kez kullanılabilir.'})}
function consent(id:string,value:boolean){return run(async()=>{await api('/groups/'+id+'/consent','POST',{consent:value});recommend.value=undefined;await load()})}
function leave(id:string){return run(async()=>{await api('/groups/'+id+'/leave','POST');recommend.value=undefined;await load()})}
function suggestions(id:string){return run(async()=>{active.value=id;recommend.value=await api('/groups/'+id+'/recommendations')})}
</script>
<template><PageTitle title="Birlikte etkinlik bul" />
 <div class="detail-grid"><section class="panel stack"><form class="stack" @submit.prevent="create"><h2>Grup oluştur</h2><label>Grup adı<input v-model="title" required maxlength="180"></label><button class="button">Oluştur</button></form>
  <form class="stack" @submit.prevent="join"><h2>Daveti kabul et</h2><label>Davet kodu<input v-model="token" required></label><button class="button secondary">Gruba katıl</button></form>
 </section><section class="stack"><RequestState :pending="pending" :error="error" :empty="!data?.items?.length" @retry="load">
  <article v-for="g in data?.items" :key="g.id" class="panel stack compact"><h2>{{ g.title }}</h2><p>{{ g.members_count }} aktif katılımcı</p>
   <p>{{ g.consent_at?'Ortak önerilere onay verdiniz.':'Ortak öneriler için açık onayınız gerekli.' }}</p>
   <div class="row"><button class="button secondary" @click="consent(g.id,!g.consent_at)">{{ g.consent_at?'Onayı geri çek':'Onay ver' }}</button>
   <button v-if="g.owner_id===session.user?.id" class="button secondary" @click="invite(g.id)">Davet oluştur</button>
   <button v-else class="button secondary" @click="leave(g.id)">Gruptan ayrıl</button>
   <button v-if="g.consent_at" class="button" @click="suggestions(g.id)">Ortak öneriler</button></div>
   <RouterLink v-if="g.consent_at&&g.owner_id===session.user?.id" :to="{path:'/planlayici',query:{groupId:g.id}}">Ortak plan oluştur</RouterLink>
  </article></RequestState></section></div>
 <p v-if="problem" role="alert" class="notice error">{{ problem }}</p><p v-if="message" role="status" class="notice">{{ message }}</p>
 <label v-if="link" class="panel">Davet bağlantısı<input :value="link" readonly @focus="($event.target as HTMLInputElement).select()"></label>
 <section v-if="recommend" class="section-block stack"><h2>Ortak etkinlik önerileri</h2><Recommendations :key="active" :items="recommend.items??[]" /><h3 v-if="recommend.review?.length">Kontrol gerekenler</h3><Recommendations v-if="recommend.review?.length" :items="recommend.review" /></section>
</template>
