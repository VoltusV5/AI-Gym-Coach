<template>
  <nutrition-chrome title="Добавить приём пищи" :show-back="true">
    <request-state
      :loading="read.loading.value"
      :error="read.error.value"
      :status="read.status.value"
      :retry="read.load"
    />
    <section class="nutrition-card">
      <div class="head-row">
        <h2 class="block-title">Новая запись</h2>
        <ion-button
          v-if="customDish"
          fill="outline"
          size="small"
          :disabled="saving"
          @click="openSearch"
          >Найти блюдо</ion-button
        >
        <ion-button v-else fill="outline" size="small" :disabled="saving" @click="startCustomDish"
          >Добавить новое блюдо</ion-button
        >
      </div>
      <form class="form-grid" @submit.prevent="onAddEntry">
        <ion-segment v-model="form.mealType">
          <ion-segment-button value="breakfast"><ion-label>Завтрак</ion-label></ion-segment-button>
          <ion-segment-button value="lunch"><ion-label>Обед</ion-label></ion-segment-button>
          <ion-segment-button value="dinner"><ion-label>Ужин</ion-label></ion-segment-button>
          <ion-segment-button value="snack"><ion-label>Перекус</ion-label></ion-segment-button>
        </ion-segment>

        <ion-input
          v-if="customDish"
          v-model="form.title"
          class="field"
          label="Название блюда"
          label-placement="stacked"
          placeholder="Например, овсяная каша"
          :maxlength="200"
          :disabled="saving"
          required
        />
        <button
          v-else
          type="button"
          class="feature-button secondary dish-search"
          :disabled="saving"
          @click="openSearch"
        >
          {{ form.title || 'Выбрать блюдо' }}
        </button>
        <ion-input
          v-model="form.grams"
          class="field"
          inputmode="decimal"
          label="Съедено, грамм"
          label-placement="stacked"
        />

        <div class="triple-row">
          <ion-input
            v-model="form.protein"
            :readonly="!customDish"
            class="field"
            inputmode="decimal"
            label="Белки на 100г"
            label-placement="stacked"
          />
          <ion-input
            v-model="form.fat"
            :readonly="!customDish"
            class="field"
            inputmode="decimal"
            label="Жиры на 100г"
            label-placement="stacked"
          />
          <ion-input
            v-model="form.carbs"
            :readonly="!customDish"
            class="field"
            inputmode="decimal"
            label="Углеводы на 100г"
            label-placement="stacked"
          />
        </div>
        <ion-input
          v-model="form.calories"
          :readonly="!customDish"
          class="field"
          inputmode="decimal"
          label="Калории на 100г"
          label-placement="stacked"
        />
        <p v-if="entryError" class="feature-muted" role="alert">{{ entryError }}</p>
        <ion-button type="submit" class="sportik-footer-btn" expand="block" :disabled="saving"
          >Добавить приём пищи</ion-button
        >
      </form>
    </section>

    <section v-for="section in mealSections" :key="section.key" class="nutrition-card">
      <h2 class="block-title">{{ section.label }}</h2>
      <p v-if="!entriesByMeal[section.key].length" class="empty">Нет записей</p>
      <div v-else class="entries-list">
        <article v-for="e in entriesByMeal[section.key]" :key="e.id" class="entry-item">
          <div class="entry-main">
            <p class="entry-title">{{ e.title }}</p>
            <p class="entry-meta">
              {{ formatMacros(e) }} | {{ toNum(e.calories).toFixed(0) }} ккал
            </p>
            <p class="entry-date">{{ toNum(e.grams).toFixed(0) }} г</p>
          </div>
          <div class="entry-actions">
            <ion-button size="small" fill="outline" @click="onCloneToFavorite(e)"
              >В избранное</ion-button
            >
            <ion-button size="small" color="danger" fill="clear" @click="onDeleteEntry(e.id)"
              >Удалить</ion-button
            >
          </div>
        </article>
      </div>
    </section>
  </nutrition-chrome>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  IonButton,
  IonInput,
  IonSegment,
  IonSegmentButton,
  IonLabel,
  toastController,
} from '@ionic/vue'
import NutritionChrome from '@/components/nutrition/NutritionChrome.vue'
import RequestState from '@/components/ui/RequestState.vue'
import { errorText } from '@/api/v2'
import { useRead } from '@/composables/useRequest'
import { useViewLoad } from '@/composables/useViewLoad'
import { useNutritionStore } from '@/stores/nutrition'

const nutrition = useNutritionStore()
const router = useRouter()
const saving = ref(false)
const customDish = ref(false)
const entryError = ref('')
const form = reactive({
  dishId: null,
  mealType: 'breakfast',
  title: '',
  grams: '150',
  protein: '',
  fat: '',
  carbs: '',
  calories: '',
})
const entriesByMeal = computed(
  () => nutrition.entriesByMeal || { breakfast: [], lunch: [], dinner: [], snack: [] },
)
const mealSections = [
  { key: 'breakfast', label: 'Завтрак' },
  { key: 'lunch', label: 'Обед' },
  { key: 'dinner', label: 'Ужин' },
  { key: 'snack', label: 'Перекусы' },
]

const read = useRead(async () => {
  await nutrition.hydrateAll()
  applySelectedDish()
})
useViewLoad(read.load)

function toNum(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}
function formatMacros(x) {
  return `${toNum(x.protein_g).toFixed(1)}/${toNum(x.fat_g).toFixed(1)}/${toNum(x.carbs_g).toFixed(1)} г`
}

async function showToast(message, color = 'success') {
  const toast = await toastController.create({ message, duration: 1500, color })
  await toast.present()
}
function applySelectedDish() {
  const dish = nutrition.selectedDish
  if (!dish) return
  customDish.value = false
  entryError.value = ''
  const catalogId = dish.dish_id ?? dish.id
  form.dishId =
    catalogId != null && catalogId !== '' && Number.isFinite(Number(catalogId))
      ? Number(catalogId)
      : null
  form.title = dish.title
  form.protein = String(dish.protein_g ?? '')
  form.fat = String(dish.fat_g ?? '')
  form.carbs = String(dish.carbs_g ?? '')
  form.calories = String(dish.calories ?? '')
  nutrition.clearSelectedDish()
}
watch(() => nutrition.selectedDish, applySelectedDish)

function openSearch() {
  router.push('/nutrition/add-meal/search')
}
function startCustomDish() {
  customDish.value = true
  entryError.value = ''
  form.dishId = null
  form.title = ''
  form.protein = ''
  form.fat = ''
  form.carbs = ''
  form.calories = ''
}
async function onAddEntry() {
  if (saving.value) return
  const title = form.title.trim()
  const number = (value) => Number(String(value).trim().replace(',', '.'))
  const grams = number(form.grams)
  const nutritionValues = {
    protein_g: number(form.protein),
    fat_g: number(form.fat),
    carbs_g: number(form.carbs),
    calories: number(form.calories),
  }
  if (!title || !Number.isFinite(grams) || grams < 1) {
    entryError.value = !title
      ? 'Выберите блюдо или введите его название.'
      : 'Укажите вес порции от 1 грамма.'
    return
  }
  if (Object.values(nutritionValues).some((value) => !Number.isFinite(value) || value < 0)) {
    entryError.value = 'Укажите калории и БЖУ числами от нуля.'
    return
  }
  entryError.value = ''
  saving.value = true
  try {
    await nutrition.addEntry({
      dish_id: form.dishId,
      meal_type: form.mealType,
      grams,
      title,
      ...(form.dishId ? {} : nutritionValues),
    })
    Object.assign(form, {
      dishId: null,
      mealType: 'breakfast',
      title: '',
      grams: '150',
      protein: '',
      fat: '',
      carbs: '',
      calories: '',
    })
    customDish.value = false
    await showToast('Приём пищи добавлен')
  } catch (error) {
    entryError.value = errorText(error)
  } finally {
    saving.value = false
  }
}
async function onDeleteEntry(id) {
  if (!window.confirm('Удалить эту запись из дневника?')) return
  try {
    await nutrition.deleteEntry(id)
  } catch (error) {
    await showToast(errorText(error), 'danger')
  }
}
async function onCloneToFavorite(entry) {
  try {
    await nutrition.addFavorite({
      title: entry.title,
      protein_g: entry.protein_g,
      fat_g: entry.fat_g,
      carbs_g: entry.carbs_g,
      unit_type: 'gram',
    })
    await showToast('Добавлено в избранное')
  } catch (error) {
    await showToast(errorText(error), 'danger')
  }
}
</script>

<style scoped>
.nutrition-card {
  background: var(--sportik-surface-soft);
  border: 1px solid var(--sportik-border);
  border-radius: 14px;
  box-shadow: var(--sportik-shadow-md);
  padding: 12px;
  margin-bottom: 10px;
}
.head-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}
.block-title {
  margin: 0 0 8px;
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--sportik-text);
}
.form-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
}
.triple-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.dish-search {
  width: 100%;
  justify-content: flex-start;
  text-align: start;
  overflow-wrap: anywhere;
}
.form-grid ion-segment {
  min-width: 0;
  max-width: 100%;
}
.form-grid ion-segment-button {
  min-width: 0;
  --padding-start: 0.2rem;
  --padding-end: 0.2rem;
}
.field {
  min-width: 0;
  --background: var(--sportik-surface);
  --color: var(--sportik-text);
  border-radius: 10px;
  border: 1px solid var(--sportik-border);
}
.empty {
  margin: 0;
  font-size: 0.86rem;
  color: var(--sportik-text-muted);
}
.entries-list {
  display: grid;
  gap: 8px;
}
.entry-item {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  background: var(--sportik-surface);
  border: 1px solid var(--sportik-border);
  border-radius: 12px;
  padding: 10px;
}
.entry-main {
  min-width: 0;
}
.entry-title {
  margin: 0;
  font-weight: 700;
  color: var(--sportik-text);
}
.entry-meta,
.entry-date {
  margin: 2px 0 0;
  font-size: 0.82rem;
  color: var(--sportik-text-muted);
}
.entry-actions {
  display: grid;
  align-content: start;
  gap: 4px;
}
@media (max-width: 760px) {
  .triple-row {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
