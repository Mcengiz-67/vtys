<script setup lang="ts">
import { ref } from 'vue'
import { api } from '../api/client'
import { useRequest } from '../features/useRequest'
import type { RefItem } from '../types/events'
import PageTitle from '../components/ui/PageTitle.vue'
import RequestState from '../components/ui/RequestState.vue'
type Goal={id?:string;title:string;status:'active'|'completed';categories:string[]}
const form=ref<Goal>({title:'',status:'active',categories:[]})
const problem=ref(''),message=ref('')
const {data:categories}=useRequest(()=>api<{items:RefItem[]}>('/categories'))
const {data,pending,error,load}=useRequest(()=>api<{items:Goal[]}>('/me/goals'))
async function act(id?:string,remove=false){
 message.value='';problem.value=''
 try{
  const {id:_,...body}=form.value;void _
  await api('/me/goals'+(id?'/'+id:''),remove?'DELETE':id?'PATCH':'POST',remove?undefined:body)
  form.value={title:'',status:'active',categories:[]};message.value='Hedefler güncellendi.';await load()
 }catch(e){problem.value=(e as Error).message}
}
</script>
<template><PageTitle title="Kişisel hedefler"><RouterLink to="/oneriler">İlgili önerileri gör</RouterLink></PageTitle>
 <div class="split-layout"><form class="panel stack" @submit.prevent="act(form.id)">
 <h2>{{ form.id?'Hedefi düzenle':'Hedef ekle' }}</h2><label>Hedef<input v-model="form.title" required maxlength="180"></label>
 <label>Durum<select v-model="form.status"><option value="active">Aktif</option><option value="completed">Tamamlandı</option></select></label>
 <fieldset class="stack compact"><legend>İlgili kategoriler</legend><label v-for="c in categories?.items" :key="c.id" class="check"><input v-model="form.categories" type="checkbox" :value="c.id">{{ c.name }}</label></fieldset>
 <button class="button">Kaydet</button><p v-if="message" role="status">{{ message }}</p><p v-if="problem" role="alert">{{ problem }}</p>
 </form><RequestState :pending="pending" :error="error" :empty="!data?.items.length" @retry="load"><div class="stack"><article v-for="item in data?.items" :key="item.id" class="panel stack compact">
 <h3>{{ item.title }}</h3><p>{{ item.status==='active'?'Aktif':'Tamamlandı' }}</p><div class="row"><button class="button secondary" @click="form={...item,categories:[...item.categories]}">Düzenle</button><button class="button secondary" @click="act(item.id,true)">Kaldır</button></div></article></div></RequestState></div>
</template>
