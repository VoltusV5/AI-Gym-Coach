<template>
  <ion-page class="home-page">
    <app-header />
    <ion-content class="club-content">
      <div class="club-shell previous-plan">
        <h1 class="sportik-title">Прежний план</h1>
        <section class="home-plan feature-card">
          <span class="feature-badge">{{ activePlan ? 'Активный план' : 'Мои планы' }}</span>
          <h2 v-if="activePlan">{{ activePlan.title }}</h2>
          <RouterLink
            class="feature-button"
            :to="activePlan ? '/plans/' + activePlan.id : '/plans'"
          >
            {{ activePlan ? 'Открыть план' : 'Открыть библиотеку планов' }}
          </RouterLink>
        </section>
        <p class="home-hero-title">Упражнения</p>
        <p v-if="splitLabel" class="home-split-hint">{{ splitLabel }}</p>

        <div class="home-stats">
          <div class="stat-pill">
            <span class="stat-label">Упражнения</span>
            <span class="stat-value">{{ exerciseCount || '—' }}</span>
          </div>
          <div class="stat-pill">
            <span class="stat-label">Длительность (оценка)</span>
            <span class="stat-value">{{ durationLabel }}</span>
          </div>
        </div>

        <p v-if="!hasPlan && mocksOn" class="home-empty-hint">
          Пройдите онбординг и сгенерируйте план — здесь появятся упражнения из ответа сервера. Пока
          плана нет, показан демо-список (моки включены).
        </p>
        <p v-else-if="!hasPlan && !mocksOn" class="home-empty-hint">
          Создайте тренировку в библиотеке планов.
        </p>
        <p v-else-if="isDemoPlan" class="home-empty-hint">
          Сейчас показан демо-план (мок) для превью экрана тренировки. После генерации плана с
          сервера список обновится.
        </p>

        <div class="exercise-list">
          <article v-for="(ex, idx) in exercises" :key="`row-${idx}`" class="exercise-row">
            <div class="exercise-thumb" aria-hidden="true">
              <img
                v-if="ex.image_url"
                :src="staticUrl(ex.image_url)"
                :alt="ex.exercise_name"
                class="exercise-thumb-img"
                loading="lazy"
                @error="(e) => (e.target.style.display = 'none')"
              />
            </div>
            <div class="exercise-meta">
              <p class="exercise-name">{{ ex.exercise_name }}</p>
              <p class="exercise-time">{{ formatRowMeta(ex) }}</p>
            </div>
          </article>
        </div>
      </div>
    </ion-content>
    <ion-footer class="ion-no-border previous-plan-footer">
      <div class="club-shell previous-plan">
        <ion-button
          class="sportik-footer-btn"
          expand="block"
          :disabled="!canStartWorkout"
          :title="startButtonTitle"
          @click="onStart"
        >
          Начать тренировку
        </ion-button>
      </div>
    </ion-footer>
  </ion-page>
</template>

<script setup>
defineOptions({ name: 'HomePage' })

import { computed, ref, onMounted } from 'vue'
import {
  IonPage,
  IonContent,
  IonFooter,
  IonButton,
  useIonRouter,
  onIonViewWillEnter,
} from '@ionic/vue'
import { useAuthStore } from '@/stores/auth'
import { useWorkoutPlanStore } from '@/stores/workoutPlan'
import { useWorkoutSessionStore } from '@/stores/workoutSession'
import { workoutMocksEnabled } from '@/config/workoutMocks'
import { staticUrl } from '@/api/api'
import { v2 } from '@/api/v2'
import AppHeader from '@/components/navigation/AppHeader.vue'

const ionRouter = useIonRouter()
const authStore = useAuthStore()
const workoutPlanStore = useWorkoutPlanStore()
const workoutSessionStore = useWorkoutSessionStore()

onMounted(() => {
  workoutPlanStore.hydrateFromStorage()
  workoutSessionStore.hydrate()
  workoutSessionStore.syncWithPlanStore(workoutPlanStore)
})

const activePlan = ref(null)

onIonViewWillEnter(async () => {
  activePlan.value = null
  if (!authStore.token) return
  const account = authStore.accountId
  const seen = new Set()
  let cursor
  do {
    try {
      const page = await v2('GET', '/me/plans', { params: { cursor, limit: 100 } })
      if (authStore.accountId !== account) return
      activePlan.value = page.items?.find((plan) => plan.is_active) ?? null
      cursor = page.next_cursor
      if (seen.has(cursor)) break
      seen.add(cursor)
    } catch {
      break
    }
  } while (!activePlan.value && cursor)
})

const exercises = computed(() => workoutSessionStore.homeRows)
const exerciseCount = computed(() => workoutSessionStore.slotCount)
const hasPlan = computed(() => exerciseCount.value > 0)
const mocksOn = computed(() => workoutMocksEnabled())
const isDemoPlan = computed(() => mocksOn.value && workoutSessionStore.source === 'mock')
const splitLabel = computed(() => workoutSessionStore.split || workoutPlanStore.splitLabel)

const canStartWorkout = computed(() => workoutSessionStore.slotCount > 0)
const startButtonTitle = computed(() =>
  canStartWorkout.value
    ? 'Открыть экран тренировки: упражнения, подходы, смена варианта'
    : 'Нет упражнений в сессии — сгенерируйте план или включите моки (VITE_USE_WORKOUT_MOCKS=true)',
)

const durationLabel = computed(() => {
  const n = workoutSessionStore.slotCount
  if (n === 0) return '—'
  return `${Math.max(20, Math.round(n * 6))} мин.`
})

function formatRowMeta(ex) {
  const day = ex.day_name || (ex.day != null ? `День ${ex.day}` : '')
  const w = ex.weight != null ? `${ex.weight} кг` : 'вес из плана'
  return [day, w].filter(Boolean).join(' · ')
}

const onStart = async () => {
  if (!canStartWorkout.value) return
  workoutSessionStore.setCurrentIndex(0)
  await ionRouter.push('/workout/session?context=home')
}
</script>

<style scoped>
.previous-plan {
  max-width: 62rem;
}
.home-plan,
.home-hero-title {
  margin-top: 1.15rem;
}
.home-hero-title {
  font-weight: 750;
  font-size: 1.35rem;
}
.home-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}
.stat-pill {
  display: grid;
  gap: 0.35rem;
  padding: 0.65rem 0.85rem;
  background: var(--sportik-surface-soft);
  border-radius: var(--sportik-radius-sm);
}
.stat-label,
.home-split-hint,
.home-empty-hint,
.exercise-time {
  color: var(--sportik-text-muted);
}
.stat-value,
.exercise-name {
  font-weight: 700;
}
.exercise-list {
  display: grid;
  gap: 0.6rem;
  margin-top: 1rem;
}
.exercise-row {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 0.65rem;
  background: var(--sportik-surface);
  border: 1px solid var(--sportik-border);
  border-radius: var(--sportik-radius-sm);
  overflow-wrap: anywhere;
}
.exercise-thumb {
  width: 3rem;
  height: 3rem;
  flex-shrink: 0;
  overflow: hidden;
  border-radius: 0.5rem;
  background: var(--sportik-surface-soft);
}
.exercise-thumb-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.exercise-meta p {
  margin: 0;
}
.previous-plan-footer {
  border-top: 1px solid var(--sportik-border);
  background: var(--sportik-surface);
}
.previous-plan-footer .club-shell {
  padding-block: 0.6rem max(0.6rem, env(safe-area-inset-bottom));
}
</style>
