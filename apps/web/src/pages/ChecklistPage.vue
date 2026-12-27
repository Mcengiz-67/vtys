<script setup lang="ts">
import { computed,ref,watch } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api/client'
import { useRequest } from '../features/useRequest'
import PageTitle from '../components/ui/PageTitle.vue'
import RequestState from '../components/ui/RequestState.vue'
import EventActions from '../components/features/EventActions.vue'
import type { EventItem } from '../types/events'
const route=useRoute()
type Item={id:string;kind:string;label:string;required:boolean;checked:boolean}
const base=computed(()=>'/me/checklists/'+route.params.id)
const {data,pending,error,load}=useRequest(()=>api<{event:EventItem;items:Item[]}>(base.value),false)
watch(base,load,{immediate:true})
const problem=ref('')
async function check(item:Item,value:boolean){
 problem.value=''
 try{await api(base.value+'/'+item.kind+'/'+item.id,'PATCH',{checked:value});item.checked=value}
 catch(e){problem.value=(e as Error).message;await load()}
}
</script>
<template><PageTitle title="Başvuru kontrol listesi" :description="data?.event.title" />
 <RequestState :pending="pending" :error="error" @retry="load">
  <div v-if="data" class="detail-grid">
   <section class="panel stack">
    <p role="status">{{ data.items.filter(i=>i.checked).length }} / {{ data.items.length }} hazır</p>
    <p v-if="!data.items.length">Kurum belge veya koşul bilgisi paylaşmamış.</p>
    <label v-for="item in data.items" :key="item.id" class="check">
     <input type="checkbox" :checked="item.checked" @change="check(item,($event.target as HTMLInputElement).checked)">
     {{ item.label }} <span class="tag">{{ item.required?'Zorunlu':'İsteğe bağlı' }}</span>
    </label>
    <p v-if="problem" role="alert" class="notice error">{{ problem }}</p>
   </section><aside class="panel stack"><RouterLink :to="'/etkinlik/'+data.event.id">İlan detayına dön</RouterLink><EventActions :event="data.event" /></aside>
  </div>
 </RequestState>
</template>
