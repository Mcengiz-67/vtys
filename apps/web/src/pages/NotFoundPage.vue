<script setup lang="ts">
defineProps<{title?:string}>()
</script>
<template><section class="panel stack"><h1>{{ title??'Sayfa bulunamadı' }}</h1><RouterLink to="/">Ana sayfaya dön</RouterLink></section></template>
