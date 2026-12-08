<template>
  <platform-layout
    title="Страница не найдена"
    subtitle="Возможно, ссылка устарела или адрес введён с ошибкой."
  >
    <router-link to="/home" class="platform-button primary">На главную</router-link>
  </platform-layout>
</template>

<script setup>
import PlatformLayout from '@/components/platform/PlatformLayout.vue'
</script>
