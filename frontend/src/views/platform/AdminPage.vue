<template>
  <platform-layout
    title="Управление платформой"
    subtitle="Работа с пользователями, публикациями и финансовым учётом."
  >
    <section v-for="group in groups" :key="group.title" class="admin-section">
      <h2>{{ group.title }}</h2>
      <div class="platform-grid">
        <router-link
          v-for="item in group.items"
          :key="item.to"
          :to="item.to"
          class="platform-card admin-card"
        >
          <h3>{{ item.title }}</h3>
          <p class="platform-muted">{{ item.description }}</p>
        </router-link>
      </div>
    </section>
  </platform-layout>
</template>
<script setup>
import PlatformLayout from '@/components/platform/PlatformLayout.vue'
const management = [
  { to: '/admin/users', title: 'Пользователи', description: 'Роли, блокировки и поиск.' },
  {
    to: '/admin/verifications',
    title: 'Тренеры',
    description: 'Заявки на подтверждение квалификации.',
  },
  { to: '/admin/programs', title: 'Программы', description: 'Содержание и решения о публикации.' },
  { to: '/admin/exercises', title: 'Упражнения', description: 'Редактирование справочника.' },
  { to: '/admin/categories', title: 'Категории', description: 'Категории программ.' },
  { to: '/admin/reviews', title: 'Отзывы', description: 'Видимость отзывов и оценки.' },
  { to: '/admin/reports', title: 'Жалобы', description: 'Очередь обращений и решения.' },
]
const finance = [
  { to: '/admin/orders', title: 'Заказы', description: 'Подтверждённые покупки и возвраты.' },
  {
    to: '/admin/finance',
    title: 'Выплаты и комиссия',
    description: 'Учёт доходов и тестовых выплат.',
  },
  {
    to: '/admin/analytics',
    title: 'Аналитика',
    description: 'Активность, продажи и популярность.',
  },
]
const groups = [
  { title: 'Пользователи и контент', items: management },
  { title: 'Финансы и аналитика', items: finance },
]
</script>

<style scoped>
.admin-section {
  margin-bottom: 1.75rem;
}
.admin-section > h2 {
  margin-bottom: 0.75rem;
  font-size: 1.28rem;
  font-weight: 720;
}
.admin-section .platform-grid {
  margin-top: 0;
}
.admin-section .admin-card {
  display: block;
  color: var(--sportik-text);
  text-decoration: none;
}
.admin-card p {
  margin: 0;
}
.admin-card:hover {
  border-color: var(--sportik-brand);
}
.admin-card:hover h3 {
  text-decoration: underline;
}
</style>
