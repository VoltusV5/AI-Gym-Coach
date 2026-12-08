<template>
  <ion-page>
    <app-header minimal />
    <ion-content class="club-content">
      <div class="club-shell onboarding-shell">
        <ion-back-button default-href="/" text="Назад" class="onboarding-back" />
        <section class="feature-card onboarding-card">
          <div v-if="progress > 0" class="sportik-progress-strip">
            <ion-progress-bar :value="progress / 100" aria-label="Прогресс анкеты" />
          </div>
          <p v-if="stepHint" class="sportik-step-hint">{{ stepHint }}</p>
          <h1 v-if="question" class="sportik-question">{{ question }}</h1>
          <slot />
          <request-state :error="error" :status="status" />
        </section>
      </div>
    </ion-content>
    <ion-footer v-if="hasFooter" class="ion-no-border onboarding-footer">
      <div>
        <ion-button
          type="button"
          class="sportik-footer-btn"
          expand="block"
          :disabled="disabled || loading"
          @click="$emit('next')"
          >{{ nextLabel }}</ion-button
        >
      </div>
    </ion-footer>
  </ion-page>
</template>

<script setup>
import AppHeader from '@/components/navigation/AppHeader.vue'
import RequestState from '@/components/ui/RequestState.vue'
import {
  IonPage,
  IonBackButton,
  IonContent,
  IonFooter,
  IonButton,
  IonProgressBar,
} from '@ionic/vue'

defineEmits(['next'])
defineProps({
  error: { type: String, default: '' },
  status: { type: Number, default: 0 },
  question: { type: String, default: '' },
  stepHint: { type: String, default: 'Ответьте на вопрос' },
  progress: { type: Number, default: 0 },
  nextLabel: { type: String, default: 'Далее' },
  disabled: Boolean,
  loading: Boolean,
  hasFooter: { type: Boolean, default: true },
})
</script>

<style scoped>
.onboarding-shell {
  max-width: 46rem;
}
.onboarding-card {
  padding: clamp(1.05rem, 3.5vw, 2rem);
}
.onboarding-back {
  display: block;
  width: fit-content;
  margin-bottom: 0.6rem;
}
.onboarding-card .sportik-step-hint {
  margin: 0;
  font-size: 0.9rem;
}
.onboarding-card .sportik-question {
  margin: 0 0 0.4rem;
  overflow-wrap: anywhere;
}
.onboarding-footer {
  background: var(--sportik-bg);
  border-top: 1px solid var(--sportik-border);
}
.onboarding-footer > div {
  max-width: 46rem;
  margin-inline: auto;
  padding: 0.65rem var(--club-gutter) max(0.65rem, env(safe-area-inset-bottom));
}
</style>
