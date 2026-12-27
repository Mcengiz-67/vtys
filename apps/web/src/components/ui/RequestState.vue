<script setup lang="ts">
defineProps<{pending?:boolean;error?:string;empty?:boolean;message?:string}>()
defineEmits<{retry:[]}>()
</script>
<template>
 <div v-if="pending" class="state" role="status"><span class="loading-dot" /> Yükleniyor…</div>
 <div v-else-if="error" class="state state-error" role="alert"><p>{{ error }}</p><button class="button secondary" @click="$emit('retry')">Tekrar dene</button></div>
 <div v-else-if="empty" class="state" role="status">{{ message ?? 'Görüntülenecek kayıt bulunamadı.' }}</div>
 <slot v-else />
</template>
