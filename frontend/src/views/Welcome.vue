<template>
  <ion-page>
    <app-header minimal />
    <ion-content class="club-content">
      <div class="club-shell welcome-shell">
        <section class="welcome-cover">
          <div class="welcome-copy">
            <h1>Тренировки под ваши цели</h1>
            <p>Спортик подберёт упражнения, рабочие веса и нагрузку по вашей анкете.</p>
            <ion-button
              class="sportik-footer-btn welcome-cta"
              :disabled="starting"
              @click="startOnboarding"
              >Далее</ion-button
            >
            <p v-if="startError" class="welcome-error" role="alert">{{ startError }}</p>
            <div class="feature-row welcome-links">
              <router-link to="/catalog">Каталог программ</router-link>
              <router-link to="/auth/login">Войти</router-link>
            </div>
          </div>
          <img :src="workoutCover" alt="" width="768" height="512" fetchpriority="high" />
        </section>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup>
defineOptions({ name: 'WelcomePage' })

import { IonPage, IonContent, IonButton } from '@ionic/vue'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import AppHeader from '@/components/navigation/AppHeader.vue'
import workoutCover from '@/img/club/workout.webp'

const router = useRouter()
const authStore = useAuthStore()

const starting = ref(false)
const startError = ref('')

/** Start or resume the guest questionnaire from the latest available profile. */
const startOnboarding = async () => {
  if (starting.value) return
  starting.value = true
  startError.value = ''
  try {
    if (!authStore.token) await authStore.guestLogin()
    const step = authStore.nextOnboardingStep
    await router.push({ name: step === 'Welcome' ? 'BodyMetrics' : step })
  } catch {
    startError.value = 'Не удалось начать. Проверьте соединение и повторите попытку.'
  } finally {
    starting.value = false
  }
}
</script>

<style scoped>
.welcome-shell {
  max-width: 81rem;
}
.welcome-cover {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1fr);
  border: 1px solid var(--sportik-border);
  border-radius: var(--sportik-radius-md);
  overflow: hidden;
  background: var(--sportik-surface);
}
.welcome-copy {
  padding: clamp(1.35rem, 5vw, 4.65rem);
  align-self: center;
}
.welcome-copy h1 {
  margin: 0;
  font-size: clamp(2rem, 4.5vw, 3.8rem);
  line-height: 1.05;
  font-weight: 760;
  letter-spacing: -0.055em;
}
.welcome-copy p {
  margin: 1rem 0 1.4rem;
  color: var(--sportik-text-muted);
  line-height: 1.55;
}
.welcome-copy .welcome-error {
  color: var(--sportik-danger);
}
.welcome-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.welcome-links {
  margin-top: 0.8rem;
  gap: 0.55rem 1.15rem;
}
.welcome-links a {
  color: var(--sportik-brand);
  min-height: 44px;
  align-content: center;
  text-underline-offset: 0.2em;
}
.welcome-cta {
  min-width: 9rem;
}
@media (max-width: 690px) {
  .welcome-cover {
    grid-template-columns: minmax(0, 1fr);
  }
  .welcome-cover img {
    max-height: 17rem;
    aspect-ratio: 1.7;
  }
}
</style>
