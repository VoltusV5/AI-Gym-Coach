<template>
  <platform-layout title="Сегодня" hide-heading>
    <async-state :loading="load.loading.value" :error="load.error.value" @retry="refresh">
      <div v-if="dashboard" class="club-dashboard">
        <section class="today-card" aria-labelledby="today-title">
          <div class="today-copy">
            <p class="today-label">{{ hero.label }}</p>
            <h2 id="today-title">{{ hero.title }}</h2>
            <p v-if="hero.message" class="platform-muted">{{ hero.message }}</p>
            <router-link :to="hero.route" class="platform-button primary">{{
              hero.action
            }}</router-link>
          </div>
          <img :src="workoutCover" alt="" width="768" height="512" fetchpriority="high" />
        </section>

        <aside class="today-aside" aria-label="Прогресс и AI-тренер">
          <section class="platform-panel today-progress" aria-labelledby="today-progress">
            <h2 id="today-progress"><router-link to="/progress">Ваш прогресс</router-link></h2>
            <template v-if="progress?.status === 'ready'">
              <strong class="today-metric"
                >{{ metricNumber(progress.data.workout_count) }}
                <span>{{ workoutLabel }}</span></strong
              >
              <p class="platform-muted">{{ metricPeriod(progress.data) }}</p>
              <progress-highlights v-if="record" class="today-record" :items="[record]" />
              <p v-else-if="achievement?.data?.message" class="platform-muted today-record">
                {{ achievement.data.message }}
              </p>
            </template>
            <p v-else class="platform-muted">
              {{
                progress?.status === 'unavailable'
                  ? 'Прогресс временно недоступен.'
                  : 'Здесь появятся итоги занятий.'
              }}
            </p>
          </section>

          <section class="platform-panel today-coach" aria-labelledby="today-coach">
            <h2 id="today-coach">
              <ion-icon :icon="sparklesOutline" aria-hidden="true" /> AI-тренер
            </h2>
            <p class="platform-muted">
              {{ coach?.data?.message || 'Помогу разобраться с техникой.' }}
            </p>
            <router-link to="/ai-chat" class="platform-button">Открыть чат</router-link>
          </section>
        </aside>

        <section class="today-programs" aria-labelledby="today-programs">
          <div class="today-section-heading">
            <h2 id="today-programs">Программы для вас</h2>
            <router-link v-if="recommendations?.data?.items?.length" to="/recommendations"
              >Вся подборка</router-link
            >
          </div>
          <recommendation-list
            v-if="recommendations?.data?.items?.length"
            :items="recommendations.data.items"
            :request-id="recommendations.data.request_id"
            compact
          />
          <div v-else class="platform-panel today-empty">
            <p class="platform-muted">
              {{
                recommendations?.status === 'unavailable'
                  ? 'Подборка временно недоступна.'
                  : 'Персональной подборки пока нет.'
              }}
            </p>
            <router-link to="/catalog">Посмотреть программы</router-link>
          </div>
        </section>

        <section class="today-trainers" aria-labelledby="today-trainers">
          <h2 id="today-trainers">Новое у моих тренеров</h2>
          <ul v-if="publications.length" class="platform-panel today-publications">
            <li v-for="item in publications" :key="item.program_id">
              <router-link :to="`/programs/${item.program_id}`">
                <span class="today-initials" aria-hidden="true">{{
                  initials(item.display_name)
                }}</span>
                <span
                  ><strong>{{ item.title }}</strong
                  ><small>{{ item.display_name }}</small></span
                >
                <ion-icon :icon="chevronForwardOutline" aria-hidden="true" />
              </router-link>
            </li>
          </ul>
          <div v-else class="platform-panel today-empty">
            <p class="platform-muted">
              {{
                followed?.status === 'unavailable'
                  ? 'Публикации временно недоступны.'
                  : 'Здесь появятся публикации тренеров, на которых вы подписаны.'
              }}
            </p>
            <router-link v-if="auth.isRegistered" to="/trainers">Мои тренеры</router-link>
          </div>
        </section>
      </div>
    </async-state>
  </platform-layout>
</template>

<script setup>
import { computed } from 'vue'
import { IonIcon } from '@ionic/vue'
import { sparklesOutline, chevronForwardOutline } from 'ionicons/icons'
import { metricNumber, metricPeriod } from '@/utils/metrics'
import ProgressHighlights from '@/components/ui/ProgressHighlights.vue'
import api from '@/api/api'
import { useRead } from '@/composables/useRequest'
import { useViewLoad } from '@/composables/useViewLoad'
import { useAuthStore } from '@/stores/auth'
import PlatformLayout from '@/components/platform/PlatformLayout.vue'
import AsyncState from '@/components/platform/AsyncState.vue'
import RecommendationList from '@/components/platform/RecommendationList.vue'
import workoutCover from '@/img/club/workout.webp'

const auth = useAuthStore()
const load = useRead(async (signal) => (await api.get('/api/v2/dashboard', { signal })).data)
const dashboard = load.data
const blocks = computed(() => dashboard.value?.blocks || [])
const training = computed(() => blocks.value.find(({ type }) => type === 'today_workout'))
const progress = computed(() =>
  blocks.value.find((block) => block.type === 'recent_progress' && !block.data?.metrics),
)
const result = computed(() =>
  blocks.value.find((block) => block.type === 'recent_progress' && block.data?.metrics),
)
const achievement = computed(() => blocks.value.find(({ type }) => type === 'achievement'))
const coach = computed(() => blocks.value.find(({ type }) => type === 'ai_message'))
const recommendations = computed(() => blocks.value.find(({ type }) => type === 'recommendation'))
const followed = computed(() => blocks.value.find(({ type }) => type === 'followed_trainers'))
const publications = computed(() => followed.value?.data?.items?.slice(0, 3) || [])
const record = computed(() => progress.value?.data?.highlights?.at(-1))
const workoutLabel = computed(() => {
  const count = progress.value?.data?.workout_count
  return (
    { one: 'тренировка', few: 'тренировки' }[new Intl.PluralRules('ru').select(count)] ||
    'тренировок'
  )
})

function initials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase()
}
function internalRoute(value, fallback) {
  return /^\/(?![/\\])/.test(value || '') ? value : fallback
}

const hero = computed(() => {
  const block = training.value
  const data = block?.data
  if (dashboard.value?.state === 'just_completed' && result.value)
    return {
      label: 'Сегодня',
      title: 'Тренировка завершена',
      message: `Рабочий объём — ${metricNumber(result.value.data.metrics.volume_kg)} кг`,
      route: internalRoute(result.value.action?.route, '/progress'),
      action: 'Посмотреть результат',
    }
  if (block?.status === 'unavailable')
    return {
      label: 'Сегодня',
      title: 'Тренировка',
      message: 'Расписание временно недоступно.',
      route: '/plans',
      action: 'Мои планы',
    }
  if (dashboard.value?.state === 'workout_today' && data?.title) {
    const path = internalRoute(block?.action?.route, '/plans')
    return {
      label: 'Тренировка дня',
      title: data.title,
      message: data.message,
      route:
        data.plan_day_id && path.startsWith('/training/')
          ? { path, query: { day: data.plan_day_id } }
          : path,
      action: 'Начать тренировку',
    }
  }
  if (data?.plan_id)
    return {
      label: dashboard.value?.state === 'rest_day' ? 'День отдыха' : 'Ваш план',
      title: data.title,
      message: data.message,
      route: `/plans/${encodeURIComponent(data.plan_id)}`,
      action: 'Открыть мой план',
    }
  return {
    label: 'Сегодня',
    title: 'Начните с тренировочного плана',
    message: data?.message || 'Расскажите о своих целях, чтобы подобрать нагрузку.',
    route: internalRoute(block?.action?.route, '/profile'),
    action: block?.action?.label || 'Настроить профиль',
  }
})

useViewLoad(load.load)
const refresh = load.load
</script>

<style scoped>
.club-dashboard {
  display: grid;
  grid-template-columns: minmax(0, 2.1fr) minmax(0, 1fr);
  gap: clamp(1.35rem, 3vw, 2.65rem) clamp(1rem, 2.2vw, 1.55rem);
  align-items: start;
}
.today-card {
  min-height: clamp(20rem, 30vw, 27rem);
  align-self: stretch;
  display: grid;
  grid-template-columns: minmax(0, 44fr) minmax(0, 56fr);
  background: var(--sportik-surface);
  border: 1px solid var(--sportik-border);
  border-radius: var(--sportik-radius-md);
  overflow: hidden;
}
.today-card img {
  width: 100%;
  height: 100%;
  min-height: 0;
  object-fit: cover;
  object-position: 55% center;
}
.today-copy {
  align-self: center;
  padding: clamp(1rem, 2.6vw, 2.55rem);
}
.today-copy h2 {
  margin: 0.55rem 0 0.75rem;
  font-size: clamp(1.65rem, 3.75vw, 3.35rem);
  line-height: 1.02;
  letter-spacing: -0.045em;
  font-weight: 760;
}
.today-label {
  margin: 0;
  font-size: 0.94rem;
  font-weight: 650;
  color: var(--sportik-text-muted);
}
.today-copy .platform-muted {
  margin: 0 0 1.45rem;
}
.today-aside {
  align-self: stretch;
  display: grid;
  gap: 0.9rem;
  grid-template-rows: 1fr auto;
  min-width: 0;
}
.today-aside .platform-panel,
.today-publications,
.today-empty {
  margin: 0;
}
.today-aside h2 {
  font-size: clamp(1.15rem, 2vw, 1.56rem);
  margin-bottom: 0.65rem;
}
.today-progress h2 a {
  color: inherit;
  text-decoration: none;
}
.today-progress h2 a:hover {
  text-decoration: underline;
}
.today-aside .platform-muted,
.today-empty p {
  margin: 0 0 0.45rem;
}
.today-metric {
  display: block;
  font-size: clamp(1.5rem, 2.65vw, 2.3rem);
  line-height: 1.2;
  letter-spacing: -0.045em;
}
.today-aside .today-record {
  border-top: 1px solid var(--sportik-border);
  margin: 0.65rem 0 0;
  padding-top: 0.65rem;
}
.today-coach {
  background: var(--sportik-surface-soft);
}
.today-coach h2 {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}
.today-coach .platform-button {
  margin-top: 0.45rem;
}
.today-programs,
.today-trainers {
  min-width: 0;
}
.today-section-heading h2,
.today-trainers > h2 {
  margin: 0 0 0.9rem;
  font-size: clamp(1.3rem, 2.5vw, 2rem);
  font-weight: 750;
  letter-spacing: -0.025em;
}
.today-programs :deep(.recommendation-grid) {
  margin-top: 0;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.today-section-heading {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0 0.6rem;
}
.today-section-heading a {
  margin-bottom: 0.9rem;
}
.today-publications {
  list-style: none;
  padding: 0.3rem 1rem;
}
.today-publications li + li {
  border-top: 1px solid var(--sportik-border);
}
.today-publications a {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.7rem;
  min-height: 4.5rem;
  padding: 0.5rem 0.15rem;
  color: var(--sportik-text);
  text-decoration: none;
  overflow-wrap: anywhere;
}
.today-publications a:hover strong {
  text-decoration: underline;
}
.today-publications small {
  display: block;
  color: var(--sportik-text-muted);
}
.today-initials {
  width: 2.5rem;
  height: 2.5rem;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--sportik-surface-soft);
  color: var(--sportik-brand);
  font-weight: 650;
}
@media (max-width: 950px) {
  .club-dashboard {
    grid-template-columns: minmax(0, 1fr);
  }
  .today-aside {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: auto;
  }
}
@media (max-width: 540px) {
  .today-card {
    grid-template-columns: minmax(0, 1fr);
    min-height: 0;
  }
  .today-copy {
    padding: 1.2rem;
  }
  .today-card img {
    max-height: 13.5rem;
    aspect-ratio: 1.8;
  }
  .today-aside {
    grid-template-columns: minmax(0, 1fr);
  }
  .today-programs :deep(.recommendation-grid) {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
