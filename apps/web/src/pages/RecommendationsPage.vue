<script setup lang="ts">
import { ref } from 'vue'
import { api,withQuery } from '../api/client'
import { useRequest } from '../features/useRequest'
import PageTitle from '../components/ui/PageTitle.vue'
import RequestState from '../components/ui/RequestState.vue'
import Recommendations from '../components/features/Recommendations.vue'
import type { RefItem } from '../types/events'
const category=ref(''),city=ref('')
const {data:refs}=useRequest(async()=>Promise.all([api<{items:RefItem[]}>('/cities'),api<{items:RefItem[]}>('/categories')]))
const {data,pending,error,load}=useRequest(()=>api(withQuery('/recommendations',{categoryId:category.value,cityId:city.value})))
</script>
<template>
 <PageTitle title="Sana özel" description="İlgi alanların, hedeflerin ve uygunluk koşullarına göre." />
 <form class="panel row" @submit.prevent="load"><label>Şehir<select v-model="city"><option value="">Profilimdeki şehir</option><option v-for="c in refs?.[0].items" :key="c.id" :value="c.id">{{ c.name }}</option></select></label>
  <label>Kategori<select v-model="category"><option value="">Tümü</option><option v-for="c in refs?.[1].items" :key="c.id" :value="c.id">{{ c.name }}</option></select></label><button class="button">Getir</button>
  <RouterLink to="/ayarlar">Tercihleri düzenle</RouterLink>
 </form>
 <RequestState :pending="pending" :error="error" @retry="load">
  <section v-if="data" class="section-block stack"><h2>Öne çıkanlar</h2><Recommendations :items="data.items??[]" />
   <template v-if="data.review?.length"><h2>Kontrol gerekenler</h2><Recommendations :items="data.review" /></template>
  </section>
 </RequestState>
</template>
