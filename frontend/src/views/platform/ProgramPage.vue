<template>
  <platform-layout :title="program?.title || 'Тренировочная программа'">
    <async-state :loading="load.loading.value" :error="load.error.value" @retry="fetchProgram">
      <template v-if="program">
        <router-link to="/catalog" class="program-back">‹ Назад к программам</router-link>
        <div class="program-details-cover">
          <img class="program-cover" :src="programCover(program)" alt="" width="768" height="512" />
          <section class="platform-panel program-details">
            <div class="program-author">
              <ion-icon :icon="personCircleOutline" aria-hidden="true" />
              <div>
                <router-link :to="`/trainers/${program.trainer.id}`">{{
                  program.trainer.display_name
                }}</router-link>
                <small v-if="program.trainer.verified">Проверенный тренер</small>
              </div>
            </div>
            <p class="program-description">{{ program.description }}</p>
            <p>
              {{ goalNames[program.goal] || program.goal }} ·
              {{ levelNames[program.level] || program.level }}
            </p>
            <p>
              {{ program.duration_weeks }} недель · {{ program.sessions_per_week }} тренировок в
              неделю
            </p>
            <p>
              Оборудование:
              {{ program.equipment.map((item) => item.name).join(', ') || 'Собственный вес' }}
            </p>
            <p class="program-details-price">
              {{ program.price_minor ? money(program.price_minor, program.currency) : 'Бесплатно' }}
            </p>
            <div class="platform-actions">
              <router-link
                v-if="!auth.isRegistered"
                class="platform-button primary"
                :to="{ path: '/login', query: { redirect: route.fullPath } }"
                >Войти для получения доступа</router-link
              >
              <button
                v-else-if="program.access === 'preview' && program.price_minor === 0"
                class="primary"
                :disabled="action.busy.value"
                @click="grant"
              >
                Получить бесплатно
              </button>
              <button
                v-else-if="program.access === 'preview'"
                class="primary"
                :disabled="action.busy.value"
                @click="buy"
              >
                К тестовой оплате
              </button>
              <button v-else class="primary" :disabled="action.busy.value" @click="fork">
                Создать свою версию
              </button>
              <button v-if="auth.isRegistered" :disabled="action.busy.value" @click="favorite">
                {{ program.is_favorite ? 'Убрать из избранного' : 'В избранное' }}
              </button>
            </div>
            <p v-if="action.error.value" role="alert" class="platform-error">
              {{ action.error.value }}
            </p>
            <p v-if="action.success.value" role="status" class="platform-success">
              {{ action.success.value }}
            </p>
            <report-form v-if="auth.isRegistered" target-type="program" :target-id="program.id" />
          </section>
        </div>
        <div class="program-lower">
          <section class="platform-panel">
            <h2>{{ program.access === 'preview' ? 'Превью программы' : 'Тренировочные дни' }}</h2>
            <p v-if="program.access === 'preview'" class="platform-muted">
              Состав упражнений откроется после получения доступа.
            </p>
            <article v-for="day in program.days || []" :key="day.id">
              <h3>{{ day.title }}</h3>
              <ul>
                <li v-for="exercise in day.exercises" :key="exercise.position">
                  {{ exerciseNames.name(exercise.exercise_id) }} · {{ exercise.sets }} ×
                  {{ exercise.reps_min }}–{{ exercise.reps_max }} · отдых
                  {{ exercise.rest_sec }} сек.
                </li>
              </ul>
            </article>
          </section>
          <section class="platform-panel">
            <h2>Отзывы</h2>
            <p v-if="program.rating != null" class="program-review-score">
              <ion-icon :icon="star" aria-hidden="true" /> {{ metricNumber(program.rating) }}
              <small>Отзывов: {{ program.review_count }}</small>
            </p>
            <router-link :to="`/programs/${program.id}/reviews`"
              >Оценки и опыт участников</router-link
            >
          </section>
        </div>
      </template>
    </async-state>
  </platform-layout>
</template>
<script setup>
import { IonIcon } from '@ionic/vue'
import { personCircleOutline, star } from 'ionicons/icons'
import { metricNumber } from '@/utils/metrics'
import { programCover } from '@/utils/programCover'
import { useExerciseNames } from '@/composables/useExerciseNames'
import { useViewLoad } from '@/composables/useViewLoad'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '@/api/api'
import { useAuthStore } from '@/stores/auth'
import { useRequest, useAction } from '@/composables/useAsync'
import { sendProgramEvent } from '@/utils/events'
import ReportForm from '@/components/platform/ReportForm.vue'
import { money, goalNames, levelNames } from '@/utils/platform'
import PlatformLayout from '@/components/platform/PlatformLayout.vue'
import AsyncState from '@/components/platform/AsyncState.vue'
const exerciseNames = useExerciseNames()
const route = useRoute(),
  router = useRouter(),
  auth = useAuthStore(),
  load = useRequest(),
  action = useAction()
const program = computed(() => load.data.value)
let viewed = false
async function fetchProgram() {
  const value = await load.run(
    async () => (await api.get(`/api/v2/catalog/programs/${route.params.id}`)).data,
  )
  if (value?.days?.length)
    void exerciseNames.load(
      value.days.flatMap((day) => day.exercises.map((item) => item.exercise_id)),
    )
  if (value && !viewed) {
    viewed = true
    sendProgramEvent('view', value.id, 'program')
  }
}
async function grant() {
  if (
    await action.run(`/api/v2/programs/${program.value.id}/access`, undefined, {
      message: 'Программа доступна',
    })
  )
    await fetchProgram()
}
async function favorite() {
  const add = !program.value.is_favorite
  if (
    await action.run(`/api/v2/me/favorites/${program.value.id}`, undefined, {
      method: add ? 'put' : 'delete',
      message: add ? 'Программа сохранена' : 'Программа удалена из избранного',
    })
  ) {
    sendProgramEvent(add ? 'save' : 'unsave', program.value.id, 'program')
    await fetchProgram()
  }
}
async function buy() {
  const result = await action.run(
    '/api/v2/orders',
    { program_id: program.value.id, program_version_id: program.value.published_version_id },
    { idempotent: true, message: 'Тестовый заказ создан' },
  )
  if (result) await router.push(`/checkout/${result.id}`)
}
async function fork() {
  const result = await action.run(
    `/api/v2/programs/${program.value.id}/fork`,
    {
      source_version_id: program.value.published_version_id,
      title: `${program.value.title} — моя версия`,
    },
    { idempotent: true, message: 'Личная копия создана' },
  )
  if (result) await router.push(`/plans/${result.plan_id}`)
}
useViewLoad(fetchProgram)
</script>

<style scoped>
.program-back {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  margin: -0.5rem 0 0.4rem;
}
.program-details-cover,
.program-lower {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: clamp(0.85rem, 2vw, 1.6rem);
  margin-bottom: clamp(1rem, 2.4vw, 1.9rem);
}
.program-lower {
  grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr);
  align-items: start;
}
.program-details-cover .platform-panel,
.program-lower .platform-panel {
  margin: 0;
}
.program-cover {
  width: 100%;
  height: 100%;
  min-height: 15rem;
  object-fit: cover;
  border-radius: var(--sportik-radius-md);
}
.program-author {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
.program-author ion-icon {
  font-size: 2.4rem;
  color: var(--sportik-brand);
}
.program-author a {
  font-weight: 700;
}
.program-author small {
  display: block;
  color: var(--sportik-text-muted);
}
.program-description {
  line-height: 1.55;
}
.program-details-price {
  margin: 1.2rem 0 0.3rem;
  padding-top: 0.9rem;
  border-top: 1px solid var(--sportik-border);
  font-size: 1.85rem;
  font-weight: 760;
  color: var(--sportik-price);
}
.program-review-score {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  font-size: 1.5rem;
  font-weight: 750;
}
.program-review-score ion-icon {
  color: var(--sportik-warning);
}
.program-review-score small {
  color: var(--sportik-text-muted);
  font-weight: 500;
  font-size: 0.9rem;
}
@media (max-width: 700px) {
  .program-details-cover,
  .program-lower {
    grid-template-columns: minmax(0, 1fr);
  }
  .program-cover {
    height: auto;
    min-height: 0;
    aspect-ratio: 1.69;
  }
}
</style>
