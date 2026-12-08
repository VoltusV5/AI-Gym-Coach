<template>
  <feature-page title="Инструменты тренировки">
    <div class="feature-grid">
      <router-link
        v-for="action in actions"
        :key="action.title"
        :to="action.to"
        class="feature-card tool-link"
      >
        <ion-icon :icon="action.icon" aria-hidden="true" />
        <span>{{ action.title }}</span>
      </router-link>
    </div>
  </feature-page>
</template>

<script setup>
import { IonIcon } from '@ionic/vue'
import { calendarOutline, sparklesOutline, bodyOutline } from 'ionicons/icons'
import FeaturePage from '@/components/layout/FeaturePage.vue'

const actions = [
  {
    title: 'Смена плана',
    to: { path: '/body-metrics', query: { regenerate: '1' } },
    icon: calendarOutline,
  },
  { title: 'Чат с AI-тренером', to: '/ai-chat', icon: sparklesOutline },
  { title: 'Поменять параметры тела', to: '/body-metrics', icon: bodyOutline },
]
</script>

<style scoped>
.tool-link {
  min-height: 5rem;
  display: flex;
  align-items: center;
  gap: 1rem;
  color: var(--sportik-text);
  font-weight: 690;
  text-decoration: none;
}
.tool-link ion-icon {
  font-size: 1.55rem;
  color: var(--sportik-brand);
  flex-shrink: 0;
}
.tool-link:hover {
  border-color: var(--sportik-brand);
}
</style>
