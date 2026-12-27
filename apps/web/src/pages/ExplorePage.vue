<script setup lang="ts">
import { computed,reactive,ref,watch } from 'vue'
import { useRoute,useRouter } from 'vue-router'
import { api,withQuery } from '../api/client'
import { useRequest } from '../features/useRequest'
import { useSession } from '../stores/session'
import EventCard from '../components/features/EventCard.vue'
import CatalogSearch from '../components/features/CatalogSearch.vue'
import PageTitle from '../components/ui/PageTitle.vue'
import RequestState from '../components/ui/RequestState.vue'
import PageNav from '../components/ui/PageNav.vue'
import type { EventItem,Page,RefItem } from '../types/events'
const route=useRoute(),router=useRouter(),session=useSession()
const fields=['q','cityId','districtId','categoryId','from','to','localStart','localEnd','maxFeeMinor','maxDistanceKm','eligibility','environment','accessible','sort'] as const
const form=reactive(Object.fromEntries(fields.map(key=>[key,''])) as Record<typeof fields[number],string>)
const {data:refs}=useRequest(async()=>{
 const result=await Promise.all(['cities','districts','categories'].map(name=>api<{items:RefItem[]}>('/'+name)))
 return {cities:result[0]!.items,districts:result[1]!.items,categories:result[2]!.items}
})
const districtGroups=computed(()=>{
 const grouped=new Map<string,RefItem[]>()
 for(const district of refs.value?.districts??[]){
  if(!district.city_id)continue
  const items=grouped.get(district.city_id)??[]
  items.push(district)
  grouped.set(district.city_id,items)
 }
 return (refs.value?.cities??[]).map(city=>({city,districts:(grouped.get(city.id)??[])
  .sort((a,b)=>a.name.localeCompare(b.name,'tr'))}))
  .sort((a,b)=>a.city.name.localeCompare(b.city.name,'tr'))
})
const visibleDistrictGroups=computed(()=>form.cityId
 ? districtGroups.value.filter(group=>group.city.id===form.cityId):districtGroups.value)
const selectedDistrict=computed(()=>refs.value?.districts.find(d=>d.id===route.query.districtId))
const cityName=computed(()=>refs.value?.cities.find(city=>city.id===route.query.cityId)?.name)
const districtCityName=computed(()=>refs.value?.cities.find(city=>city.id===selectedDistrict.value?.city_id)?.name)
const catalogTitle=computed(()=>cityName.value?`${cityName.value} etkinlikleri`:'Etkinlikleri keşfet')
const selectedCategory=computed(()=>typeof route.query.categoryId==='string'?route.query.categoryId:'')
const categoryStrip=ref<HTMLElement>()
watch([selectedCategory,()=>refs.value?.categories],()=>{
 const strip=categoryStrip.value
 const selected=strip?.querySelector<HTMLElement>('.selected')
 if(strip&&selected&&strip.scrollWidth>strip.clientWidth){
  strip.scrollLeft+=selected.getBoundingClientRect().left-strip.getBoundingClientRect().left-4
 }
},{flush:'post'})
const mapQuery=computed(()=>({...route.query,cityId:route.query.cityId??selectedDistrict.value?.city_id}))
const emptyMessage=computed(()=>{
 if(selectedDistrict.value){
  const district=selectedDistrict.value.name
  return !cityName.value&&districtCityName.value
   ? `${districtCityName.value} / ${district} için bu filtrelere uyan yayımlanmış etkinlik yok.`
   : `${district} ilçesinde bu filtrelere uyan yayımlanmış etkinlik yok.`
 }
 return cityName.value?`${cityName.value} için bu filtrelere uyan yayımlanmış etkinlik yok.`:'Bu filtrelere uyan etkinlik yok.'
})
const opts=computed(()=>Object.fromEntries(Object.entries(route.query).filter(([key])=>key==='page'||fields.includes(key as typeof fields[number]))))
const {data,pending,error,load}=useRequest(()=>api<Page<EventItem>>(withQuery('/events',opts.value)),false)
watch(()=>route.query,()=>{
 for(const key of fields)form[key]=typeof route.query[key]==='string'?route.query[key] as string:''
 load()
},{immediate:true})
function apply(page=1){
 router.push({path:'/kesfet',query:{...Object.fromEntries(fields.filter(f=>form[f]!=='').map(f=>[f,form[f]])),page:String(page)}})
}
function changeCity(){
 form.districtId=''
 apply()
}
function categoryLink(categoryId?: string){
 return {path:'/kesfet',query:{...route.query,categoryId,page:undefined}}
}
</script>
<template>
 <PageTitle :title="catalogTitle">
  <RouterLink class="button secondary" :to="{path:'/harita',query:mapQuery}">Haritada gör <span aria-hidden="true">↗</span></RouterLink>
 </PageTitle>
 <form class="panel catalog-filters" aria-label="Etkinlik arama ve filtreleme" @submit.prevent="apply()">
  <div class="catalog-controls">
   <CatalogSearch v-model:city="form.cityId" v-model:query="form.q" :cities="refs?.cities" action="Etkinlik ara" @city-change="changeCity" />
   <div class="catalog-filter-row">
   <label>İlçe
    <select id="explore-district" v-model="form.districtId" @change="apply()">
     <option value="">Tüm ilçeler</option>
     <optgroup v-for="group in visibleDistrictGroups" :key="group.city.id" :label="group.city.name">
      <option v-for="d in group.districts" :key="d.id" :value="d.id">{{ d.name }}</option>
     </optgroup>
    </select>
   </label>
   <label>Sıralama
    <select v-model="form.sort" @change="apply()"><option value="">Yaklaşan</option><option value="fee">Düşük ücret</option><option value="new">Son güncellenen</option><option value="distance">Yakındaki</option></select>
   </label>
   </div>
  </div>
  <nav v-if="refs?.categories.length" ref="categoryStrip" class="category-strip" aria-label="Etkinlik kategorileri">
   <RouterLink class="pill" :class="{selected:!selectedCategory}" :aria-current-value="!selectedCategory?'true':'false'" :to="categoryLink()">Tümü</RouterLink>
   <RouterLink v-for="category in refs.categories" :key="category.id" class="pill" :class="{selected:selectedCategory===category.id}"
    :aria-current-value="selectedCategory===category.id?'true':'false'" :to="categoryLink(category.id)">{{ category.name }}</RouterLink>
  </nav>
  <details class="catalog-more">
   <summary>Diğer filtreler</summary>
   <div class="catalog-more-grid">
    <label>Başlangıç günü<input v-model="form.from" type="date"></label><label>Bitiş günü<input v-model="form.to" type="date"></label>
    <label>En erken saat<input v-model="form.localStart" type="time"></label><label>En geç saat<input v-model="form.localEnd" type="time"></label>
    <label>Azami ücret (kuruş)<input v-model="form.maxFeeMinor" type="number" min="0"></label><label>Azami mesafe (km)<input v-model="form.maxDistanceKm" type="number" min="0"></label>
    <label>Alan<select v-model="form.environment"><option value="">Tümü</option><option value="indoor">Kapalı</option><option value="outdoor">Açık</option></select></label>
    <label>Erişilebilirlik<select v-model="form.accessible"><option value="">Tümü</option><option value="true">Bilgi verilmiş</option><option value="false">Bilgi eksik</option></select></label>
    <label v-if="session.user">Uygunluk<select v-model="form.eligibility"><option value="">Tümü</option><option value="ELIGIBLE">Uygun</option><option value="INELIGIBLE">Uygun değil</option><option value="NEEDS_REVIEW">Kontrol gerekli</option></select></label>
   </div>
   <div class="row">
    <button class="button">Filtreleri uygula</button>
    <RouterLink class="catalog-reset" to="/kesfet">Filtreleri temizle</RouterLink>
   </div>
  </details>
 </form>
 <section class="catalog-results" aria-label="Etkinlik sonuçları">
  <p v-if="data && !pending" aria-live="polite" class="catalog-count">{{ data.total.toLocaleString('tr-TR') }} etkinlik</p>
  <RequestState :pending="pending" :error="error" :empty="data?.items.length===0"
   :message="emptyMessage" @retry="load">
   <div class="card-grid catalog-grid"><EventCard v-for="event in data?.items" :key="event.id" :event="event" /></div>
   <PageNav v-if="data" v-bind="data" @change="apply" />
  </RequestState>
 </section>
</template>
