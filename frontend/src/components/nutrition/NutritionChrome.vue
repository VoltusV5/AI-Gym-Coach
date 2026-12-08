<template>
  <ion-page>
    <app-header />
    <ion-content class="club-content">
      <div class="club-shell nutrition-shell">
        <button v-if="showBack" type="button" class="feature-back nutrition-back" @click="goBack">
          ‹ Назад
        </button>
        <div class="feature-hero feature">
          <div>
            <h1>{{ title }}</h1>
            <p v-if="subtitle" class="feature-subtitle">{{ subtitle }}</p>
          </div>
        </div>
        <slot />
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup>
import { IonPage, IonContent, useIonRouter } from '@ionic/vue'
import { useRouter } from 'vue-router'
import AppHeader from '@/components/navigation/AppHeader.vue'

defineProps({
  title: { type: String, default: 'Питание' },
  subtitle: { type: String, default: '' },
  showBack: Boolean,
})

const router = useRouter()
const ionRouter = useIonRouter()

function goBack() {
  if (ionRouter.canGoBack()) router.back()
  else router.replace('/nutrition')
}
</script>

<style scoped>
.nutrition-shell {
  max-width: 76rem;
}
.nutrition-back {
  padding: 0;
  background: transparent;
  cursor: pointer;
}
</style>
