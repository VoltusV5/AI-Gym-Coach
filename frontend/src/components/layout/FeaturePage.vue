<script setup>
import { IonContent, IonPage } from '@ionic/vue'
import { RouterLink } from 'vue-router'
import AppHeader from '@/components/navigation/AppHeader.vue'

defineProps({
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
  back: { type: [String, Object], default: '' },
})
</script>

<template>
  <ion-page>
    <app-header />
    <ion-content class="club-content">
      <div class="club-shell feature">
        <RouterLink v-if="back" :to="back" class="feature-back">‹ Назад</RouterLink>
        <div class="feature-hero">
          <div>
            <h1>{{ title }}</h1>
            <p v-if="subtitle" class="feature-subtitle">{{ subtitle }}</p>
          </div>
          <slot name="actions" />
        </div>
        <slot />
      </div>
    </ion-content>
  </ion-page>
</template>
