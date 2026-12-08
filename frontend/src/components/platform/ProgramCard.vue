<template>
  <article ref="card" class="platform-card program-card">
    <div class="program-media">
      <img
        :src="programCover(program)"
        alt=""
        width="768"
        height="512"
        loading="lazy"
        decoding="async"
      />
      <button
        v-if="saved !== null"
        type="button"
        class="program-heart"
        :disabled="saving"
        :aria-pressed="saved"
        :aria-label="`Избранное: ${program.title}`"
        :title="saved ? 'Убрать из избранного' : 'Добавить в избранное'"
        @click="$emit('favorite', program.id)"
      >
        <ion-icon :icon="saved ? heart : heartOutline" aria-hidden="true" />
      </button>
    </div>
    <div class="program-card-body">
      <h2 class="program-title">
        <router-link :to="`/programs/${program.id}`">{{ program.title }}</router-link>
      </h2>
      <p class="platform-muted program-summary">
        {{ program.duration_weeks }} нед. · {{ levelNames[program.level] || program.level }}
      </p>
      <p class="program-price">
        {{ program.price_minor === 0 ? 'Бесплатно' : money(program.price_minor, program.currency) }}
      </p>
      <p v-if="!compact && program.trainer" class="program-byline">
        <router-link :to="`/trainers/${program.trainer.id}`">{{
          program.trainer.display_name
        }}</router-link>
        <span
          v-if="program.trainer.verified"
          title="Проверенный тренер"
          aria-label="Проверенный тренер"
        >
          ✓</span
        >
      </p>
      <p v-if="!compact && program.rating != null" class="platform-muted program-byline">
        Оценка {{ program.rating.toFixed(1) }} · отзывов {{ program.review_count }}
      </p>
      <slot />
    </div>
  </article>
</template>

<script setup>
import { ref, onMounted, onScopeDispose } from 'vue'
import { IonIcon } from '@ionic/vue'
import { heart, heartOutline } from 'ionicons/icons'
import { sendProgramEvent } from '@/utils/events'
import { money, levelNames } from '@/utils/platform'
import { programCover } from '@/utils/programCover'

const props = defineProps({
  program: { type: Object, required: true },
  surface: { type: String, default: 'catalog' },
  compact: Boolean,
  saving: Boolean,
  saved: { type: Boolean, default: null },
})
defineEmits(['favorite'])

const card = ref(null)
let observer
onMounted(() => {
  if (!props.surface || !card.value || !('IntersectionObserver' in window)) return
  observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        sendProgramEvent('impression', props.program.id, props.surface)
        observer.disconnect()
      }
    },
    { threshold: 0.5 },
  )
  observer.observe(card.value)
})
onScopeDispose(() => observer?.disconnect())
</script>

<style scoped>
.platform-card.program-card {
  padding: 0;
  overflow: hidden;
}
.program-media {
  position: relative;
  aspect-ratio: 1.65;
  background: var(--sportik-surface-soft);
}
.program-media img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.program-media .program-heart {
  position: absolute;
  inset: 0.55rem 0.55rem auto auto;
  width: 44px;
  min-height: 44px;
  padding: 0;
  border-radius: 50%;
  color: var(--sportik-brand);
  background: var(--sportik-surface);
}
.program-heart ion-icon {
  font-size: 1.35rem;
}
.program-card-body {
  display: grid;
  gap: 0.34rem;
  padding: 0.9rem clamp(0.8rem, 2vw, 1.15rem) 1rem;
}
.program-card-body > :is(h2, p) {
  margin: 0;
}
.program-card h2 {
  font-size: clamp(1.05rem, 1.7vw, 1.25rem);
}
.program-summary,
.program-byline {
  font-size: 0.86rem;
}
.program-card .program-price {
  font-size: 1.12rem;
  font-weight: 750;
  color: var(--sportik-price);
}
.program-card-body > :deep(button) {
  justify-self: start;
  margin-top: 0.55rem;
}
</style>
