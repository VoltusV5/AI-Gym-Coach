<template>
  <ion-page>
    <app-header />
    <ion-content class="club-content">
      <div class="club-shell workout-shell"><slot /></div>
    </ion-content>
    <ion-footer v-if="$slots.footer" class="ion-no-border club-workout-footer">
      <div class="club-shell"><slot name="footer" /></div>
    </ion-footer>
  </ion-page>
</template>

<script setup>
import { IonPage, IonContent, IonFooter } from '@ionic/vue'
import AppHeader from '@/components/navigation/AppHeader.vue'
</script>

<style scoped>
.workout-shell {
  max-width: 72rem;
}
.club-workout-footer {
  border-top: 1px solid var(--sportik-border);
  background: var(--sportik-surface);
}
.club-workout-footer .club-shell {
  max-width: 72rem;
  padding-block: 0.6rem max(0.6rem, env(safe-area-inset-bottom));
}
</style>
