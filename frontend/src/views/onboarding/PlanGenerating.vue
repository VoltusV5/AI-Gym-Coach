<template>
  <ion-page>
    <app-header minimal />
    <ion-content class="club-content ion-text-center">
      <div class="club-shell generation-shell">
        <div v-if="errorMsg" class="error-content">
          <div class="error-icon-wrapper">
            <ion-icon :icon="alertCircleOutline" color="danger" aria-hidden="true"></ion-icon>
          </div>
          <h1>Ошибка генерации</h1>
          <p>{{ errorMsg }}</p>
          <ion-button expand="block" mode="ios" class="sportik-footer-btn" @click="retry">
            Попробовать ещё раз
          </ion-button>
          <ion-button fill="clear" color="medium" @click="router.replace('/profile')">
            Открыть тренировочный профиль
          </ion-button>
        </div>

        <div v-else class="generating-container">
          <div class="animation-wrapper">
            <ion-spinner name="crescent" color="primary" class="main-spinner"></ion-spinner>
          </div>

          <div class="text-content">
            <transition name="fade" mode="out-in">
              <h1 :key="currentQuoteIndex">{{ quotes[currentQuoteIndex] }}</h1>
            </transition>
            <p>Это займёт всего несколько секунд...</p>
          </div>

          <div class="progress-bar-wrapper">
            <ion-progress-bar :value="progress"></ion-progress-bar>
            <span class="progress-text">{{ Math.round(progress * 100) }}%</span>
          </div>
        </div>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup>
import { onIonViewWillEnter, onIonViewWillLeave } from '@ionic/vue'
import { ref, onMounted, onUnmounted } from 'vue'
import { IonPage, IonContent, IonSpinner, IonProgressBar, IonIcon, IonButton } from '@ionic/vue'
import { alertCircleOutline } from 'ionicons/icons'
import { useAuthStore } from '@/stores/auth'
import api from '@/api/api'

import { useRouter } from 'vue-router'
import AppHeader from '@/components/navigation/AppHeader.vue'

const authStore = useAuthStore()
let generationKey = crypto.randomUUID()
let generationVersion = null
let generating = false
let alive = true
let controller
onIonViewWillEnter(() => {
  alive = true
  startGeneration()
})
onIonViewWillLeave(() => {
  alive = false
  controller?.abort()
  generating = false
})
const router = useRouter()

const progress = ref(0)
const errorMsg = ref(null)
const currentQuoteIndex = ref(0)
const quotes = [
  'Анализируем ваши данные...',
  'Подбираем оптимальные упражнения...',
  'Генерируем ваш идеальный план тренировок...',
  'Рассчитываем нагрузку для лучшего результата...',
  'Почти готово!',
]

let progressInterval
let quoteInterval

const startGeneration = async () => {
  if (generating) return
  generating = true
  const attempt = new AbortController()
  controller = attempt
  errorMsg.value = null
  progress.value = 0

  try {
    const profile = await authStore.fetchProfileV2()
    if (!alive || controller !== attempt) return
    if (
      !profile.session_duration_min ||
      !profile.level ||
      !profile.goal ||
      !profile.training_days?.length ||
      !profile.age ||
      !profile.height_cm ||
      !profile.weight_kg
    ) {
      await router.replace('/profile')
      return
    }
    if (generationVersion !== profile.version) {
      generationVersion = profile.version
      generationKey = crypto.randomUUID()
    }
    const { data } = await api.post(
      '/api/v2/plans/generate',
      { profile_version: profile.version },
      { headers: { 'Idempotency-Key': generationKey }, timeout: 90000, signal: attempt.signal },
    )
    if (!alive || controller !== attempt) return
    progress.value = 1
    await router.replace(`/plans/${data.plan_id}`)
  } catch (err) {
    if (!alive || controller !== attempt) return
    console.error('Failed to generate plan:', err)
    const status = err?.response?.status
    if (status === 502 || status === 504) {
      errorMsg.value =
        'Сервис генерации временно недоступен (502/504). Пожалуйста, попробуйте позже.'
    } else if (status === 500) {
      errorMsg.value = 'Ошибка на сервере при создании плана. Мы уже работаем над исправлением.'
    } else if (err?.code === 'ERR_NETWORK') {
      errorMsg.value = 'Проблема с сетью. Проверьте соединение с интернетом.'
    } else {
      errorMsg.value =
        err?.response?.data?.error?.message ||
        'Не удалось создать план. Проверьте профиль, оборудование и тренировочные дни.'
    }
  } finally {
    if (controller === attempt) generating = false
  }
}

const retry = () => {
  startGeneration()
}

onMounted(async () => {
  progressInterval = setInterval(() => {
    if (!errorMsg.value && progress.value < 0.95) {
      progress.value += 0.01 + Math.random() * 0.02
    }
  }, 100)
  quoteInterval = setInterval(() => {
    currentQuoteIndex.value = (currentQuoteIndex.value + 1) % quotes.length
  }, 2500)
})

onUnmounted(() => {
  clearInterval(progressInterval)
  clearInterval(quoteInterval)
})
</script>

<style scoped>
.generation-shell {
  max-width: 40rem;
}
.generating-container,
.error-content {
  display: grid;
  justify-items: center;
  gap: 1rem;
  padding: clamp(1.25rem, 5vw, 3rem);
  background: var(--sportik-surface);
  border: 1px solid var(--sportik-border);
  border-radius: var(--sportik-radius-md);
}
.generation-shell h1 {
  margin: 0;
  font-size: clamp(1.45rem, 4vw, 2rem);
  font-weight: 750;
}
.generation-shell p {
  color: var(--sportik-text-muted);
}
.generation-shell ion-icon,
.main-spinner {
  width: 2rem;
  height: 2rem;
}
.progress-bar-wrapper {
  width: min(100%, 22rem);
}
.progress-bar-wrapper ion-progress-bar {
  height: 6px;
  border-radius: 6px;
  margin-bottom: 0.5rem;
}
</style>
