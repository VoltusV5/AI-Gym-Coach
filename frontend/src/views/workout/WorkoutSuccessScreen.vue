<template>
  <ion-page class="success-page">
    <app-header />
    <ion-content class="club-content">
      <div class="club-shell success-container">
        <div class="hero-section">
          <div class="success-icon-wrap">
            <ion-icon :icon="checkmarkCircleOutline" class="main-icon" aria-hidden="true" />
          </div>
          <h1 class="congrats-title">Тренировка завершена!</h1>
        </div>

        <div v-if="newAchievements.length > 0" class="achievements-section">
          <h2 class="section-title">Новые достижения</h2>
          <div class="ach-grid">
            <div v-for="ach in newAchievements" :key="ach.id" class="ach-card">
              <div class="ach-badge">{{ getAchEmoji(ach.title) }}</div>
              <div class="ach-info">
                <div class="ach-name">{{ formatAchTitle(ach.title) }}</div>
              </div>
            </div>
          </div>
        </div>

        <div v-if="planUpdates.length > 0" class="progress-section">
          <h2 class="section-title">Ваш прогресс (цели на следующую тренировку)</h2>
          <div class="updates-list">
            <div v-for="up in planUpdates" :key="up.exercise_id" class="update-card">
              <div class="exercise-name">{{ up.exercise_name }}</div>
              <div class="weight-progression">
                <span class="old-weight">{{ up.old_weight }} кг</span>
                <ion-icon :icon="arrowForwardOutline" class="arrow-icon" />
                <span class="new-weight">{{ up.new_weight }} кг</span>
              </div>
              <div class="delta-badge" :class="{ positive: up.new_weight > up.old_weight }">
                {{ up.new_weight > up.old_weight ? '+' : ''
                }}{{ (up.new_weight - up.old_weight).toFixed(1) }} кг
              </div>
            </div>
          </div>
        </div>

        <div v-if="highlights.length > 0" class="progress-section">
          <h2 class="section-title">Ваши достижения сегодня</h2>

          <div v-if="!showDetailedStats" class="highlights-preview">
            <div class="update-card highlight-main">
              <div class="exercise-name">{{ highlights[0].exercise_name }}</div>
              <div class="delta-badge positive" v-if="highlights[0].delta_percent > 0">
                +{{ highlights[0].delta_percent.toFixed(0) }}%
                {{ highlights[0].metric === 'max_weight_kg' ? 'в весе' : 'в объёме' }}
              </div>
              <div class="delta-badge" v-else>Зафиксировано</div>
            </div>
            <ion-button
              fill="clear"
              size="small"
              class="details-toggle-btn"
              @click="showDetailedStats = true"
            >
              Подробнее о прогрессе
            </ion-button>
          </div>

          <div v-else class="updates-list detailed-stats">
            <div v-for="h in highlights" :key="h.exercise_id + h.metric" class="update-card">
              <div class="stats-content">
                <div class="exercise-name">{{ h.exercise_name }}</div>
                <p class="stats-message">{{ formatHighlightMessage(h) }}</p>
                <div class="weight-progression">
                  <span class="old-weight">{{ h.previous }} {{ getUnit(h.metric) }}</span>
                  <ion-icon :icon="arrowForwardOutline" class="arrow-icon" />
                  <span class="new-weight">{{ h.current }} {{ getUnit(h.metric) }}</span>
                </div>
              </div>
              <div class="delta-badge positive">+{{ h.delta_percent.toFixed(0) }}%</div>
            </div>
            <ion-button
              fill="clear"
              size="small"
              class="details-toggle-btn"
              @click="showDetailedStats = false"
            >
              Свернуть
            </ion-button>
          </div>
        </div>

        <div class="footer-actions">
          <ion-button expand="block" mode="ios" class="sportik-footer-btn" @click="goHome">
            Вернуться на главную
          </ion-button>
        </div>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { IonPage, IonContent, IonIcon, IonButton } from '@ionic/vue'
import AppHeader from '@/components/navigation/AppHeader.vue'
import { checkmarkCircleOutline, arrowForwardOutline } from 'ionicons/icons'
import { readTab } from '@/utils/workoutV2'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const resultData = computed(() => {
  const saved = auth.accountId && readTab(`sportik-result-v1:${auth.accountId}`)
  if (saved) return saved
  try {
    return JSON.parse(route.query.result || '{}')
  } catch {
    return {}
  }
})

const planUpdates = computed(() => resultData.value.plan_updates || [])
const highlights = computed(() => resultData.value.session_highlights || [])
const newAchievements = computed(() => resultData.value.new_achievements || [])

const showDetailedStats = ref(false)

function getUnit(metric) {
  return metric === 'volume_kg' ? 'кг (объём)' : 'кг'
}

function formatHighlightMessage(h) {
  if (h.message_key === 'new_record') {
    return 'Первая фиксация результата в этом упражнении. Так держать!'
  }
  if (h.message_key === 'weight_pr') {
    const diff = (h.current - h.previous).toFixed(1)
    return `Новый максимум: +${diff} кг к прошлой тренировке!`
  }
  if (h.message_key === 'weight_up_percent') {
    return `Ваш прогресс повысился на ${h.delta_percent.toFixed(0)}%! Так держать!`
  }
  if (h.message_key === 'weight_maintained') {
    return 'Рабочий вес сохранен. Стабильность — залог успеха!'
  }
  if (h.metric === 'volume_kg') {
    return `Вы сделали больше объёма на ${h.delta_percent.toFixed(0)}%.`
  }
  return `Результат зафиксирован: ${h.current} ${getUnit(h.metric)}.`
}

function getAchEmoji(title) {
  const map = {
    first_workout: '🏆',
    five_workouts: '⭐',
    ten_workouts: '🌟',
    twenty_five_workouts: '👑',
    week_warrior: '🔥',
    consistent_month: '📅',
    comeback: '🔄',
    early_bird: '🌅',
    night_owl: '🦉',
    volume_session_5k: '💪',
    volume_session_10k: '🏋️',
    double_digit_sets: '🔢',
    profile_ready: '✅',
  }
  return map[title] || '🏅'
}

function formatAchTitle(title) {
  return title
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

function goHome() {
  router.replace('/home')
}
</script>

<style scoped>
.success-container {
  max-width: 65rem;
}
.hero-section,
.achievements-section,
.progress-section {
  background: var(--sportik-surface);
  border: 1px solid var(--sportik-border);
  border-radius: var(--sportik-radius-md);
  padding: clamp(1rem, 3vw, 1.8rem);
  margin-bottom: 1rem;
}
.hero-section {
  display: flex;
  align-items: center;
  gap: 0.9rem;
}
.success-icon-wrap {
  color: var(--sportik-success);
  font-size: 2.5rem;
  display: flex;
}
.congrats-title {
  margin: 0;
  font-size: clamp(1.6rem, 4vw, 2.8rem);
  font-weight: 750;
}
.section-title {
  margin: 0 0 0.8rem;
  font-size: 1.25rem;
  font-weight: 700;
}
.ach-grid,
.updates-list {
  display: grid;
  gap: 0.6rem;
}
.ach-card,
.update-card {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.6rem 1rem;
  padding: 0.65rem 0.9rem;
  border-radius: var(--sportik-radius-sm);
  background: var(--sportik-surface-soft);
  overflow-wrap: anywhere;
}
.ach-name,
.exercise-name {
  font-weight: 680;
}
.weight-progression {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}
.old-weight,
.stats-message {
  color: var(--sportik-text-muted);
}
.delta-badge {
  margin-left: auto;
  color: var(--sportik-text-soft);
  font-weight: 650;
}
.delta-badge.positive {
  color: var(--sportik-success);
}
.footer-actions {
  width: min(100%, 20rem);
}
</style>
