<script setup lang="ts">
import { computed,ref,watch } from 'vue'
import { useRoute,useRouter } from 'vue-router'
import { useSession } from '../stores/session'
const route=useRoute(),router=useRouter(),session=useSession()
const register=computed(()=>route.path==='/kayit')
const modes=['login','register'] as const
const activeMode=computed(()=>register.value?'register':'login')
const email=ref(''),password=ref(''),displayName=ref(''),error=ref(''),pending=ref(false)
const passwordVisible=ref(false)
const fields=ref<HTMLElement>()

watch(register,()=>{
 password.value=''
 passwordVisible.value=false
 error.value=''
 fields.value?.querySelector<HTMLElement>(`#auth-title-${activeMode.value}`)?.focus({preventScroll:true})
},{flush:'post'})

async function submit(){
 if(pending.value)return
 const creating=register.value
 const next=route.query.next
 const returnTo=typeof next==='string'&&/^\/(?![\/\\])/.test(next)?next:'/'
 error.value='';pending.value=true
 try {
  await session.signIn(creating?'register':'login',{
   email:email.value,password:password.value,...(creating?{displayName:displayName.value}:{}),
  })
  await router.replace(creating?{path:'/anket',query:{next:returnTo}}:returnTo)
 } catch(e){error.value=(e as Error).message}
 finally{pending.value=false}
}
</script>

<template>
 <section class="auth-layout" :class="{'is-register':register}" :aria-labelledby="'auth-title-'+activeMode">
  <div class="auth-art" aria-hidden="true"></div>
  <div ref="fields" class="auth-fields">
   <div v-for="mode in modes" :key="mode" class="auth-content" :class="{'is-active':mode===activeMode}"
    :inert="mode!==activeMode" :aria-hidden="mode!==activeMode||undefined">
    <h1 :id="'auth-title-'+mode" tabindex="-1">{{ mode==='register'?'Hesap oluştur':'Giriş yap' }}</h1>
    <form class="stack auth-form" :aria-busy="pending" @submit.prevent="submit">
     <div v-if="mode==='register'" class="auth-field">
      <label :for="mode===activeMode?'auth-name':undefined">Adınız</label>
      <input id="auth-name" v-model="displayName" name="name" autocomplete="name" maxlength="180" required>
     </div>
     <div class="auth-field">
      <label :for="mode===activeMode?'auth-email-'+mode:undefined">E-posta</label>
      <input :id="'auth-email-'+mode" v-model="email" name="email" type="email" autocomplete="email" placeholder="ornek@eposta.com" required>
     </div>
     <div class="auth-password-field">
      <label :for="mode===activeMode?'auth-password-'+mode:undefined">Parola</label>
      <div class="auth-password">
       <input :id="'auth-password-'+mode" v-model="password" name="password" :type="mode===activeMode&&passwordVisible?'text':'password'"
        :autocomplete="mode==='register'?'new-password':'current-password'" minlength="12" required>
       <button type="button" class="auth-password-toggle" :aria-controls="'auth-password-'+mode"
        :aria-label="passwordVisible?'Parolayı gizle':'Parolayı göster'" @click="passwordVisible=!passwordVisible">
        {{ passwordVisible?'Gizle':'Göster' }}
       </button>
      </div>
     </div>
     <p v-if="mode==='register'" class="muted auth-hint">En az 12 karakter kullanın.</p>
     <p v-if="mode===activeMode&&error" role="alert" class="notice error">{{ error }}</p>
     <button class="button auth-submit" type="submit" :disabled="pending">{{ pending?'Bekleyin…':mode==='register'?'Kayıt ol':'Giriş yap' }}</button>
    </form>
   </div>
  </div>
  <aside v-for="mode in modes" :key="mode" class="auth-switch" :class="['auth-switch--'+mode,{'is-active':mode===activeMode}]"
   :aria-labelledby="'auth-switch-title-'+mode" :inert="mode!==activeMode" :aria-hidden="mode!==activeMode||undefined">
   <div class="auth-switch-copy">
    <h2 :id="'auth-switch-title-'+mode">{{ mode==='register'?'Zaten hesabın var mı?':'Hesabın yok mu?' }}</h2>
    <p v-if="mode==='login'">Etkinlikleri kaydet, takvimini ve rotalarını tek yerden yönet.</p>
    <RouterLink class="button auth-switch-link" :to="{path:mode==='register'?'/giris':'/kayit',query:route.query}">
     {{ mode==='register'?'Giriş yap':'Hesap oluştur' }} <span aria-hidden="true">→</span>
    </RouterLink>
   </div>
  </aside>
 </section>
</template>

<style scoped>
.auth-layout {
  --auth-green: #246547;
  --auth-green-dark: #174c35;
  --auth-light: #f4fff5;
  --auth-side: 42%;
  --auth-fill:
    radial-gradient(ellipse at -5% 115%, transparent 42%, #ffffff27 42.3%, transparent 42.6%,
      transparent 50%, #ffffff23 50.3%, transparent 50.7%, transparent 59%, #ffffff20 59.3%, transparent 59.7%),
    linear-gradient(150deg, var(--auth-green-dark), var(--auth-green));
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template: 'main' 1fr / minmax(0, 1fr);
  width: min(100%, 64rem);
  min-height: 29rem;
  margin: clamp(.25rem, 2vw, 1.75rem) auto 0;
  overflow: hidden;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: calc(var(--radius) + 6px);
  box-shadow: var(--shadow-raised);
}
.auth-art { grid-area: main; position: relative; z-index: 1; pointer-events: none; }
.auth-art::before {
  content: '';
  position: absolute;
  top: -10%;
  right: 48%;
  width: 2000px;
  aspect-ratio: 1;
  border-radius: 50%;
  background: var(--auth-fill);
  transform: translateY(-50%);
  transition: transform 1.8s ease-in-out, right 1.8s ease-in-out;
}
.is-register .auth-art::before { right: 52%; transform: translate(100%, -50%); }
.auth-fields {
  grid-area: main;
  position: relative;
  left: var(--auth-side);
  width: calc(100% - var(--auth-side));
  display: grid;
  place-items: center;
  padding: clamp(1.5rem, 5vw, 4rem);
  transition: left 1s .7s ease-in-out;
}
.is-register .auth-fields { left: 0; }
.auth-content {
  grid-area: 1 / 1;
  width: min(100%, 24rem);
  opacity: 0;
  transition: opacity .2s .7s;
}
.auth-content.is-active { opacity: 1; }
.auth-content h1 { font-size: clamp(2rem, 4.5vw, 3rem); margin-bottom: 1.5rem; }
.auth-form { gap: .95rem; }
.auth-form input { min-height: 49px; }
.auth-field, .auth-password-field { display: grid; gap: .28rem; }
.auth-password { position: relative; }
.auth-password input { padding-inline-end: 5rem; }
.auth-password-toggle {
  position: absolute;
  inset: 4px 4px 4px auto;
  min-width: 4.3rem;
  color: var(--accent-text);
  font-weight: 680;
  font-size: .88rem;
  border-radius: 7px;
}
.auth-password-toggle:hover { background: var(--accent-soft); }
.auth-hint { font-size: .86rem; margin-top: -.45rem; }
.auth-submit {
  width: 100%;
  min-height: 48px;
  margin-top: .25rem;
  background: var(--auth-green);
  color: var(--auth-light);
}
.auth-submit:not(:disabled):hover { background: var(--auth-green-dark); }
.auth-switch {
  grid-area: main;
  position: relative;
  z-index: 2;
  width: var(--auth-side);
  justify-self: start;
  align-content: center;
  padding: clamp(1.75rem, 4.5vw, 3.5rem);
  color: var(--auth-light);
}
.auth-switch--register { justify-self: end; }
.auth-switch-copy { display: grid; gap: 1rem; transition: transform .9s .6s ease-in-out; }
.auth-switch--login:not(.is-active) .auth-switch-copy { transform: translateX(-800px); }
.auth-switch--register:not(.is-active) .auth-switch-copy { transform: translateX(800px); }
.auth-switch h2 { font-size: clamp(1.75rem, 3.1vw, 2.55rem); max-width: 12ch; }
.auth-switch p { max-width: 29ch; }
.auth-switch-link {
  color: var(--auth-light);
  background: transparent;
  border-color: #ffffffa6;
  border-radius: 99px;
  padding-inline: 1.2rem;
  margin-top: .2rem;
}
.auth-switch-link:hover { border-color: var(--auth-light); background: #ffffff17; }
.auth-switch-link:focus-visible { outline-color: var(--auth-light); }

@media (max-width: 720px) {
  .auth-layout {
    grid-template: 'form' auto 'switch' auto / minmax(0, 1fr);
    min-height: 0;
  }
  .auth-fields, .is-register .auth-fields { grid-area: form; left: 0; width: 100%; }
  .auth-art { grid-area: switch; overflow: hidden; background: var(--auth-green-dark); }
  .auth-art::before, .is-register .auth-art::before { top: auto; right: auto; left: 30%; width: 1500px; }
  .auth-art::before {
    bottom: 68%;
    transform: translateX(-50%);
    transition: transform 2s ease-in-out, bottom 2s ease-in-out;
  }
  .is-register .auth-art::before { bottom: 32%; transform: translate(-50%, 100%); }
  .auth-switch { grid-area: switch; width: 100%; overflow: hidden; }
  .auth-switch h2 { max-width: none; }
  .auth-switch-copy { transition-delay: .8s; }
  .auth-switch--login:not(.is-active) .auth-switch-copy { transform: translateY(-300px); }
  .auth-switch--register:not(.is-active) .auth-switch-copy { transform: translateY(300px); }
}
@media (prefers-reduced-motion: reduce) {
  .auth-art::before, .auth-fields, .auth-content, .auth-switch-copy { transition: none; }
}
</style>
