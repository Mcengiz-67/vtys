<script setup lang="ts">
import { datetime,money,statusLabels } from '../../types/events'
defineProps<{items:any[];empty?:string}>()
</script>
<template><div v-if="items.length" class="card-grid narrow">
 <article v-for="item in items" :key="item.eventId" class="panel stack compact">
  <div class="row"><span class="tag">{{ statusLabels[item.eligibility?.status] }}</span><span v-if="item.demo" class="tag">Demo</span></div>
  <h3><RouterLink :to="'/etkinlik/'+item.eventId">{{ item.title }}</RouterLink></h3>
  <p>{{ datetime(item.startsAt) }} · {{ money(item.feeMinor) }}</p>
  <p v-if="item.score!==undefined">Eşleşme puanı: {{ item.score }} / 100</p>
  <ul v-if="item.reasons?.length"><li v-for="r in item.reasons" :key="r">{{ r }}</li></ul>
  <p v-if="item.weatherState==='available'">Hava tahmini değerlendirmeye katıldı.</p>
  <p v-else-if="item.unknown?.includes('weather')" class="muted">Hava tahmini doğrulanamadı.</p>
 </article></div><p v-else class="state">{{ empty??'Uygun öneri bulunamadı.' }}</p></template>
