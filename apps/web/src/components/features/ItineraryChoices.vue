<script setup lang="ts">
import { datetime,money } from '../../types/events'

defineProps<{plans:{items:{title:string;startsAt:string}[];knownTotalMinor:number;transportUnknown:boolean}[];
 selected:number;disabled:boolean}>()
defineEmits<{select:[number]}>()
</script>

<template>
 <section class="panel stack" aria-labelledby="plan-options">
  <h2 id="plan-options">Rota seçenekleri</h2>
  <div class="choices">
   <article v-for="(plan,index) in plans" :key="index" class="choice stack compact" :class="{selected:index===selected}">
    <h3>Rota {{ index+1 }}</h3>
    <p>{{ plan.items.length }} durak · {{ money(plan.knownTotalMinor) }}</p>
    <p v-if="plan.transportUnknown" class="muted">Ulaşım veya konum kontrol edilmeli</p>
    <ol>
     <li v-for="(stop,position) in plan.items.slice(0,3)" :key="position">
      <strong>{{ stop.title }}</strong><br>{{ datetime(stop.startsAt) }}
     </li>
    </ol>
    <p v-if="plan.items.length>3" class="muted">{{ plan.items.length-3 }} durak daha</p>
    <button class="button secondary" type="button" :aria-pressed="index===selected" :disabled="disabled||index===selected" @click="$emit('select',index)">
     {{ index===selected?'Seçili rota':`Rota ${index+1} seç` }}
    </button>
   </article>
  </div>
 </section>
</template>

<style scoped>
.choices{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,11rem),1fr));gap:.75rem}
.choice{border:1px solid var(--line);border-radius:var(--radius);padding:.75rem}
.choice.selected{border-color:var(--focus);background:var(--accent-soft)}
.choice.selected .button{opacity:1;background:var(--accent);color:var(--on-accent);border-color:transparent}
.choice ol{padding-inline-start:1.2rem;margin-block:.25rem}.choice li+li{margin-block-start:.5rem}
.choice .button{margin-top:auto;justify-self:start}
</style>
