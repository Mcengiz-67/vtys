<script setup lang="ts">
import { computed,ref,watch } from 'vue'
import { useRoute,useRouter } from 'vue-router'
import { api,withQuery } from '../api/client'
import { useRequest } from '../features/useRequest'
import MapPanel from '../components/features/MapPanel.vue'
import PageTitle from '../components/ui/PageTitle.vue'
import RequestState from '../components/ui/RequestState.vue'
import EventCard from '../components/features/EventCard.vue'
import PageNav from '../components/ui/PageNav.vue'
import type { EventItem,Page,RefItem } from '../types/events'
const route=useRoute(),router=useRouter()
const bounds=ref<Record<string,number>>({})
const page=ref(1)
const city=ref(typeof route.query.cityId==='string'?route.query.cityId:'')
const district=ref(typeof route.query.districtId==='string'?route.query.districtId:'')
const origin=ref<[number,number]>()
const note=ref('')
const {data:refs}=useRequest(async()=>{
 const [cities,districts]=await Promise.all([api<{items:RefItem[]}>('/cities'),api<{items:RefItem[]}>('/districts')])
 return {cities:cities.items,districts:districts.items}
})
const districts=computed(()=>refs.value?.districts.filter(item=>item.city_id===city.value)??[])
const selectedDistrict=computed(()=>refs.value?.districts.find(item=>item.id===district.value))
watch([selectedDistrict,city],([item,cityId])=>{if(!cityId&&item?.city_id)city.value=item.city_id})
function referencePoint(item:RefItem|undefined):[number,number]|undefined{
 if(item?.latitude!=null&&item.longitude!=null)return [item.latitude,item.longitude]
 if(item?.map_latitude!=null&&item.map_longitude!=null)return [item.map_latitude,item.map_longitude]
}
const districtCenter=computed(()=>referencePoint(selectedDistrict.value))
const center=computed<[number,number]|undefined>(()=>{
 return origin.value??districtCenter.value??referencePoint(refs.value?.cities.find(c=>c.id===city.value))
})
const area=computed(()=>origin.value||districtCenter.value?undefined:districts.value.flatMap(item=>{
 const point=referencePoint(item)
 return point?[point]:[]
}))
const zoom=computed(()=>origin.value||districtCenter.value?11:9)
const filters=computed(()=>({ ...route.query,cityId:city.value||undefined,districtId:district.value||undefined }))
const request=computed(()=>withQuery('/geo',{
 ...filters.value,...bounds.value,page:page.value,pageSize:100,latitude:origin.value?.[0],longitude:origin.value?.[1],
}))
const {data,pending,error,load}=useRequest(()=>api<Page<EventItem>&{truncated:boolean}>(request.value),false)
watch(request,()=>{if(Object.keys(bounds.value).length)void load()},{flush:'post'})
function updateBounds(value:Record<string,number>){
 if(Object.entries(value).every(([key,number])=>bounds.value[key]===number))return
 bounds.value=value;page.value=1
}
function changeCity(){origin.value=undefined;district.value='';page.value=1}
function locate(){
 if(!navigator.geolocation){note.value='Konum kullanılamıyor. Bir şehir seçebilirsiniz.';return}
 navigator.geolocation.getCurrentPosition(p=>{origin.value=[p.coords.latitude,p.coords.longitude];city.value='';district.value='';page.value=1;note.value='Harita konumunuza odaklandı.'},
   ()=>{note.value='Konum izni verilmedi. Bir şehir seçebilirsiniz.'},{timeout:5000})
}
const pins=computed(()=>data.value?.items.flatMap(event=>{
 const point=event.map_location
 return point?[{id:event.id,title:event.title,latitude:point.latitude,longitude:point.longitude,
  locationLabel:point.label,approximate:point.precision!=='venue'}]:[]
})??[])
</script>
<template><PageTitle title="Harita"><RouterLink class="button secondary" :to="{path:'/kesfet',query:{...filters,page:undefined}}">Liste görünümü</RouterLink></PageTitle>
 <div class="row panel"><label>Şehir<select v-model="city" @change="changeCity"><option value="">Türkiye</option><option v-for="c in refs?.cities" :key="c.id" :value="c.id">{{ c.name }}</option></select></label>
  <label v-if="city">İlçe<select v-model="district" @change="page=1"><option value="">Bütün ilçeler</option><option v-for="d in districts" :key="d.id" :value="d.id">{{ d.name }}</option></select></label>
  <button class="button secondary" @click="locate">Konumumu kullan</button><p v-if="note" role="status">{{ note }}</p>
 </div>
 <div class="map-layout"><div class="stack"><MapPanel :center="center" :area="area" :zoom="zoom" :markers="pins" interactive @bounds="updateBounds" @select="router.push('/etkinlik/'+$event)" />
  <p class="muted">Düz kenarlı pinler etkinlik mekânını, kesik kenarlı pinler yaklaşık ilçe veya şehir konumunu gösterir. İlanları açmak için pine dokunun.</p></div>
 <section class="stack map-events" aria-label="Haritadaki etkinlikler"><h2>Haritadaki etkinlikler</h2><p v-if="data" role="status">{{ data.total }} etkinlik</p>
  <RequestState :pending="pending" :error="error" :empty="data?.items.length===0" message="Bu harita alanında filtrelerinize uyan etkinlik yok." @retry="load">
   <div v-for="event in data?.items" :key="event.id" class="stack compact">
    <EventCard :event="event" />
    <p v-if="event.map_location?.precision!=='venue'" class="muted">Yaklaşık konum · {{ event.map_location?.label }}</p>
   </div>
   <PageNav v-if="data?.truncated" :page="data.page" :page-size="data.pageSize" :total="data.total" @change="page=$event" />
  </RequestState>
 </section></div>
</template>
<style scoped>
.map-layout{display:grid;gap:1.25rem;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)}
.map-events{max-height:clamp(420px,68vh,720px);overflow:auto;padding-inline-end:.4rem}
@media(max-width:780px){.map-layout{grid-template-columns:minmax(0,1fr)}.map-events{max-height:none}}
</style>
