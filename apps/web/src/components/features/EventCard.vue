<script setup lang="ts">
import { onMounted,onBeforeUnmount,ref,watch } from 'vue'
import { metric } from '../../features/metrics'
import { datetime,eventFee,statusLabels } from '../../types/events'
import type { EventItem } from '../../types/events'
const props=defineProps<{event:EventItem}>()
const root=ref<HTMLElement>()
const photoUnavailable=ref(false)
watch(()=>props.event.image_url,()=>{photoUnavailable.value=false})
let observer:IntersectionObserver|undefined
onMounted(()=>{
 if(!root.value)return
 observer=new IntersectionObserver(entries=>{
  if(entries.some(e=>e.isIntersecting)){
   observer?.disconnect()
   void metric(props.event.id,'impression').catch(()=>undefined)
  }
 },{threshold:0.5})
 observer.observe(root.value)
})
onBeforeUnmount(()=>observer?.disconnect())
</script>
<template>
 <article ref="root" class="event-card">
  <RouterLink v-if="event.image_url&&!photoUnavailable" :to="'/etkinlik/'+event.id" class="event-card-media" tabindex="-1" aria-hidden="true">
   <img :src="event.image_url" class="event-card-photo" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" @error="photoUnavailable=true">
  </RouterLink>
  <div class="event-card-body">
   <div class="event-card-cap"><span>{{ event.source_category || event.category_name }}</span><span v-if="event.demo" class="tag">Demo</span></div>
   <time v-if="event.starts_at" class="event-card-time" :datetime="event.starts_at">{{ datetime(event.starts_at,event.time_precision!=='date') }}</time>
   <p v-else>{{ datetime(event.starts_at) }}</p>
   <h2><RouterLink :to="'/etkinlik/'+event.id">{{ event.title }}</RouterLink></h2>
   <p v-if="event.venue_name">{{ event.venue_name }}</p>
   <p>{{ [event.district_name,event.city_name].filter(Boolean).join(' · ') }}</p>
   <p v-if="event.distance_km!=null">Yaklaşık {{ Number(event.distance_km).toLocaleString('tr-TR',{maximumFractionDigits:1}) }} km</p>
   <div class="event-card-footer row spread"><strong>{{ eventFee(event) }}</strong><span v-if="(event.lifecycle_state??event.status)!=='published'" class="tag">{{ statusLabels[event.lifecycle_state??event.status] }}</span></div>
   <slot />
  </div>
 </article>
</template>
