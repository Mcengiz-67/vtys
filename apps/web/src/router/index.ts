import { createRouter,createWebHistory } from 'vue-router'
import { useSession } from '../stores/session'
import SiteLayout from '../layouts/SiteLayout.vue'
import PanelLayout from '../layouts/PanelLayout.vue'

const personal={auth:true}
const panel={auth:true,role:'institution'}
const admin={auth:true,role:'admin'}
const collections=()=>import('../pages/CollectionPage.vue')
const planner=()=>import('../pages/PlanPage.vue')
const institutionPanel=()=>import('../pages/InstitutionPanel.vue')
const adminPanel=()=>import('../pages/AdminPage.vue')
const statistics=()=>import('../pages/StatisticsPage.vue')
const authPage=()=>import('../pages/AuthPage.vue')
export const router=createRouter({history:createWebHistory(),scrollBehavior:()=>({top:0}),routes:[
 {path:'/',component:SiteLayout,children:[
  {path:'',component:()=>import('../pages/HomePage.vue')},
  {path:'giris',component:authPage},{path:'kayit',component:authPage},
  {path:'kesfet',component:()=>import('../pages/ExplorePage.vue')},
  {path:'harita',component:()=>import('../pages/MapPage.vue')},
  {path:'etkinlik/:id',component:()=>import('../pages/EventPage.vue')},
  {path:'etkinlik/:id/kontrol-listesi',component:()=>import('../pages/ChecklistPage.vue'),meta:personal},
  {path:'profil',component:()=>import('../pages/ProfilePage.vue'),meta:personal},
  {path:'ayarlar',component:()=>import('../pages/ProfilePage.vue'),meta:personal},
  {path:'anket',component:()=>import('../pages/ProfilePage.vue'),meta:personal},
  {path:'oneriler',component:()=>import('../pages/RecommendationsPage.vue'),meta:personal},
  {path:'kurum/:id',component:()=>import('../pages/InstitutionPage.vue')},
  ...['favoriler','takvim','takipler','gecmis','bildirimler'].map(path=>({path,component:collections,meta:personal})),
  {path:'birlikte',component:()=>import('../pages/GroupsPage.vue'),meta:personal},
  ...['gezi','planlayici','planlar/:id'].map(path=>({path,component:planner,meta:personal})),
  {path:'hedefler',component:()=>import('../pages/GoalsPage.vue'),meta:personal},
  {path:'yetki',component:()=>import('../pages/NotFoundPage.vue'),props:{title:'Bu sayfa için yetki gerekli'}},
  {path:':pathMatch(.*)*',component:()=>import('../pages/NotFoundPage.vue')},
 ]},
 {path:'/kurum-paneli',component:PanelLayout,meta:panel,children:[
  ...['','etkinlikler','yeni'].map(path=>({path,component:institutionPanel})),
  {path:'istatistik',component:statistics},
 ]},
 {path:'/admin',component:PanelLayout,meta:admin,children:[
  ...['','kullanicilar','kurumlar','kategoriler','ilanlar','raporlar'].map(path=>({path,component:adminPanel})),
  {path:'istatistik',component:statistics},
 ]},
]})
router.beforeEach(async to=>{
 const session=useSession()
 await session.restore()
 if(to.meta.auth&&!session.user)return {path:'/giris',query:{next:to.fullPath}}
 if(to.meta.role&&session.user?.role!==to.meta.role)return {path:'/yetki'}
 if(to.meta.role==='institution'&&!session.user?.memberships?.length)return {path:'/yetki'}
})
