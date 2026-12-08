<template>
  <onboarding-layout
    question="Твоя цель"
    :progress="62"
    :disabled="!goal"
    :loading="isSubmitting"
    :error="submitError"
    :status="submitStatus"
    @next="submit"
  >
    <div class="options-list">
      <ion-radio-group aria-label="Цель тренировки" v-model="goal">
        <ion-item
          v-for="item in goals"
          :key="item.value"
          lines="none"
          class="option-card"
          :class="{ 'option-card--checked': goal === item.value }"
        >
          <ion-radio :value="item.value" justify="space-between" label-placement="end">
            {{ item.label }}
          </ion-radio>
        </ion-item>
      </ion-radio-group>
    </div>
  </onboarding-layout>
</template>

<script setup>
import { ref } from 'vue'
import { IonRadioGroup, IonItem, IonRadio } from '@ionic/vue'
import OnboardingLayout from '@/components/layout/OnboardingLayout.vue'
import { apiStatus, errorText } from '@/api/v2'
import { useAuthStore } from '@/stores/auth'
import { useRouter } from 'vue-router'

const authStore = useAuthStore()
const router = useRouter()

const goal = ref(authStore.profile?.goal || null)
const isSubmitting = ref(false)
const submitError = ref('')
const submitStatus = ref(0)

const goals = [
  { value: 'Сбросить вес', label: 'Скинуть вес' },
  { value: 'Сжечь жир', label: 'Сжечь жир' },
  { value: 'Набрать мышцы', label: 'Набрать мышцы' },
  { value: 'Набрать мышцы и сжечь жир', label: 'Набрать мышцы и сжечь жир' }
]

/** Save this questionnaire step once and leave the input intact on errors. */
const submit = async () => {
  if (isSubmitting.value || !goal.value) return

  isSubmitting.value = true
  submitError.value = ''
  submitStatus.value = 0
  try {
    await authStore.updateProfile({ goal: goal.value })
    router.push('/fitness-level')
  } catch (error) {
    submitStatus.value = apiStatus(error)
    submitError.value = errorText(error)
  } finally {
    isSubmitting.value = false
  }
}
</script>

<style scoped>
.options-list {
  min-width: 0;
  background: transparent;
  padding: 0;
}

.option-card {
  --background: var(--sportik-surface);
  --border-radius: var(--sportik-radius-lg);
  margin-bottom: 12px;
  --padding-start: 16px;
  --padding-end: 12px;
  box-shadow: var(--sportik-shadow-md);
  border: 1px solid var(--sportik-border);
}

.option-card--checked {
  border-color: color-mix(in srgb, var(--sportik-brand) 70%, transparent);
  --background: color-mix(in srgb, var(--sportik-brand) 8%, var(--sportik-surface));
}

ion-radio {
  min-width: 0;
  width: 100%;
  font-weight: 600;
  white-space: normal;
  overflow-wrap: anywhere;
  font-size: 1.05rem;
}
</style>