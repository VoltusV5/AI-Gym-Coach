<template>
  <ion-header class="club-header ion-no-border">
    <ion-toolbar>
      <div class="club-header-inner">
        <a
          ref="skipLink"
          :href="`#${contentId}`"
          class="club-skip-link"
          @click.prevent="skipToContent"
          >К содержанию</a
        >
        <router-link :to="minimal ? '/' : '/home'" class="club-brand">
          <span class="club-mark" aria-hidden="true"></span>
          Спортик
        </router-link>

        <nav v-if="!minimal" class="club-nav" aria-label="Разделы приложения">
          <router-link
            v-for="item in sections"
            :key="item.to"
            :to="item.to"
            :class="{ 'club-nav-active': item.matches.test(route.path) }"
            :aria-current="item.matches.test(route.path) ? 'page' : undefined"
            >{{ item.label }}</router-link
          >
        </nav>

        <div v-if="!minimal" class="club-utilities">
          <template v-if="auth.isRegistered">
            <router-link
              to="/notifications"
              class="club-icon-link"
              aria-label="Уведомления"
              title="Уведомления"
            >
              <ion-icon :icon="notificationsOutline" aria-hidden="true" />
            </router-link>
            <router-link
              to="/favorites"
              class="club-icon-link"
              aria-label="Избранное"
              title="Избранное"
            >
              <ion-icon :icon="heartOutline" aria-hidden="true" />
            </router-link>
          </template>
          <router-link
            v-else-if="!['Login', 'PlatformLogin'].includes(route.name)"
            :to="{ path: '/login', query: { redirect: route.fullPath } }"
            class="club-login"
            >Вход</router-link
          >

          <details ref="menu" class="club-account" @keydown.esc.stop="escapeMenu">
            <summary
              ref="menuButton"
              class="club-icon-link club-profile"
              aria-label="Меню профиля"
              title="Меню профиля"
            >
              <ion-icon :icon="personOutline" aria-hidden="true" />
            </summary>
            <nav class="club-account-links" aria-label="Профиль и дополнительные разделы">
              <router-link
                v-for="item in accountLinks"
                :key="item.to"
                :to="item.to"
                @click="closeMenu"
                >{{ item.label }}</router-link
              >
              <button v-if="auth.isRegistered" type="button" @click="logout">Выйти</button>
            </nav>
          </details>
        </div>
      </div>
    </ion-toolbar>
  </ion-header>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, useId, watch } from 'vue'
import { IonHeader, IonToolbar, IonIcon } from '@ionic/vue'
import { heartOutline, notificationsOutline, personOutline } from 'ionicons/icons'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

defineProps({ minimal: Boolean })

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const skipLink = ref(null)
const contentId = useId()
let content
const menu = ref(null)
const menuButton = ref(null)

const sections = [
  { to: '/home', label: 'Сегодня', matches: /^\/home$/ },
  {
    to: '/catalog',
    label: 'Каталог',
    matches: /^\/(?:catalog|marketplace|programs|recommendations)(?:\/|$)/,
  },
  {
    to: '/plans',
    label: 'Мои планы',
    matches:
      /^\/(?:plans|v2\/plans|training|workout(?!\/success)|previous-plan|workout-tools)(?:\/|$)/,
  },
  {
    to: '/progress',
    label: 'Прогресс',
    matches: /^\/(?:progress|v2\/progress|workouts|workout\/success)(?:\/|$)/,
  },
  { to: '/nutrition', label: 'Питание', matches: /^\/nutrition(?:\/|$)/ },
]

const accountLinks = computed(() => [
  { to: '/profile', label: 'Мой профиль' },
  { to: '/settings', label: 'Настройки и достижения' },
  { to: '/ai-chat', label: 'AI-тренер' },
  { to: '/notes', label: 'Заметки' },
  { to: '/previous-plan', label: 'Прежний план' },
  ...(auth.isRegistered
    ? [
        { to: '/orders', label: 'Покупки' },
        { to: '/trainers', label: 'Мои тренеры' },
        { to: '/saved-shares', label: 'Сохранённые ссылки' },
      ]
    : []),
  ...(auth.roles.includes('trainer') ? [{ to: '/trainer', label: 'Кабинет тренера' }] : []),
  ...(auth.roles.includes('admin') ? [{ to: '/admin', label: 'Управление платформой' }] : []),
])

function closeMenu() {
  if (menu.value) menu.value.open = false
}

function escapeMenu() {
  if (!menu.value?.open) return
  closeMenu()
  menuButton.value?.focus()
}

function closeOutside(event) {
  if (menu.value?.open && !menu.value.contains(event.target)) closeMenu()
}

watch(() => route.fullPath, closeMenu)
onMounted(() => {
  content = skipLink.value?.closest('.ion-page')?.querySelector('ion-content')
  if (content) {
    content.id = contentId
    content.tabIndex = -1
  }
  document.addEventListener('pointerdown', closeOutside)
})

function skipToContent() {
  content?.focus()
}
onUnmounted(() => document.removeEventListener('pointerdown', closeOutside))

async function logout() {
  closeMenu()
  if (route.path !== '/login' && (await router.replace('/login'))) return
  await auth.logout()
}
</script>
