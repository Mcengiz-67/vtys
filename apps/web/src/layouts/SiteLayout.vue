<script setup lang="ts">
import { useSession } from '../stores/session'
import SiteBrand from '../components/ui/SiteBrand.vue'
const s=useSession()
</script>
<template>
 <a class="skip-link" href="#main">İçeriğe geç</a>
 <header class="site-head">
  <div class="shell head-inner">
   <SiteBrand />
   <nav class="desktop-nav" aria-label="Ana menü">
    <RouterLink to="/kesfet">Etkinlikler</RouterLink><RouterLink to="/harita">Harita</RouterLink><RouterLink to="/oneriler">Sana özel</RouterLink>
    <details class="menu"><summary>Planla</summary><div><RouterLink to="/planlayici">Etkinlik planlayıcı</RouterLink><RouterLink to="/birlikte">Birlikte etkinlik</RouterLink><RouterLink to="/gezi">Rota oluştur</RouterLink></div></details>
   </nav>
   <nav class="account-nav" aria-label="Hesap">
    <template v-if="s.user"><RouterLink to="/favoriler" class="desktop-nav">Favoriler</RouterLink><RouterLink to="/bildirimler">Bildirimler</RouterLink>
    <details class="menu"><summary>Profil</summary><div>
     <RouterLink to="/profil">Profil</RouterLink><RouterLink to="/takvim">Takvimim</RouterLink><RouterLink to="/hedefler">Hedefler</RouterLink>
     <RouterLink to="/takipler">Takipler</RouterLink><RouterLink to="/gecmis">Geçmiş</RouterLink><RouterLink to="/ayarlar">Ayarlar</RouterLink>
     <RouterLink v-if="s.user.role==='institution'" to="/kurum-paneli">Kurum paneli</RouterLink>
     <RouterLink v-if="s.user.role==='admin'" to="/admin">Admin paneli</RouterLink>
    </div></details></template>
    <RouterLink v-else class="button secondary" to="/giris">Giriş yap</RouterLink>
   </nav>
  </div>
 </header>
 <main id="main" class="shell main-content" tabindex="-1"><RouterView /></main>
 <footer class="site-foot">
  <div class="shell row spread">
   <SiteBrand />
   <nav class="row" aria-label="Alt menü"><RouterLink to="/kesfet">Etkinlikler</RouterLink><RouterLink to="/harita">Harita</RouterLink><RouterLink to="/gezi">Rota oluştur</RouterLink></nav>
  </div>
 </footer>
 <nav class="bottom-nav" aria-label="Mobil menü">
  <RouterLink to="/">Ana sayfa</RouterLink><RouterLink to="/kesfet">Keşfet</RouterLink>
  <RouterLink to="/planlayici">Planla</RouterLink><RouterLink to="/takvim">Takvim</RouterLink><RouterLink to="/profil">Profil</RouterLink>
 </nav>
</template>
