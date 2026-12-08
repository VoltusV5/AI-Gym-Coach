<template>
  <nutrition-chrome title="Питание" subtitle="">
    <request-state
      :loading="read.loading.value"
      :error="read.error.value"
      :status="read.status.value"
      :retry="read.load"
    />
    <request-state :error="write.error.value" :status="write.status.value" />
    <div v-if="!read.loading.value && !read.error.value" class="nutrition-home">
      <div class="nutrition-topline">
        <p v-if="streakDays" class="nutrition-streak">Дней подряд: {{ streakDays }}</p>
        <router-link class="feature-button secondary" to="/nutrition/goals"
          >Цели и отчёты</router-link
        >
      </div>

      <section class="nutrition-card">
        <h2 class="section-title">Сводка за сегодня</h2>
        <div class="summary-grid">
          <div class="ring-wrap">
            <div class="ring" :style="{ '--p': ringPercent }">
              <div class="ring-inner">
                <p class="ring-line">
                  <span class="ring-num">{{ consumedCalories.toFixed(0) }}</span>
                  <span class="ring-label">съедено</span>
                </p>
                <p class="ring-line">
                  <span class="ring-num">{{ remainingCalories.toFixed(0) }}</span>
                  <span class="ring-label">осталось</span>
                </p>
              </div>
            </div>
          </div>
          <div class="macro-row">
            <div class="macro">
              <p class="macro-title">Углеводы</p>
              <p class="macro-val">{{ consumedCarbs.toFixed(0) }} / {{ goalCarbs.toFixed(0) }} г</p>
              <div class="bar">
                <div
                  class="bar-fill"
                  :style="{ width: macroPct(consumedCarbs, goalCarbs) + '%' }"
                ></div>
              </div>
            </div>
            <div class="macro">
              <p class="macro-title">Белки</p>
              <p class="macro-val">
                {{ consumedProtein.toFixed(0) }} / {{ goalProtein.toFixed(0) }} г
              </p>
              <div class="bar">
                <div
                  class="bar-fill"
                  :style="{ width: macroPct(consumedProtein, goalProtein) + '%' }"
                ></div>
              </div>
            </div>
            <div class="macro">
              <p class="macro-title">Жиры</p>
              <p class="macro-val">{{ consumedFat.toFixed(0) }} / {{ goalFat.toFixed(0) }} г</p>
              <div class="bar">
                <div
                  class="bar-fill"
                  :style="{ width: macroPct(consumedFat, goalFat) + '%' }"
                ></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="nutrition-card">
        <h2 class="section-title">Приёмы пищи</h2>
        <div class="meals-grid">
          <button
            v-for="m in meals"
            :key="m.key"
            type="button"
            class="meal-tile"
            @click="openMealPicker(m.key)"
          >
            <span class="meal-tile-plus" aria-hidden="true">+</span>
            <span class="meal-tile-label">{{ m.label }}</span>
            <span class="meal-tile-kcal">{{ mealKcalLine(m) }}</span>
          </button>
        </div>
      </section>

      <section class="nutrition-card water-track" :class="{ 'water-ok': waterGoalReached }">
        <h2 class="section-title">Вода</h2>
        <p class="water-caption">
          Цель: {{ waterGoalLitersLabel }} л ({{ waterGoalMlRounded }} мл)
        </p>
        <p class="water-caption">Выпито: {{ waterMl }} мл</p>
        <div class="quick-row">
          <ion-button fill="outline" :disabled="write.saving.value" @click="saveWater(100)"
            >+100 мл</ion-button
          >
          <ion-button fill="outline" :disabled="write.saving.value" @click="saveWater(250)"
            >+250 мл</ion-button
          >
          <ion-button fill="outline" :disabled="write.saving.value" @click="saveWater(500)"
            >+500 мл</ion-button
          >
        </div>
      </section>

      <section class="nutrition-card">
        <h2 class="section-title">Вес тела</h2>
        <div class="weight-row">
          <ion-button fill="outline" @click="changeWeightDraft(-0.1)">−100 г</ion-button>
          <div class="weight-display">{{ weightKg.toFixed(1) }} кг</div>
          <ion-button fill="outline" @click="changeWeightDraft(0.1)">+100 г</ion-button>
        </div>
        <ion-button
          class="save-weight-btn"
          expand="block"
          :disabled="write.saving.value"
          @click="saveWeightNow"
          >Сохранить</ion-button
        >
        <p v-if="needWeightReminder" class="reminder">
          Вы не взвешивались 3 дня. Введите текущий вес.
        </p>
      </section>

      <section class="nutrition-card progress-card">
        <h2 class="section-title">
          <router-link to="/nutrition/goals">Динамика веса</router-link>
        </h2>
        <p class="progress-text">Изменение веса: {{ weightDeltaText }}</p>
        <div v-if="weightMiniChart.length" class="mini-chart">
          <div v-for="p in weightMiniChart" :key="p.day" class="mini-col">
            <div class="mini-bar" :style="{ height: `${p.pct}%` }"></div>
            <span class="mini-day">{{ p.day.slice(5) }}</span>
          </div>
        </div>
      </section>
    </div>
  </nutrition-chrome>
</template>

<script setup>
import { computed, ref } from 'vue'
import { IonButton, toastController } from '@ionic/vue'
import { useRouter } from 'vue-router'
import NutritionChrome from '@/components/nutrition/NutritionChrome.vue'
import RequestState from '@/components/ui/RequestState.vue'
import { useRead, useWrite } from '@/composables/useRequest'
import { useViewLoad } from '@/composables/useViewLoad'
import { useNutritionStore } from '@/stores/nutrition'
import { useAuthStore } from '@/stores/auth'

const nutrition = useNutritionStore()
const authStore = useAuthStore()
const router = useRouter()
const weightKg = ref(70)

const read = useRead(async () => {
  await nutrition.hydrateAll()
  const lastWeight = nutrition.dashboard?.weight?.last_weight_kg
  weightKg.value = Number(lastWeight ?? authStore.profile?.weight_kg ?? weightKg.value)
  await nutrition.fetchReports(30)
})
const write = useWrite()
useViewLoad(read.load)

function toNum(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

function totalsFromEntries() {
  const list = nutrition.entries || []
  return list.reduce(
    (acc, x) => ({
      calories: acc.calories + toNum(x.calories),
      protein_g: acc.protein_g + toNum(x.protein_g),
      fat_g: acc.fat_g + toNum(x.fat_g),
      carbs_g: acc.carbs_g + toNum(x.carbs_g),
    }),
    { calories: 0, protein_g: 0, fat_g: 0, carbs_g: 0 },
  )
}

const consumedCalories = computed(() => {
  if (nutrition.entries?.length) return totalsFromEntries().calories
  return toNum(nutrition.dashboard?.today?.calories)
})
const goalCalories = computed(
  () => toNum(nutrition.dashboard?.goal?.calories) || toNum(nutrition.goal?.calories),
)
const remainingCalories = computed(() => Math.max(0, goalCalories.value - consumedCalories.value))
const consumedProtein = computed(() => {
  if (nutrition.entries?.length) return totalsFromEntries().protein_g
  return toNum(nutrition.dashboard?.today?.protein_g)
})
const consumedFat = computed(() => {
  if (nutrition.entries?.length) return totalsFromEntries().fat_g
  return toNum(nutrition.dashboard?.today?.fat_g)
})
const consumedCarbs = computed(() => {
  if (nutrition.entries?.length) return totalsFromEntries().carbs_g
  return toNum(nutrition.dashboard?.today?.carbs_g)
})
const goalProtein = computed(
  () => toNum(nutrition.goal?.protein_g) || toNum(nutrition.dashboard?.goal?.protein_g),
)
const goalFat = computed(
  () => toNum(nutrition.goal?.fat_g) || toNum(nutrition.dashboard?.goal?.fat_g),
)
const goalCarbs = computed(
  () => toNum(nutrition.goal?.carbs_g) || toNum(nutrition.dashboard?.goal?.carbs_g),
)
const ringPercent = computed(() => {
  const g = goalCalories.value || 1
  return `${Math.min(100, Math.max(0, (consumedCalories.value / g) * 100))}%`
})
const streakDays = computed(() => Number(nutrition.dashboard?.streak_days || 0))
const waterMl = computed(() => Number(nutrition.dashboard?.water?.amount_ml || 0))
const waterGoalMl = computed(() => {
  const g = Number(nutrition.dashboard?.water?.goal_ml)
  return Number.isFinite(g) && g > 0 ? g : 2000
})
const waterGoalLitersLabel = computed(() => {
  const L = waterGoalMl.value / 1000
  return L.toFixed(2).replace('.', ',')
})
const waterGoalMlRounded = computed(() => Math.round(waterGoalMl.value))
const waterGoalReached = computed(() => waterMl.value >= waterGoalMl.value)
const dailyCalorieBudget = computed(() => {
  const g = toNum(nutrition.dashboard?.goal?.calories) || toNum(nutrition.goal?.calories)
  return g > 0 ? g : 2000
})
const meals = computed(() => {
  const by = nutrition.entriesByMeal || {}
  const sum = (key) => (by[key] || []).reduce((acc, x) => acc + toNum(x.calories), 0)
  const k = dailyCalorieBudget.value
  const share = { breakfast: 0.26, lunch: 0.34, dinner: 0.32, snack: 0.08 }
  return [
    {
      key: 'breakfast',
      label: 'Завтрак',
      target: Math.round(k * share.breakfast),
      current: sum('breakfast'),
    },
    { key: 'lunch', label: 'Обед', target: Math.round(k * share.lunch), current: sum('lunch') },
    { key: 'dinner', label: 'Ужин', target: Math.round(k * share.dinner), current: sum('dinner') },
    {
      key: 'snack',
      label: 'Перекус',
      target: Math.max(50, Math.round(k * share.snack)),
      current: sum('snack'),
    },
  ]
})
const needWeightReminder = computed(() =>
  Boolean(nutrition.dashboard?.weight?.need_weight_reminder),
)
const weightDeltaText = computed(() => {
  const rows = [...(nutrition.reports?.weight ?? [])].sort((a, b) =>
    String(a.day).localeCompare(String(b.day)),
  )
  if (rows.length === 0) return 'нет данных'
  if (rows.length === 1) {
    const w = Number(rows[0]?.weight_kg ?? 0)
    return `${w.toFixed(1)} кг (одна запись)`
  }
  const first = Number(rows[0]?.weight_kg ?? 0)
  const last = Number(rows[rows.length - 1]?.weight_kg ?? 0)
  const d = last - first
  return `${d > 0 ? '+' : ''}${d.toFixed(1)} кг`
})
const weightMiniChart = computed(() => {
  const sorted = [...(nutrition.reports?.weight ?? [])].sort((a, b) =>
    String(a.day).localeCompare(String(b.day)),
  )
  const rows = sorted.slice(-7)
  if (!rows.length) return []
  const values = rows.map((x) => Number(x.weight_kg || 0))
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = Math.max(max - min, 0.0001)
  return rows.map((x) => {
    const val = Number(x.weight_kg || 0)
    return {
      day: x.day,
      pct: 20 + ((val - min) / span) * 80,
    }
  })
})

function macroPct(current, goal) {
  if (!goal || goal <= 0) return 0
  return Math.min(100, Math.max(0, (current / goal) * 100))
}

function mealKcalLine(m) {
  return `${Number(m.current || 0).toFixed(0)} / ${m.target} ккал`
}

async function toast(message, color = 'success') {
  const t = await toastController.create({ message, duration: 1400, color })
  await t.present()
}

async function saveWater(addMl) {
  await write.run(() => nutrition.saveWater(waterMl.value + addMl))
}

function changeWeightDraft(delta) {
  weightKg.value = Math.max(20, Number((Number(weightKg.value) + Number(delta || 0)).toFixed(1)))
}

async function saveWeightNow() {
  await write.run(async () => {
    await nutrition.saveWeight(weightKg.value)
    await nutrition.fetchReports(30)
    await toast('Вес обновлён')
  })
}

function openMealPicker(meal) {
  router.push({ path: '/nutrition/add-meal/picker', query: { meal } })
}
</script>

<style scoped>
.nutrition-home {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: clamp(0.85rem, 2vw, 1.4rem);
  align-items: start;
}
.nutrition-topline {
  grid-column: 1 / -1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}
.nutrition-topline a {
  margin-left: auto;
}
.nutrition-streak {
  margin: 0;
  color: var(--sportik-text-muted);
}
.nutrition-card {
  min-width: 0;
  background: var(--sportik-surface);
  border: 1px solid var(--sportik-border);
  border-radius: var(--sportik-radius-md);
  padding: clamp(1rem, 2.5vw, 1.6rem);
}
.section-title {
  margin: 0 0 0.85rem;
  font-size: 1.23rem;
  font-weight: 720;
  color: var(--sportik-text);
}
.section-title a {
  color: inherit;
  text-underline-offset: 0.2em;
}
.summary-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
  align-items: center;
  gap: 0.7rem;
}
.ring-wrap {
  display: grid;
  place-items: center;
  min-width: 0;
}
.ring {
  width: min(100%, 10.4rem);
  aspect-ratio: 1;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: conic-gradient(var(--sportik-brand) var(--p), var(--sportik-surface-soft) 0);
}
.ring-inner {
  width: 86%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: var(--sportik-surface);
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 0.4rem;
  text-align: center;
}
.ring-line {
  margin: 0;
  display: grid;
  justify-items: center;
}
.ring-num {
  font-size: 1.05rem;
  line-height: 1.05;
  font-weight: 760;
}
.ring-label {
  font-size: 0.73rem;
  color: var(--sportik-text-muted);
}
.macro-row {
  display: grid;
  gap: 0.65rem;
}
.macro-title {
  margin: 0;
  font-size: 0.83rem;
  color: var(--sportik-text-muted);
}
.macro-val {
  margin: 0.2rem 0 0.35rem;
  font-weight: 690;
  font-size: 0.89rem;
}
.bar {
  height: 6px;
  background: var(--sportik-surface-soft);
  border-radius: 9px;
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  background: var(--sportik-brand);
  border-radius: 9px;
}
.meals-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.7rem;
}
.meal-tile {
  position: relative;
  display: grid;
  gap: 0.35rem;
  align-content: center;
  width: 100%;
  min-height: 5rem;
  padding: 0.65rem 1.45rem 0.65rem 0.65rem;
  border: 1px solid var(--sportik-border);
  border-radius: var(--sportik-radius-sm);
  color: var(--sportik-text);
  text-align: start;
  background: var(--sportik-surface-soft);
  cursor: pointer;
  overflow-wrap: anywhere;
}
.meal-tile:hover {
  border-color: var(--sportik-brand);
}
.meal-tile-label {
  font-weight: 690;
}
.meal-tile-kcal {
  color: var(--sportik-text-muted);
  font-size: 0.84rem;
}
.meal-tile-plus {
  position: absolute;
  inset: 0.6rem 0.5rem auto auto;
  font-size: 1.15rem;
  color: var(--sportik-brand);
}
.water-caption {
  margin: 0 0 0.4rem;
  color: var(--sportik-text-muted);
}
.quick-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  margin-top: 0.65rem;
}
.quick-row ion-button,
.weight-row ion-button {
  --color: var(--sportik-brand);
  --border-color: var(--sportik-brand);
}
.weight-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.35rem;
}
.weight-display {
  text-align: center;
  font-weight: 730;
  overflow-wrap: anywhere;
}
.save-weight-btn {
  margin-top: 0.55rem;
}
.reminder {
  margin: 0.65rem 0 0;
  font-size: 0.84rem;
  color: var(--sportik-warning);
}
.progress-card {
  grid-column: 1 / -1;
}
.progress-text {
  margin: 0;
  color: var(--sportik-text-muted);
}
.mini-chart {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 0.4rem;
  min-height: 5rem;
  margin-top: 0.7rem;
}
.mini-col {
  display: grid;
  align-content: end;
  justify-items: center;
  gap: 0.3rem;
}
.mini-bar {
  width: min(70%, 2.7rem);
  min-height: 0.4rem;
  border-radius: 5px 5px 2px 2px;
  background: var(--sportik-brand);
}
.mini-day {
  font-size: 0.65rem;
  color: var(--sportik-text-muted);
}
.water-ok {
  background: var(--sportik-surface-soft);
}
@media (max-width: 720px) {
  .nutrition-home {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 360px) {
  .nutrition-home .section-title {
    font-size: 1.13rem;
  }
  .meal-tile {
    font-size: 0.9rem;
  }
}
</style>
