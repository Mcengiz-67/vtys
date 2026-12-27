<script setup lang="ts">
import { computed,ref,watch } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api/client'
import { useRequest } from '../features/useRequest'
import { statusLabels } from '../types/events'
import type { RefItem } from '../types/events'
import PageTitle from '../components/ui/PageTitle.vue'
import RequestState from '../components/ui/RequestState.vue'
import PageNav from '../components/ui/PageNav.vue'
const route=useRoute()
const map:Record<string,{title:string;endpoint:string}>={
 kullanicilar:{title:'Kullanıcılar',endpoint:'users'},kurumlar:{title:'Kurumlar ve doğrulamalar',endpoint:'institutions'},
 kategoriler:{title:'Kategoriler',endpoint:'categories'},ilanlar:{title:'İlan moderasyonu',endpoint:'events'},
 raporlar:{title:'Hatalı ilan bildirimleri',endpoint:'reports'},
}
const mode=computed(()=>map[route.path.split('/').at(-1)??''])
const page=ref(1),problem=ref(''),notice=ref(''),name=ref(''),city=ref(''),url=ref(''),memberUser=ref(''),memberInstitution=ref(''),memberPermission=ref('editor')
const edit=ref<any>()
const {data:refs}=useRequest(()=>api<{items:RefItem[]}>('/cities'))
const {data,pending,error,load}=useRequest(()=>mode.value?api('/admin/'+mode.value.endpoint+'?page='+page.value):api('/admin/statistics'),false)
watch(()=>route.path,()=>{page.value=1;edit.value=undefined;name.value='';notice.value='';problem.value='';load()},{immediate:true})
async function mutate(path:string,method:string,body:object){
 problem.value='';notice.value=''
 try{await api(path,method,body);notice.value='İşlem tamamlandı.';edit.value=undefined;await load()}
 catch(e){problem.value=(e as Error).message}
}
function createCategory(){return mutate('/admin/categories','POST',{name:name.value})}
function createInstitution(){return mutate('/admin/institutions','POST',{name:name.value,city_id:city.value,official_url:url.value||null})}
function membership(){return mutate('/admin/institutions/'+memberInstitution.value+'/members/'+memberUser.value,'PATCH',{permission:memberPermission.value,status:'active'})}
</script>
<template><PageTitle :title="mode?.title??'Admin paneli'" />
 <div v-if="mode?.endpoint==='institutions'" class="detail-grid">
  <form class="panel stack" @submit.prevent="createInstitution"><h2>Kurum ekle</h2><label>Kurum adı<input v-model="name" required></label><label>Şehir<select v-model="city" required><option value="">Seçin</option><option v-for="i in refs?.items" :key="i.id" :value="i.id">{{ i.name }}</option></select></label><label>Resmi HTTPS bağlantısı<input v-model="url" type="url"></label><button class="button">Kurum ekle</button></form>
  <form class="panel stack" @submit.prevent="membership"><h2>Üyelik onayı</h2><label>Hesap kimliği<input v-model="memberUser" required></label><label>Kurum<select v-model="memberInstitution" required><option value="">Seçin</option><option v-for="i in data?.items" :key="i.id" :value="i.id">{{ i.name }}</option></select></label><label>Yetki<select v-model="memberPermission"><option value="editor">Düzenleme</option><option value="reader">Okuma</option></select></label><button class="button">Üyeliği onayla</button></form>
 </div>
 <form v-if="mode?.endpoint==='categories'" class="row panel" @submit.prevent="createCategory"><label>Kategori adı<input v-model="name" required></label><button class="button">Kategori ekle</button></form>
 <p v-if="notice" class="notice" role="status">{{ notice }}</p><p v-if="problem" class="notice error" role="alert">{{ problem }}</p>
 <section class="section-block"><RequestState :pending="pending" :error="error" :empty="mode&&data?.items?.length===0" @retry="load">
  <div v-if="!mode&&data?.summary" class="card-grid"><div class="panel"><h2>{{ data.summary.users }}</h2><p>Kullanıcı</p></div><div class="panel"><h2>{{ data.summary.institutions }}</h2><p>Kurum</p></div><div class="panel"><h2>{{ data.summary.active_events }}</h2><p>Aktif ilan</p></div></div>
  <div v-else class="stack">
   <article v-for="i in data?.items??[]" :key="i.id" class="panel stack compact">
    <template v-if="mode?.endpoint==='users'"><div class="row spread"><div><h2>{{ i.email }}</h2><p>{{ i.id }}</p><span class="tag">{{ i.status==='active'?'Etkin':'Askıda' }}</span> <span class="tag">{{ {admin:'Yönetici',institution:'Kurum',citizen:'Vatandaş'}[i.role as string]??i.role }}</span></div>
    <button class="button secondary" @click="mutate('/admin/users/'+i.id,'PATCH',{status:i.status==='active'?'suspended':'active'})">{{ i.status==='active'?'Askıya al':'Etkinleştir' }}</button></div></template>
    <template v-else-if="mode?.endpoint==='institutions'"><div class="row spread"><div><h2>{{ i.name }}</h2><p>{{ i.city_name }}</p><span class="tag">{{ i.verification_status==='verified'?'Doğrulanmış':'Doğrulanmamış' }}</span></div>
     <div class="row"><button class="button" @click="mutate('/admin/institutions/'+i.id,'PATCH',{verification_status:'verified'})">Doğrula</button><button class="button secondary" @click="mutate('/admin/institutions/'+i.id,'PATCH',{verification_status:'rejected'})">Doğrulamayı kaldır</button><button class="button secondary" @click="edit={...i,hosts:''}">Düzenle</button></div></div>
     <form v-if="edit?.id===i.id" class="form-grid" @submit.prevent="mutate('/admin/institutions/'+i.id,'PATCH',{name:edit.name,official_url:edit.official_url||null,...(edit.hosts.trim()?{hosts:edit.hosts.split(',').map((s:string)=>s.trim())}:{})})"><label>Ad<input v-model="edit.name" required></label><label>Resmi HTTPS bağlantısı<input v-model="edit.official_url" type="url"></label><label>Ek izinli alan adları<input v-model="edit.hosts" placeholder="Virgülle ayırın"></label><button class="button">Kaydet</button></form>
     <div v-for="m in i.members" :key="m.user_id" class="row"><small>{{ m.user_id }} · {{ m.status==='active'?'Aktif':'Kaldırılmış' }}</small><button v-if="m.status==='active'" class="button secondary" @click="mutate('/admin/institutions/'+i.id+'/members/'+m.user_id,'PATCH',{status:'revoked',permission:m.permission})">Yetkiyi kaldır</button></div>
    </template>
    <template v-else-if="mode?.endpoint==='categories'"><div class="row spread"><h2>{{ i.name }}</h2><div class="row"><button class="button secondary" @click="edit={...i}">Adı düzenle</button><button class="button secondary" @click="mutate('/admin/categories/'+i.id,'PATCH',{active:!i.active})">{{ i.active?'Pasifleştir':'Etkinleştir' }}</button></div></div>
     <form v-if="edit?.id===i.id" class="row" @submit.prevent="mutate('/admin/categories/'+i.id,'PATCH',{name:edit.name})"><label>Kategori adı<input v-model="edit.name" required></label><button class="button">Kaydet</button></form>
    </template>
    <template v-else-if="mode?.endpoint==='events'"><div class="row spread"><div><h2>{{ i.title }}</h2><span class="tag">{{ statusLabels[i.status] }}</span></div><div class="row">
     <button v-if="i.status==='draft'" class="button" @click="mutate('/institutions/'+i.institution_id+'/events/'+i.id+'/publish','POST',{expectedVersion:i.version})">Yayımla</button>
     <button v-if="i.status==='published'" class="button secondary" @click="mutate('/institutions/'+i.institution_id+'/events/'+i.id+'/cancel','POST',{expectedVersion:i.version})">İptal et</button>
     <button v-if="i.status!=='archived'" class="button secondary" @click="mutate('/institutions/'+i.institution_id+'/events/'+i.id+'/archive','POST',{expectedVersion:i.version})">Arşivle</button>
    </div></div></template>
    <template v-else><h2>{{ i.title }}</h2><p>{{ i.description || 'Açıklama yok' }}</p><span class="tag">{{ {open:'Açık',in_review:'İncelemede',resolved:'Çözüldü',rejected:'Reddedildi'}[i.status as string]??i.status }}</span><div class="row">
     <button class="button secondary" @click="mutate('/admin/reports/'+i.id,'PATCH',{status:'in_review'})">İncelemeye al</button><button class="button" @click="mutate('/admin/reports/'+i.id,'PATCH',{status:'resolved'})">Çözüldü</button><button class="button secondary" @click="mutate('/admin/reports/'+i.id,'PATCH',{status:'rejected'})">Reddet</button></div>
    </template>
   </article>
  </div></RequestState><PageNav v-if="data?.total!==undefined" v-bind="data" @change="page=$event;load()" />
 </section>
</template>
