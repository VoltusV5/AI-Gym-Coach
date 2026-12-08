<template>
  <platform-layout
    :title="plan?.title || 'Тренировка'"
    :subtitle="draft ? `Упражнений: ${draft.input.slots.length}` : ''"
  >
    <async-state :loading="load.loading.value" :error="load.error.value" @retry="refresh">
      <template v-if="result"
        ><section class="platform-panel">
          <h2>Тренировка сохранена</h2>
          <p>
            Рабочий объём: {{ metricNumber(result.metrics.volume_kg) }} кг · подходов:
            {{ result.metrics.working_sets }} ·
            {{ Math.round(result.metrics.duration_sec / 60) }} мин.
          </p>
          <volume-help />
          <p v-for="(item, index) in result.highlights" :key="index">{{ item.message }}</p>
          <router-link to="/progress">Открыть прогресс</router-link>
          <div class="platform-actions">
            <button @click="nextTraining">Начать следующее занятие</button>
          </div>
        </section></template
      >
      <template v-else-if="plan || draft"
        ><p v-if="names.error.value" role="alert">{{ names.error.value }}</p>
        <template v-if="!draft"
          ><section class="platform-panel">
            <h2>Выберите тренировочный день</h2>
            <p v-if="!plan.days.length">В этом плане пока нет дней. Добавьте их в редакторе.</p>
            <div class="platform-actions">
              <button
                v-for="day in plan.days"
                :key="day.id"
                :disabled="!day.exercises.length"
                @click="start(day)"
              >
                {{ day.title }}
              </button>
            </div>
            <router-link :to="`/plans/${plan.id}`">Изменить план</router-link>
          </section></template
        >
        <form v-else @submit.prevent="complete">
          <p v-if="draft.pending" class="platform-muted">
            Результат подготовлен к отправке. Повторная попытка отправит те же данные и не создаст
            вторую тренировку.
          </p>
          <div class="session-workspace">
            <label class="session-picker">
              Упражнение
              <select v-model="activeSlot">
                <option
                  v-for="(slot, slotIndex) in draft.input.slots"
                  :key="slot.position"
                  :value="slotIndex"
                >
                  {{ names.name(slot.exercise_id) }}
                </option>
              </select>
            </label>
            <section class="platform-panel session-exercises" aria-labelledby="session-exercises">
              <h2 id="session-exercises">Упражнения</h2>
              <ol>
                <li v-for="(slot, slotIndex) in draft.input.slots" :key="slot.position">
                  <button
                    type="button"
                    :aria-pressed="activeSlot === slotIndex"
                    @click="activeSlot = slotIndex"
                  >
                    {{ names.name(slot.exercise_id) }}
                    <ion-icon :icon="chevronForwardOutline" aria-hidden="true" />
                  </button>
                </li>
              </ol>
            </section>
            <fieldset
              :disabled="action.busy.value || Boolean(draft.pending)"
              class="workout-fields"
            >
              <legend class="club-visually-hidden">Фактические подходы</legend>
              <section
                v-for="(slot, slotIndex) in draft.input.slots"
                v-show="activeSlot === slotIndex"
                :key="slot.position"
                class="platform-panel session-sets"
                @invalid.capture="revealInvalid($event, slotIndex)"
              >
                <h2>{{ names.name(slot.exercise_id) }}</h2>
                <p class="platform-muted">Разминка не входит в рабочий объём.</p>
                <div class="session-set session-set-heading" aria-hidden="true">
                  <span>Подход</span><span>Вес, кг</span><span>Повторы</span><span>Разминка</span
                  ><span></span>
                </div>
                <div v-for="(set, index) in slot.sets" :key="index" class="session-set">
                  <span class="session-set-index">{{ index + 1 }}</span>
                  <input
                    v-model.number="set.weight_kg"
                    aria-label="Вес, кг"
                    type="number"
                    min="0"
                    max="10000"
                    step="any"
                    required
                  />
                  <input
                    v-model.number="set.reps"
                    :aria-label="`Подход ${index + 1} · повторения`"
                    type="number"
                    min="1"
                    max="10000"
                    required
                  />
                  <label class="session-warmup">
                    <input
                      v-model="set.is_warmup"
                      type="checkbox"
                      :aria-label="`Разминка — подход ${index + 1}`"
                    />
                  </label>
                  <button
                    type="button"
                    class="session-remove"
                    :aria-label="`Убрать подход ${index + 1}`"
                    :disabled="slot.sets.length === 1"
                    @click="slot.sets.splice(index, 1)"
                  >
                    <ion-icon :icon="closeOutline" aria-hidden="true" />
                  </button>
                </div>
                <button
                  type="button"
                  @click="slot.sets.push({ reps: 8, weight_kg: 0, is_warmup: false })"
                >
                  Добавить подход
                </button>
              </section>
            </fieldset>
          </div>
          <p v-if="action.error.value" role="alert" class="platform-error">
            {{ action.error.value }}
          </p>
          <div class="platform-actions session-actions">
            <button class="primary" :disabled="action.busy.value">
              {{
                draft.pending ? 'Повторить отправку результата' : 'Завершить и сохранить тренировку'
              }}</button
            ><button
              v-if="!draft.pending"
              type="button"
              :disabled="action.busy.value"
              @click="discard"
            >
              Отменить тренировку
            </button>
          </div>
        </form></template
      >
    </async-state>
  </platform-layout>
</template>
<script setup>
import VolumeHelp from '@/components/ui/VolumeHelp.vue'
import { metricNumber } from '@/utils/metrics'
import { ref, computed, watch, nextTick } from 'vue'
import { IonIcon, onIonViewWillLeave } from '@ionic/vue'
import { chevronForwardOutline, closeOutline } from 'ionicons/icons'
import { useRoute, onBeforeRouteLeave } from 'vue-router'
import api from '@/api/api'
import { useAuthStore } from '@/stores/auth'
import { useRequest, useAction } from '@/composables/useAsync'
import { useViewLoad } from '@/composables/useViewLoad'
import { useExerciseNames } from '@/composables/useExerciseNames'
import {
  createWorkoutDraft,
  freezeWorkout,
  readWorkoutDraft,
  storeWorkoutDraft,
  removeWorkoutDraft,
} from '@/utils/workoutDraft'
import PlatformLayout from '@/components/platform/PlatformLayout.vue'
import AsyncState from '@/components/platform/AsyncState.vue'
const route = useRoute(),
  auth = useAuthStore(),
  load = useRequest(),
  action = useAction(),
  names = useExerciseNames()
const plan = computed(() => load.data.value),
  draft = ref(null),
  result = ref(null)
const activeSlot = ref(0)
let revealing = false
let openedScheduledDay = false
onIonViewWillLeave(() => {
  openedScheduledDay = false
})
watch(
  () => draft.value?.input,
  () => {
    activeSlot.value = 0
  },
)

function revealInvalid(event, index) {
  if (index === activeSlot.value || revealing) return
  event.preventDefault()
  const input = event.target
  revealing = true
  activeSlot.value = index
  void nextTick(() => {
    input.focus()
    input.reportValidity()
    revealing = false
  })
}

watch(
  draft,
  (value) => {
    if (value && value.account_id === auth.identity?.id && auth.token) storeWorkoutDraft(value)
  },
  { deep: true },
)
async function refresh() {
  result.value = null
  const existing =
    draft.value?.input.plan_id === route.params.id
      ? draft.value
      : readWorkoutDraft(auth.identity?.id, route.params.id)
  if (existing) {
    draft.value = existing
    load.error.value = ''
    await names.load(existing.input.slots.map((slot) => slot.exercise_id))
    return
  }
  draft.value = null
  const value = await load.run(
    async () => (await api.get(`/api/v2/me/plans/${route.params.id}`)).data,
  )
  if (!value) return
  const scheduledDay = value.days.find((day) => day.id === route.query.day && day.exercises.length)
  if (scheduledDay && !openedScheduledDay) {
    openedScheduledDay = true
    start(scheduledDay)
  }
  await names.load(value.days.flatMap((day) => day.exercises.map((item) => item.exercise_id)))
}
function nextTraining() {
  openedScheduledDay = true
  result.value = null
  void refresh()
}

function start(day) {
  const previous = readWorkoutDraft(auth.identity?.id, plan.value.id)
  draft.value = previous || createWorkoutDraft(plan.value, day, auth.identity?.id)
}
function discard() {
  if (confirm('Отменить занятие без сохранения результата?')) {
    removeWorkoutDraft(auth.identity?.id, draft.value.input.plan_id)
    draft.value = null
  }
}
async function complete() {
  freezeWorkout(draft.value)
  storeWorkoutDraft(draft.value)
  const value = await action.run('/api/v2/workouts/complete', draft.value.pending, {
    idempotent: true,
    message: 'Тренировка сохранена',
  })
  if (value) {
    result.value = value
    removeWorkoutDraft(auth.identity?.id, draft.value.input.plan_id)
    draft.value = null
  }
}
onBeforeRouteLeave(
  () =>
    !draft.value ||
    confirm('Тренировка ещё не сохранена на сервере. Черновик останется в этой вкладке. Выйти?'),
)
useViewLoad(refresh)
</script>
<style scoped>
.session-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 2.2fr);
  gap: clamp(0.85rem, 2.3vw, 1.65rem);
  align-items: start;
}
.session-workspace .platform-panel {
  margin: 0;
}
.session-workspace .session-picker {
  display: none;
}
.session-exercises ol {
  list-style: none;
  padding: 0;
  margin: 0;
}
.session-exercises li + li {
  border-top: 1px solid var(--sportik-border);
}
.session-exercises li button {
  width: 100%;
  padding-inline: 0.55rem;
  background: transparent;
  border-color: transparent;
  text-align: start;
  justify-content: space-between;
}
.session-exercises li button[aria-pressed='true'] {
  background: var(--sportik-surface-soft);
  color: var(--sportik-brand);
}
.session-exercises ion-icon {
  flex-shrink: 0;
}
.session-sets .platform-muted {
  margin: 0 0 0.45rem;
}
.session-set {
  display: grid;
  grid-template-columns: minmax(0, 0.7fr) minmax(0, 1.2fr) minmax(0, 1.1fr) minmax(0, 1fr) 44px;
  gap: clamp(0.3rem, 1.2vw, 0.9rem);
  align-items: center;
  padding: 0.6rem 0;
  border-top: 1px solid var(--sportik-border);
}
.session-set-heading {
  border-top: 0;
  color: var(--sportik-text-muted);
  font-weight: 600;
  font-size: 0.84rem;
}
.session-set-index {
  font-weight: 650;
}
.session-set .session-warmup {
  display: grid;
  min-height: 44px;
  place-content: center;
  justify-self: stretch;
}
.session-set .session-remove {
  width: 44px;
  padding: 0;
}
.session-sets > button {
  margin-top: 0.65rem;
}
.session-actions {
  justify-content: flex-end;
}
@media (max-width: 720px) {
  .session-workspace {
    grid-template-columns: minmax(0, 1fr);
  }
  .session-workspace .session-exercises {
    display: none;
  }
  .session-workspace .session-picker {
    display: flex;
  }
}
@media (max-width: 420px) {
  .session-set-heading {
    font-size: 0.7rem;
  }
  .session-set {
    grid-template-columns: minmax(0, 0.63fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 0.9fr) 36px;
  }
  .session-set input {
    padding-inline: 0.4rem;
  }
  .session-set .session-remove {
    width: 36px;
  }
  .session-actions button {
    width: 100%;
  }
}
</style>
