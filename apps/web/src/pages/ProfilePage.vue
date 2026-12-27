<script setup lang="ts">
import { computed,ref,watch } from 'vue'
import { useRoute,useRouter } from 'vue-router'
import { api } from '../api/client'
import { useSession } from '../stores/session'
import { useRequest } from '../features/useRequest'
import type { RefItem } from '../types/events'
import PageTitle from '../components/ui/PageTitle.vue'
import RequestState from '../components/ui/RequestState.vue'
const route=useRoute(),router=useRouter(),session=useSession()
const questionnaire=computed(()=>route.path==='/anket')
const general=computed(()=>route.path==='/profil')
const step=ref(0),error=ref(''),message=ref(''),saving=ref(false)
const form=ref<any>({})
const initialGoal=ref('')
const {data,pending,error:loadError,load}=useRequest(async()=>{
 const results=await Promise.all([api('/me/preferences'),...['cities','districts','categories','interests'].map(x=>api<{items:RefItem[]}>('/'+x))])
 form.value={...results[0],budget:results[0].budget_minor===null?'':results[0].budget_minor/100}
 return {cities:results[1].items as RefItem[],districts:results[2].items as RefItem[],categories:results[3].items as RefItem[],interests:results[4].items as RefItem[]}
})
watch(()=>route.path,()=>{step.value=0;message.value='';error.value=''})
const districts=computed(()=>data.value?.districts.filter(d=>d.city_id===form.value.city_id))
const days=['Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi','Pazar']
const nullableNumber=(value:unknown)=>value===''||value==null?null:Number(value)
function nextPath(){const next=route.query.next;return typeof next==='string'&&/^\/(?![\/\\])/.test(next)&&next!=='/'?next:'/oneriler'}
async function save(skip=false){
 if(questionnaire.value&&!skip&&step.value<2){step.value++;return}
 error.value='';message.value='';saving.value=true
 try {
  if(general.value)await api('/me/profile','PATCH',{display_name:form.value.display_name})
  else if(skip)await api('/me/preferences','PATCH',{onboarding_done:true})
  else {
   const p=form.value
   await api('/me/preferences','PATCH',{
    age_min:nullableNumber(p.age_min),age_max:nullableNumber(p.age_max),
    city_id:p.city_id||null,district_id:p.district_id||null,occupation:p.occupation||null,education:p.education||null,
    accessibility:p.accessibility||null,budget_minor:nullableNumber(p.budget)===null?null:Math.round(Number(p.budget)*100),
    max_distance_km:nullableNumber(p.max_distance_km),onboarding_done:true,availability_declared:p.availability_declared || p.availability.length>0,
    free_first:p.free_first,availability:p.availability,categories:p.categories,interests:p.interests,
    ...(initialGoal.value.trim()?{initialGoals:[initialGoal.value.trim()]}:{}),
   })
  }
  await session.reload()
  if(questionnaire.value)await router.replace(nextPath());else message.value='Değişiklikler kaydedildi.'
 } catch(e){error.value=(e as Error).message}
 finally{saving.value=false}
}
async function logout(){try{await session.signOut();await router.replace('/')}catch(e){error.value=(e as Error).message}}
</script>
<template>
 <PageTitle :title="general?'Profil':questionnaire?'Kişiselleştirme anketi':'Ayarlar'" />
 <RequestState :pending="pending" :error="loadError" @retry="load">
  <form v-if="data" class="panel form-page stack" @submit.prevent="save()">
   <template v-if="general">
    <label>Görünen ad<input v-model="form.display_name" required></label>
    <nav class="pill-list" aria-label="Kişisel sayfalar"><RouterLink class="pill" to="/ayarlar">Tercihler</RouterLink><RouterLink class="pill" to="/bildirimler">Bildirimler</RouterLink><RouterLink class="pill" to="/favoriler">Favoriler</RouterLink><RouterLink class="pill" to="/takipler">Takipler</RouterLink><RouterLink class="pill" to="/gecmis">Katılım geçmişi</RouterLink><RouterLink class="pill" to="/hedefler">Hedefler</RouterLink></nav>
   </template>
   <template v-else>
    <p v-if="questionnaire" role="status">Adım {{ step+1 }} / 3</p>
    <fieldset v-show="!questionnaire||step===0" class="form-grid"><legend>Şehir ve kişisel bilgiler</legend>
     <label>Şehir<select v-model="form.city_id" @change="form.district_id=null"><option :value="null">Seçin</option><option v-for="x in data.cities" :key="x.id" :value="x.id">{{ x.name }}</option></select></label>
     <label>İlçe<select v-model="form.district_id"><option :value="null">Seçin</option><option v-for="x in districts" :key="x.id" :value="x.id">{{ x.name }}</option></select></label>
     <label>En küçük yaş<input v-model="form.age_min" type="number" min="0" max="120"></label><label>En büyük yaş<input v-model="form.age_max" type="number" min="0" max="120"></label>
     <label>Statü<select v-model="form.occupation"><option :value="null">Belirtmek istemiyorum</option><option>Öğrenci</option><option>Çalışan</option><option>Emekli</option><option>Diğer</option></select></label>
     <label>Eğitim<select v-model="form.education"><option :value="null">Belirtmek istemiyorum</option><option>İlköğretim</option><option>Lise</option><option>Üniversite</option><option>Lisansüstü</option></select></label>
     <label>Erişilebilirlik tercihi<input v-model="form.accessibility" maxlength="320"></label>
    </fieldset>
    <fieldset v-show="!questionnaire||step===1" class="stack"><legend>İlgi ve bütçe</legend>
     <div class="form-grid"><label>Etkinlik bütçesi (₺)<input v-model="form.budget" type="number" min="0" step="0.01"></label><label>Azami mesafe (km)<input v-model="form.max_distance_km" type="number" min="0" step="0.1"></label></div>
     <label class="check"><input v-model="form.free_first" type="checkbox"> Ücretsiz etkinlikleri öncele</label>
     <div><strong>Kategoriler</strong><div class="check-grid"><label v-for="c in data.categories" :key="c.id" class="check"><input v-model="form.categories" type="checkbox" :value="c.id">{{ c.name }}</label></div></div>
     <div><strong>İlgi alanları</strong><div class="check-grid"><label v-for="i in data.interests" :key="i.id" class="check"><input v-model="form.interests" type="checkbox" :value="i.id">{{ i.name }}</label></div></div>
    </fieldset>
    <fieldset v-show="!questionnaire||step===2" class="stack"><legend>Müsaitlik ve hedef</legend>
     <label class="check"><input v-model="form.availability_declared" type="checkbox"> Müsaitlik tercihlerimi kullan</label>
     <div v-for="(slot,index) in form.availability" :key="index" class="form-grid">
      <label>Gün<select v-model.number="slot.weekday"><option v-for="(day,id) in days" :key="day" :value="id+1">{{ day }}</option></select></label>
      <label>Başlangıç<input v-model="slot.local_start" type="time"></label><label>Bitiş<input v-model="slot.local_end" type="time"></label>
      <button class="button secondary" type="button" @click="form.availability.splice(index,1)">Aralığı kaldır</button>
     </div>
     <button class="button secondary" type="button" @click="form.availability.push({weekday:6,local_start:'09:00',local_end:'18:00'})">Saat aralığı ekle</button>
     <label v-if="questionnaire">Bir kişisel hedef<input v-model="initialGoal" maxlength="180"></label><RouterLink v-else to="/hedefler">Hedefleri düzenle</RouterLink>
    </fieldset>
   </template>
   <p v-if="error" role="alert" class="notice error">{{ error }}</p><p v-if="message" role="status" class="notice">{{ message }}</p>
   <div class="row">
    <button class="button" :disabled="saving">{{ questionnaire&&step<2?'Devam et':'Kaydet' }}</button>
    <button v-if="questionnaire&&step" type="button" class="button secondary" @click="step--">Geri</button>
    <button v-if="questionnaire" type="button" class="button secondary" :disabled="saving" @click="save(true)">Şimdilik atla</button>
    <button v-if="general" type="button" class="button secondary" @click="logout">Çıkış yap</button>
   </div>
  </form>
 </RequestState>
</template>
