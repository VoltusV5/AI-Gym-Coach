<template>
  <platform-layout title="Каталог программ">
    <div class="catalog-layout">
      <div class="platform-panel catalog-filters">
        <h2 v-if="!compact">Фильтры</h2>
        <button
          v-else
          type="button"
          class="catalog-filter-toggle"
          aria-controls="catalog-filters"
          :aria-expanded="filtersExpanded"
          @click="filtersExpanded = !filtersExpanded"
        >
          Фильтры <span aria-hidden="true">{{ filtersExpanded ? '−' : '+' }}</span>
        </button>
        <form
          id="catalog-filters"
          v-show="!compact || filtersExpanded"
          @submit.prevent="applyFilters"
        >
          <div class="platform-fields">
            <label
              >Цель<select v-model="filter.goal">
                <option value="">Все цели</option>
                <option v-for="(label, key) in goalNames" :key="key" :value="key">
                  {{ label }}
                </option>
              </select></label
            >
            <label
              >Уровень<select v-model="filter.level">
                <option value="">Все уровни</option>
                <option v-for="(label, key) in levelNames" :key="key" :value="key">
                  {{ label }}
                </option>
              </select></label
            >
            <label
              >Длительность, недель<input
                v-model="filter.duration_weeks"
                type="number"
                min="1"
                max="104"
                placeholder="Любая"
            /></label>
            <label
              >Занятий в неделю<input
                v-model="filter.sessions_per_week"
                type="number"
                min="1"
                max="7"
                placeholder="Любая частота"
            /></label>
            <label
              >Стоимость<select v-model="filter.price_type">
                <option value="">Любая</option>
                <option value="free">Бесплатные</option>
                <option value="paid">Платные</option>
              </select></label
            >
          </div>
          <details class="catalog-equipment">
            <summary>Оборудование</summary>
            <fieldset aria-label="Доступное оборудование">
              <p v-if="equipment.error.value" role="alert">{{ equipment.error.value }}</p>
              <label v-for="item in equipment.data.value || []" :key="item.id" class="check-label"
                ><input v-model="selectedEquipment" type="checkbox" :value="item.id" />{{
                  item.name
                }}</label
              ><label class="check-label"
                ><input v-model="equipmentFilter" type="checkbox" />Применить ограничение
                оборудования</label
              >
            </fieldset>
          </details>
          <div class="platform-actions">
            <button class="primary">Показать программы</button
            ><button type="button" @click="reset">Сбросить фильтры</button>
          </div>
        </form>
      </div>
      <section class="catalog-results" aria-label="Программы">
        <div class="catalog-sort">
          <label
            >Сортировка<select v-model="filter.sort" @change="page.load()">
              <option value="newest">Новые</option>
              <option value="price_asc">Сначала дешевле</option>
              <option value="price_desc">Сначала дороже</option>
            </select></label
          >
        </div>
        <p v-if="favorites.error.value" class="platform-error" role="alert">
          {{ favorites.error.value }}
        </p>
        <async-state
          :loading="page.loading.value && !page.items.value.length"
          :error="page.error.value"
          :empty="!page.items.value.length"
          @retry="page.load()"
          ><template #empty>Подходящих программ пока нет. Попробуйте изменить фильтры.</template>
          <div class="platform-grid catalog-grid">
            <program-card
              v-for="program in page.items.value"
              :key="program.id"
              :program="program"
              :saved="favorites.saved(program.id)"
              :saving="favorites.saving.value"
              @favorite="favorites.toggle"
            /></div
        ></async-state>
        <div v-if="page.nextCursor.value" class="platform-actions">
          <button :disabled="page.loading.value" @click="page.load(true)">Ещё программы</button>
        </div>
      </section>
    </div>
  </platform-layout>
</template>
<script setup>
import { referenceItems } from '@/api/referenceLists'
import { useViewLoad } from '@/composables/useViewLoad'
import { useProgramFavorites } from '@/composables/useProgramFavorites'
import { onMounted, onUnmounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import PlatformLayout from '@/components/platform/PlatformLayout.vue'
import AsyncState from '@/components/platform/AsyncState.vue'
import ProgramCard from '@/components/platform/ProgramCard.vue'
import { usePage, useRequest } from '@/composables/useAsync'
import { goalNames, levelNames } from '@/utils/platform'
const route = useRoute()
const narrowViewport = window.matchMedia('(max-width: 720px)')
const compact = ref(narrowViewport.matches)
const filtersExpanded = ref(false)
function syncViewport({ matches }) {
  compact.value = matches
}
onMounted(() => narrowViewport.addEventListener('change', syncViewport))
onUnmounted(() => narrowViewport.removeEventListener('change', syncViewport))
const favorites = useProgramFavorites('catalog')
const defaults = {
  goal: '',
  level: '',
  duration_weeks: '',
  sessions_per_week: '',
  price_type: '',
  sort: 'newest',
}
const filter = reactive({ ...defaults }),
  selectedEquipment = ref([]),
  equipmentFilter = ref(false)
const equipment = useRequest()
const page = usePage('/api/v2/catalog/programs', () => ({
  ...(route.query.trainer_id ? { trainer_id: route.query.trainer_id } : {}),
  ...Object.fromEntries(Object.entries(filter).filter(([, value]) => value !== '')),
  ...(equipmentFilter.value
    ? { equipment: selectedEquipment.value.length ? selectedEquipment.value : '' }
    : {}),
}))
async function applyFilters() {
  await page.load()
  if (!page.error.value) filtersExpanded.value = false
}
async function reset() {
  Object.assign(filter, defaults)
  selectedEquipment.value = []
  equipmentFilter.value = false
  await page.load()
}
useViewLoad(() => {
  page.load()
  equipment.run(async () => {
    return referenceItems('/api/v2/equipment')
  })
})
</script>

<style scoped>
.catalog-layout {
  display: grid;
  grid-template-columns: minmax(13rem, 19rem) minmax(0, 1fr);
  align-items: start;
  gap: clamp(1rem, 2.2vw, 1.65rem);
}
.catalog-filters {
  padding: clamp(1rem, 2vw, 1.5rem);
  margin: 0;
}
.catalog-filters h2 {
  font-size: 1.25rem;
}
.catalog-filters .catalog-filter-toggle {
  width: 100%;
  justify-content: flex-start;
  font-weight: 720;
}
.catalog-filters .catalog-filter-toggle span {
  margin-left: auto;
  font-size: 1.15rem;
}
.catalog-filter-toggle + form {
  margin-top: 0.75rem;
}
.catalog-filters .platform-fields {
  grid-template-columns: minmax(0, 1fr);
  margin-bottom: 0.8rem;
  gap: 0.75rem;
}
.catalog-filters .platform-actions {
  display: grid;
}
.catalog-equipment summary {
  min-height: 44px;
  cursor: pointer;
  align-content: center;
  font-weight: 600;
}
.catalog-equipment fieldset {
  border: 0;
  padding: 0;
  margin: 0;
}
.catalog-results {
  min-width: 0;
}
.catalog-sort {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 0.85rem;
}
.catalog-sort label {
  flex-direction: row;
  align-items: center;
}
.catalog-sort select {
  width: auto;
  max-width: 100%;
}
.catalog-grid {
  margin-top: 0;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
@media (max-width: 1060px) {
  .catalog-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 720px) {
  .catalog-layout {
    grid-template-columns: minmax(0, 1fr);
  }
  .catalog-filters .platform-fields {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .catalog-filters .platform-actions {
    display: flex;
  }
}
@media (max-width: 470px) {
  .catalog-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
