<script setup lang="ts">
import { computed,ref,watch } from 'vue'
import { useRoute } from 'vue-router'
import { api,withQuery } from '../api/client'
import { useRequest } from '../features/useRequest'
import { useSession } from '../stores/session'
import PageTitle from '../components/ui/PageTitle.vue'
import RequestState from '../components/ui/RequestState.vue'
const route=useRoute(),session=useSession()
const admin=computed(()=>route.path.startsWith('/admin'))
const from=ref(''),to=ref(''),institution=ref(session.user?.memberships?.[0]?.institution_id??'')
const {data,pending,error,load}=useRequest(()=>admin.value?api(withQuery('/admin/statistics',{from:from.value,to:to.value})):
 institution.value?api(withQuery('/institutions/'+institution.value+'/statistics',{from:from.value,to:to.value})):Promise.resolve(undefined),false)
watch([institution,admin],load,{immediate:true})
const summary=computed(()=>admin.value?data.value?.summary:data.value)
const labels:Record<string,string>={users:'Kullanıcı',institutions:'Kurum',active_events:'Aktif etkinlik',activeEvents:'Aktif etkinlik',eventCount:'Toplam ilan',impressions:'Gösterim',views:'Görüntüleme',clicks:'Başvuru bağlantısı tıklaması',ctr:'Gösterim-tıklama oranı'}
const shown=computed(()=>Object.entries(labels).flatMap(([key,label])=>summary.value&&key in summary.value?[[key,label,summary.value[key]]]:[]))
const sort=ref<'views'|'favorites'|'clicks'>('views')
const lines=computed(()=>[...data.value?.popular??[]].sort((a,b)=>Number(b[sort.value])-Number(a[sort.value])).slice(0,15))
const peak=computed(()=>Math.max(1,...(data.value?.categories??[]).map((c:any)=>Number(c.views))))
function adapted(key:string,val:any){
 if(key==='ctr')return val==null?'—':new Intl.NumberFormat('tr-TR',{style:'percent',maximumFractionDigits:1}).format(Number(val))
 return val==null?'—':new Intl.NumberFormat('tr-TR').format(Number(val))
}
</script>
<template>
 <PageTitle title="İstatistik ve raporlama" />
 <form class="panel row" @submit.prevent="load"><label v-if="!admin">Kurum<select v-model="institution"><option v-for="m in session.user?.memberships" :key="m.institution_id" :value="m.institution_id">{{ m.name }}</option></select></label>
  <label>Başlangıç günü<input v-model="from" type="date"></label><label>Bitiş günü<input v-model="to" type="date"></label><button class="button">Dönemi uygula</button><button type="button" class="button secondary" @click="from='';to='';load()">Tüm zamanlar</button>
 </form>
 <RequestState :pending="pending" :error="error" :empty="!data" @retry="load"><template v-if="data">
  <section class="section-block card-grid" aria-label="Özet metrikler"><div v-for="[key,label,val] in shown" :key="key" class="panel stack compact"><span>{{ label }}</span><strong class="stat-value">{{ adapted(key,val) }}</strong></div></section>
  <p class="muted">Başvuru bağlantısı tıklamaları resmi başvuru sonucunu göstermez.</p>
  <div v-if="admin" class="stack section-block">
   <section class="panel stack"><h2>Kategori ilgisi</h2><div v-for="c in data.categories" :key="c.id" class="stat-line"><span>{{ c.name }}</span><div class="bar-track" aria-hidden="true"><span :style="{width:(Number(c.views)/peak*100)+'%'}"></span></div><strong>{{ c.views }}</strong></div></section>
   <section class="panel stack"><div class="row spread"><h2>Etkinlik istatistikleri</h2><label>Sıralama<select v-model="sort"><option value="views">Görüntüleme</option><option value="favorites">Favori</option><option value="clicks">Tıklama</option></select></label></div>
    <div class="table-wrap" tabindex="0" role="region" aria-label="Etkinlik istatistik tablosu"><table><thead><tr><th>Etkinlik</th><th>Gösterim</th><th>Görüntüleme</th><th>Favori (anlık)</th><th>Tıklama</th><th>Oran</th></tr></thead>
    <tbody><tr v-for="item in lines" :key="item.id"><th>{{ item.title }}</th><td>{{ item.impressions }}</td><td>{{ item.views }}</td><td>{{ item.favorites }}</td><td>{{ item.clicks }}</td><td>{{ adapted('ctr',item.ctr) }}</td></tr></tbody></table></div>
   </section>
   <section class="panel stack"><h2>Kurum kırılımı</h2><div class="table-wrap" tabindex="0" role="region" aria-label="Kurum istatistik tablosu"><table><thead><tr><th>Kurum</th><th>Gösterim</th><th>Görüntüleme</th><th>Tıklama</th><th>Oran</th></tr></thead><tbody><tr v-for="i in data.institutions" :key="i.id"><th>{{ i.name }}</th><td>{{ i.impressions }}</td><td>{{ i.views }}</td><td>{{ i.clicks }}</td><td>{{ adapted('ctr',i.ctr) }}</td></tr></tbody></table></div></section>
  </div>
 </template></RequestState>
</template>
