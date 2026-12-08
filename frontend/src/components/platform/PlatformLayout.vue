<template>
  <ion-page class="platform-page">
    <app-header />
    <ion-content class="club-content">
      <div class="club-shell platform-main">
        <div v-if="!hideHeading" class="platform-heading">
          <div>
            <h1>{{ title }}</h1>
            <p v-if="subtitle">{{ subtitle }}</p>
          </div>
          <div v-if="$slots.actions" class="platform-heading-actions"><slot name="actions" /></div>
        </div>
        <h1 v-else class="club-visually-hidden">{{ title }}</h1>
        <slot />
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup>
import { IonPage, IonContent } from '@ionic/vue'
import AppHeader from '@/components/navigation/AppHeader.vue'

defineProps({
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
  hideHeading: Boolean,
})
</script>
