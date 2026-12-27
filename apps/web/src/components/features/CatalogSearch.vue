<script setup lang="ts">
import type { RefItem } from '../../types/events'

const city = defineModel<string>('city', { required: true })
const query = defineModel<string>('query', { required: true })
defineProps<{ cities?: RefItem[]; action: string }>()
defineEmits<{ cityChange: [] }>()
</script>

<template>
 <div class="search-box">
  <label>Şehir
   <select v-model="city" @change="$emit('cityChange')">
    <option value="">Tüm şehirler</option>
    <option v-for="item in cities" :key="item.id" :value="item.id">{{ item.name }}</option>
   </select>
  </label>
  <label>Etkinlik veya kurum
   <input v-model="query" type="search" placeholder="Etkinlik veya kurum adı ara">
  </label>
  <button class="button" type="submit">{{ action }}</button>
 </div>
</template>
