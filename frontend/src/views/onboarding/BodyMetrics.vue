<template>
  <onboarding-layout
    question="Рост и вес"
    :progress="12"
    :disabled="!canSubmit"
    :loading="isSubmitting"
    :error="submitError"
    :status="submitStatus"
    @next="submit"
  >
    <p class="hint">Укажите рост в сантиметрах и вес в килограммах.</p>
    <div class="metrics-row">
      <div class="metric-card">
        <label class="metric-label" for="onb-height">Рост <span class="club-visually-hidden">в сантиметрах</span></label>
        <div class="metric-field">
          <input
            id="onb-height"
            v-model="heightStr"
            class="metric-input metric-input-native"
            type="number"
            inputmode="numeric"
            placeholder="180"
            min="1"
            step="1"
            autocomplete="off"
          />
          <span class="metric-unit" aria-hidden="true">см</span>
        </div>
      </div>
      <div class="metric-card">
        <label class="metric-label" for="onb-weight">Вес <span class="club-visually-hidden">в килограммах</span></label>
        <div class="metric-field">
          <input
            id="onb-weight"
            v-model="weightStr"
            class="metric-input metric-input-native"
            type="number"
            inputmode="decimal"
            placeholder="75"
            min="1"
            step="0.1"
            autocomplete="off"
          />
          <span class="metric-unit" aria-hidden="true">кг</span>
        </div>
      </div>
    </div>
  </onboarding-layout>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import OnboardingLayout from '@/components/layout/OnboardingLayout.vue'
import { apiStatus, errorText } from '@/api/v2'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
const router = useRouter()
const route = useRoute()

function initialStr(n) {
  return n != null && n !== '' && Number(n) > 0 ? String(n) : ''
}

const heightStr = ref(initialStr(authStore.profile?.height_cm))
const weightStr = ref(initialStr(authStore.profile?.weight_kg))
const isSubmitting = ref(false)
const submitError = ref('')
const submitStatus = ref(0)
const canSubmit = computed(() => {
  const hn = Number(String(heightStr.value).replace(',', '.'))
  const wn = Number(String(weightStr.value).replace(',', '.'))
  return Number.isFinite(hn) && Number.isFinite(wn) && hn > 0 && wn > 0
})

/** Save this questionnaire step once and leave the input intact on errors. */
const submit = async () => {
  if (!canSubmit.value || isSubmitting.value) return

  isSubmitting.value = true
  submitError.value = ''
  submitStatus.value = 0
  try {
    const height_cm = Math.round(Number(String(heightStr.value).replace(',', '.')))
    const weight_kg = Math.round(Number(String(weightStr.value).replace(',', '.')))
    await authStore.updateProfile({ height_cm, weight_kg })

    if (route.query.regenerate === '1') {
      await router.push('/plan-generating')
    } else {
      await router.push('/gender')
    }
  } catch (error) {
    submitStatus.value = apiStatus(error)
    submitError.value = errorText(error)
  } finally {
    isSubmitting.value = false
  }
}
</script>

<style scoped>
.hint {
  font-size: 1rem;
  color: var(--sportik-text-muted);
  text-align: center;
  margin: 0 0 1.5rem;
  line-height: 1.4;
}

.metrics-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
  width: 100%;
}

.metric-card {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.metric-label {
  font-weight: 600;
  font-size: 1.25rem;
  color: var(--sportik-text);
  text-align: center;
}

.metric-field {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: var(--sportik-surface);
  border: 1px solid var(--sportik-border);
  border-radius: var(--sportik-radius-lg);
  padding: 8px 12px;
  box-shadow: var(--sportik-shadow-md);
}

.metric-input {
  font-weight: 600;
  font-size: 1.75rem;
  text-align: center;
}

.metric-input-native {
  flex: 1;
  width: 0;
  min-height: 36px;
  min-width: 0;
  border: none;
  background: transparent;
  color: var(--sportik-text);
  font: inherit;
  appearance: textfield;
}

.metric-input-native::-webkit-outer-spin-button,
.metric-input-native::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.metric-unit {
  font-weight: 500;
  color: var(--sportik-text-muted);
  font-size: 1rem;
  align-self: center;
  margin-right: 4px;
}

@media (max-width: 380px) {
  .metrics-row {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>