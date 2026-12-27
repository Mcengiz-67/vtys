<script setup lang="ts">
import { computed,ref,watch } from 'vue'
import { useRouter } from 'vue-router'
import { api,withQuery } from '../api/client'
import { useRequest } from '../features/useRequest'
import EventCard from '../components/features/EventCard.vue'
import CatalogSearch from '../components/features/CatalogSearch.vue'
import HeroShader from '../components/ui/HeroShader.vue'
import RequestState from '../components/ui/RequestState.vue'
import type { EventItem,Page,RefItem } from '../types/events'
const router=useRouter()
const city=ref(''),query=ref('')
const {data:references}=useRequest(async()=>{
 const [cities,categories]=await Promise.all([api<{items:RefItem[]}>('/cities'),api<{items:RefItem[]}>('/categories')])
 return {cities:cities.items,categories:categories.items}
})
const {data,pending,error,load}=useRequest(()=>api<Page<EventItem>>(withQuery('/events',{cityId:city.value,pageSize:8})))
watch(city,load)
const cityName=computed(()=>references.value?.cities.find(c=>c.id===city.value)?.name)
function search(){router.push({path:'/kesfet',query:{cityId:city.value||undefined,q:query.value.trim()||undefined}})}
</script>
<template>
 <section class="home-hero">
  <HeroShader />
  <div class="hero-copy">
   <h1>Şehrinde <em>ne var?</em></h1>
   <p>Konserleri, gösterileri ve kursları keşfet.</p>
   <form @submit.prevent="search">
    <CatalogSearch v-model:city="city" v-model:query="query" :cities="references?.cities" action="Etkinlik ara" />
   </form>
   <div class="hero-links row">
    <RouterLink :to="{path:'/harita',query:{cityId:city||undefined}}">Haritada gör <span aria-hidden="true">↗</span></RouterLink>
    <RouterLink to="/gezi">Rota oluştur <span aria-hidden="true">↗</span></RouterLink>
   </div>
  </div>
 </section>
 <nav v-if="references?.categories.length" class="category-strip" aria-label="Etkinlik kategorileri">
  <RouterLink v-for="c in references.categories" :key="c.id" class="pill" :to="{path:'/kesfet',query:{categoryId:c.id,cityId:city||undefined}}">{{ c.name }}</RouterLink>
 </nav>
 <section class="section-block home-events" aria-labelledby="upcoming">
  <div class="row spread section-heading">
   <h2 id="upcoming">{{ cityName?cityName+' etkinlikleri':'Yaklaşan etkinlikler' }}</h2>
   <RouterLink class="button secondary" :to="{path:'/kesfet',query:{cityId:city||undefined}}">Tümünü gör <span aria-hidden="true">↗</span></RouterLink>
  </div>
  <RequestState :pending="pending" :error="error" :empty="data?.items.length===0"
   :message="cityName ? `${cityName} için yayımlanmış etkinlik yok.` : 'Yayımlanmış etkinlik yok.'" @retry="load">
   <div class="card-grid catalog-grid"><EventCard v-for="event in data?.items" :key="event.id" :event="event" /></div>
  </RequestState>
 </section>
</template>
