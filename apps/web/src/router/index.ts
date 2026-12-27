import { createRouter,createWebHistory } from 'vue-router'
import { useSession } from '../stores/session'
import SiteLayout from '../layouts/SiteLayout.vue'
export const router=createRouter({history:createWebHistory(),scrollBehavior:()=>({top:0}),routes:[
 {path:'/',component:SiteLayout,children:[
  {path:'',component:()=>import('../pages/HomePage.vue')},
  {path:'kesfet',component:()=>import('../pages/ExplorePage.vue')},
  {path:'etkinlik/:id',component:()=>import('../pages/EventPage.vue')},
 ]},
 ]})
router.beforeEach(async()=>{await useSession().restore()})
