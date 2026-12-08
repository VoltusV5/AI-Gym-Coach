<template>
  <platform-layout title="Ваш прогресс">
    <template #actions>
      <div class="progress-presets" role="group" aria-label="Период прогресса">
        <button
          v-for="option in periods"
          :key="option.value"
          type="button"
          :aria-pressed="period === option.value"
          @click="selectPeriod(option.value)"
        >
          {{ option.label }}
        </button>
      </div>
    </template>
    <details class="progress-range">
      <summary>Дата и часовой пояс</summary>
      <form class="platform-panel progress-filters" @submit.prevent="refresh">
        <div class="platform-fields">
          <label>Дата периода<input v-model="anchor" type="date" /></label
          ><label>Часовой пояс<input v-model="zone" required /></label>
        </div>
        <button class="primary" :disabled="load.loading.value">Показать прогресс</button>
      </form>
    </details>
    <async-state :loading="load.loading.value" :error="load.error.value" @retry="refresh"
      ><template v-if="progress"
        ><section class="progress-overview" aria-label="Итоги выбранного периода">
          <div class="progress-period">
            <h2>{{ metricPeriod(progress) }}</h2>
            <p v-if="metricRange(progress)">{{ metricRange(progress) }}</p>
          </div>
          <div class="progress-metrics">
            <article class="progress-metric">
              <p>Завершённых тренировок</p>
              <h2>{{ metricNumber(progress.workout_count) }}</h2>
            </article>
            <article class="progress-metric">
              <p>Объём за период</p>
              <h2>{{ metricNumber(progress.volume_kg) }} <small>кг</small></h2>
              <span v-if="progress.workout_count"
                >В среднем {{ metricNumber(progress.volume_kg / progress.workout_count) }} кг за
                занятие</span
              >
            </article>
            <article class="progress-metric">
              <p>Соблюдение плана</p>
              <h2>
                {{
                  progress.adherence == null ? '—' : `${metricNumber(progress.adherence * 100)}%`
                }}
              </h2>
              <span>{{
                progress.adherence == null
                  ? 'В этом периоде нет запланированных занятий'
                  : 'Завершённые занятия по расписанию'
              }}</span>
            </article>
            <article class="progress-metric">
              <p>Недель регулярности</p>
              <h2>{{ metricNumber(progress.streak_weeks) }}</h2>
            </article>
            <article
              v-if="progress.weight_change_kg != null"
              class="progress-metric progress-metric--weight"
            >
              <p>Изменение веса за период</p>
              <h2>{{ weightTrend(progress.weight_change_kg).value }}</h2>
              <span>{{ weightTrend(progress.weight_change_kg).label }} · сравнение измерений</span>
            </article>
          </div>
          <volume-help />
        </section>
        <p v-if="!progress.workout_count" class="platform-muted">
          За этот период занятий пока нет. После первой тренировки здесь появятся результаты.
        </p>
      </template>
    </async-state>
    <div class="progress-details">
      <section class="platform-panel">
        <h2>История тренировок</h2>
        <async-state
          :loading="history.loading.value"
          :error="history.error.value"
          :empty="!history.items.value.length"
          @retry="history.load()"
          ><template #empty>История пока пуста.</template>
          <article v-for="item in history.items.value" :key="item.id" class="progress-history-row">
            <h3>
              <router-link :to="`/workouts/${item.id}`">{{
                formatDate(item.finished_at)
              }}</router-link>
            </h3>
            <p>{{ item.slots.length }} упражнений</p>
          </article></async-state
        ><button
          v-if="history.nextCursor.value"
          :disabled="history.loading.value"
          @click="history.load(true)"
        >
          Ещё занятия
        </button>
      </section>
      <aside class="progress-support">
        <section v-if="progress?.highlights?.length" class="platform-panel progress-records-panel">
          <h2>Личные результаты</h2>
          <progress-highlights :items="progress.highlights" />
        </section>
        <form class="platform-panel" @submit.prevent="saveWeight">
          <h2>Вес тела</h2>
          <div class="platform-fields">
            <label>Дата<input v-model="weight.day" type="date" required /></label
            ><label
              >Вес, кг<input
                v-model.number="weight.weight_kg"
                type="number"
                min="1"
                max="500"
                step="any"
                required
            /></label>
          </div>
          <button :disabled="action.busy.value">Записать вес</button>
          <p v-if="action.error.value" role="alert">{{ action.error.value }}</p>
          <p v-if="action.success.value" role="status">{{ action.success.value }}</p>
        </form>
      </aside>
    </div>
    <section class="platform-panel">
      <h2>Итоги периодов</h2>
      <async-state
        :loading="summaries.loading.value"
        :error="summaries.error.value"
        :empty="!summaries.items.value.length"
        @retry="summaries.load()"
        ><template #empty>Итогов пока нет.</template>
        <article v-for="item in summaries.items.value" :key="item.id">
          <h3>{{ item.period_start }}</h3>
          <p v-for="message in item.messages" :key="message">{{ message }}</p>
          <p>
            {{ metricNumber(item.metrics.workout_count) }} занятий · объём
            {{ metricNumber(item.metrics.volume_kg) }} кг
          </p>
        </article></async-state
      ><button
        v-if="summaries.nextCursor.value"
        :disabled="summaries.loading.value"
        @click="summaries.load(true)"
      >
        Ещё итоги
      </button>
    </section>
  </platform-layout>
</template>
<script setup>
import { ref, computed } from 'vue'
import api from '@/api/api'
import { useRequest, usePage, useAction } from '@/composables/useAsync'
import { useViewLoad } from '@/composables/useViewLoad'
import { localDate } from '@/utils/platform'
import { metricNumber, weightTrend, metricPeriod, metricRange } from '@/utils/metrics'
import VolumeHelp from '@/components/ui/VolumeHelp.vue'
import ProgressHighlights from '@/components/ui/ProgressHighlights.vue'
import PlatformLayout from '@/components/platform/PlatformLayout.vue'
import AsyncState from '@/components/platform/AsyncState.vue'
const load = useRequest(),
  action = useAction(),
  period = ref('month'),
  anchor = ref(localDate()),
  zone = ref(Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Moscow')
const progress = computed(() => load.data.value),
  weight = ref({ day: localDate(), weight_kg: '' })
const history = usePage('/api/v2/workouts'),
  summaries = usePage('/api/v2/progress/summaries', () => ({
    period: period.value === 'all' ? 'month' : period.value,
    time_zone: zone.value,
  }))
const periods = [
  { value: 'week', label: 'Неделя' },
  { value: 'month', label: 'Месяц' },
  { value: 'all', label: 'Всё время' },
]
function selectPeriod(value) {
  if (value === period.value) return
  period.value = value
  void refresh()
}
function formatDate(value) {
  try {
    return new Date(value).toLocaleString('ru-RU', { timeZone: zone.value })
  } catch {
    return new Date(value).toLocaleString('ru-RU')
  }
}
async function refresh() {
  await load.run(
    async () =>
      (
        await api.get('/api/v2/progress', {
          params: { period: period.value, anchor_date: anchor.value, time_zone: zone.value },
        })
      ).data,
  )
  await Promise.all([history.load(), summaries.load()])
}
async function saveWeight() {
  if (await action.run('/api/v2/progress/weight', weight.value, { message: 'Вес записан' }))
    await refresh()
}
useViewLoad(refresh)
</script>

<style scoped>
.progress-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 0.2rem;
  padding: 0.2rem;
  background: var(--sportik-surface);
  border: 1px solid var(--sportik-border);
  border-radius: 0.75rem;
}
.progress-presets button {
  border-color: transparent;
  padding-inline: 0.75rem;
}
.progress-presets button[aria-pressed='true'] {
  background: var(--sportik-surface-soft);
  color: var(--sportik-brand);
}
.progress-range {
  margin: -0.35rem 0 1rem;
}
.progress-range summary {
  display: list-item;
  width: fit-content;
  min-height: 40px;
  align-content: center;
  cursor: pointer;
  color: var(--sportik-text-soft);
}
.progress-range .platform-panel {
  margin-bottom: 0;
}
.progress-details {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  align-items: start;
  gap: clamp(0.85rem, 2vw, 1.6rem);
}
.progress-records-panel {
  background: var(--sportik-surface-soft);
}
.progress-history-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  min-height: 3.3rem;
  gap: 0.85rem;
  padding-block: 0.35rem;
  border-top: 1px solid var(--sportik-border);
}
.progress-history-row :is(h3, p) {
  margin: 0;
  font-size: 0.94rem;
}
.progress-history-row h3 {
  font-weight: 600;
}
.progress-history-row p {
  color: var(--sportik-text-muted);
  text-align: end;
}
@media (max-width: 670px) {
  .progress-details {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }
}
</style>
