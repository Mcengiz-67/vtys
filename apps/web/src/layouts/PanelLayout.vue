<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import SiteBrand from '../components/ui/SiteBrand.vue'
const route=useRoute()
const admin=computed(()=>route.path.startsWith('/admin'))
const base=computed(()=>admin.value?'/admin':'/kurum-paneli')
</script>
<template><a class="skip-link" href="#main">İçeriğe geç</a>
 <div class="panel-shell">
  <aside class="panel-sidebar"><SiteBrand /><p>{{ admin?'Admin paneli':'Kurum paneli' }}</p>
   <nav aria-label="Yönetim menüsü"><RouterLink :to="base">Özet</RouterLink>
    <template v-if="admin"><RouterLink :to="base+'/kullanicilar'">Kullanıcılar</RouterLink><RouterLink :to="base+'/kurumlar'">Kurumlar</RouterLink><RouterLink :to="base+'/kategoriler'">Kategoriler</RouterLink><RouterLink :to="base+'/ilanlar'">İlanlar</RouterLink><RouterLink :to="base+'/raporlar'">İlan bildirimleri</RouterLink></template>
    <template v-else><RouterLink :to="base+'/etkinlikler'">Etkinlikler</RouterLink><RouterLink :to="base+'/yeni'">Yeni ilan</RouterLink></template>
    <RouterLink :to="base+'/istatistik'">İstatistik</RouterLink><RouterLink to="/profil">Profil</RouterLink>
   </nav>
  </aside>
  <main id="main" class="panel-main" tabindex="-1"><RouterView /></main>
 </div>
</template>
