<template>
  <p v-if="favorites.error.value" class="platform-error" role="alert">
    {{ favorites.error.value }}
  </p>
  <div ref="container" class="platform-grid recommendation-grid">
    <article v-for="item in items" :key="item.program_id" class="recommendation-item">
      <program-card
        :program="item.program"
        surface=""
        :compact="compact"
        :saved="favorites.saved(item.program_id)"
        :saving="favorites.saving.value"
        @favorite="favorites.toggle"
        @click.capture="recordClick($event, item.program_id)"
      />
      <p v-if="!compact" class="platform-muted">{{ item.explanation }}</p>
    </article>
  </div>
  <p v-if="!compact" class="ranking-note">
    Порядок отражает соответствие программе, а не прогноз результата.
  </p>
</template>
<script setup>
import { ref, watch, nextTick, onScopeDispose } from 'vue'
import { sendProgramEvent } from '@/utils/events'
import { useProgramFavorites } from '@/composables/useProgramFavorites'
import ProgramCard from '@/components/platform/ProgramCard.vue'
const props = defineProps({
  items: { type: Array, required: true },
  requestId: { type: String, default: '' },
  compact: Boolean,
})
const container = ref(null)
const favorites = useProgramFavorites('recommendations')
let alive = true
let observer
const seen = new Set()
watch(
  () => props.items,
  async () => {
    await nextTick()
    if (!alive || !('IntersectionObserver' in window)) return
    observer?.disconnect()
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          const id = entry.target.dataset.programId
          if (!seen.has(id)) {
            seen.add(id)
            sendProgramEvent('impression', id, 'recommendations', props.requestId)
          }
          observer.unobserve(entry.target)
        }
      },
      { threshold: 0.5 },
    )
    container.value?.querySelectorAll('.recommendation-item').forEach((element, index) => {
      if (!props.items[index]) return
      element.dataset.programId = props.items[index].program_id
      observer.observe(element)
    })
  },
  { immediate: true },
)
function recordClick(event, id) {
  if (event.target.closest('a'))
    sendProgramEvent('recommendation_click', id, 'recommendations', props.requestId)
}
onScopeDispose(() => {
  alive = false
  observer?.disconnect()
})
</script>
<style scoped>
.ranking-note {
  font-size: 0.78rem;
  color: var(--sportik-text-muted);
}
</style>
