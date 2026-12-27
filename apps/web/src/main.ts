import { createApp,h } from 'vue'
import { RouterView } from 'vue-router'
import { createPinia } from 'pinia'
import { router } from './router'
import './styles/site.css'
createApp({render:()=>h(RouterView)}).use(createPinia()).use(router).mount('#app')
