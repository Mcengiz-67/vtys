<script setup lang="ts">
defineProps<{page:number;pageSize:number;total:number}>()
defineEmits<{change:[number]}>()
</script>
<template><nav v-if="total>pageSize" class="row page-nav" aria-label="Sayfalama"><button class="button secondary" :disabled="page<=1" @click="$emit('change',page-1)">Önceki</button><span aria-live="polite">{{ page }} / {{ Math.ceil(total/pageSize) }}</span><button class="button secondary" :disabled="page*pageSize>=total" @click="$emit('change',page+1)">Sonraki</button></nav></template>
