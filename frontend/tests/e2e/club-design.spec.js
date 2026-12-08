import { test, expect } from '@playwright/test'
import { ids, mockApi, pageOf, plan, program, profile } from './fixtures.js'

const programs = [
  { ...program, title: 'Силовая база' },
  { ...program, id: ids.second, title: 'Тренировки дома' },
  { ...program, id: ids.workout, goal: 'endurance', title: 'Первые 5 км' },
]

const metrics = {
  period: '28d',
  workout_count: 8,
  volume_kg: 12480,
  adherence: 0.8,
  streak_weeks: 3,
  start: '2026-11-01T00:00:00Z',
  end: '2026-11-29T00:00:00Z',
  time_zone: 'UTC',
  highlights: [],
}

async function setup(page) {
  let saved = false
  let failFavorite = false
  let failNutrition = false
  let state = 'workout_today'
  await mockApi(page, ({ method, url }) => {
    const path = url.pathname
    if (path === '/api/v2/dashboard') {
      const blocks = [
        {
          type: 'today_workout',
          status: 'ready',
          data: {
            title: 'Силовая на всё тело',
            message: 'На сегодня запланирована тренировка.',
            plan_id: ids.plan,
            plan_day_id: ids.day,
          },
          action: { route: `/training/${ids.plan}` },
        },
        { type: 'recent_progress', status: 'ready', data: metrics },
        {
          type: 'ai_message',
          status: 'ready',
          data: { message: 'Помогу разобраться с техникой.' },
        },
        {
          type: 'recommendation',
          status: 'ready',
          data: { items: programs.map((item) => ({ program_id: item.id, program: item })) },
        },
        {
          type: 'followed_trainers',
          status: 'ready',
          data: {
            items: [
              { program_id: ids.program, title: 'Сильная спина', display_name: 'Тестовый тренер' },
            ],
          },
        },
      ]
      if (state === 'just_completed')
        blocks.unshift({
          type: 'recent_progress',
          status: 'ready',
          data: { metrics },
          action: { route: '/progress' },
        })
      if (state === 'new_user') blocks[0].data = null
      return [200, { state, blocks }]
    }
    if (path === '/api/v2/catalog/programs') return [200, pageOf(programs)]
    if (path === `/api/v2/catalog/programs/${ids.program}`)
      return [
        200,
        { ...programs[0], description: 'Первые силовые тренировки.', access: 'preview', days: [] },
      ]
    if (path === '/api/v2/me/favorites') return [200, pageOf(saved ? [programs[0]] : [])]
    if (path === `/api/v2/me/favorites/${ids.program}`) {
      if (failFavorite) return [503, { message: 'Попробуйте ещё раз' }]
      saved = method === 'PUT'
      return [200, {}]
    }
    if (path === '/api/v2/me/profile') return [200, profile]
    if (path === `/api/v2/me/plans/${ids.plan}`) return [200, plan]
    if (path === '/api/v2/me/plans') return [200, pageOf([plan])]
    if (path === '/api/v2/progress')
      return [200, { ...metrics, period: url.searchParams.get('period') }]
    if (path === '/api/v2/workouts/complete')
      return [
        201,
        { metrics: { volume_kg: 200, working_sets: 3, duration_sec: 600 }, highlights: [] },
      ]
    if (path === '/api/v2/workouts' || path === '/api/v2/progress/summaries')
      return [200, pageOf([])]
    if (path === '/api/v2/trainer/profile' || path === '/api/v2/trainers/5')
      return [
        200,
        {
          id: 5,
          display_name: 'Тестовый тренер',
          verified: true,
          specializations: [],
          experience_years: 5,
        },
      ]
    if (path === '/api/v2/notifications' || path === '/api/v2/me/trainers') return [200, pageOf([])]
    if (path === '/api/v2/trainer/verification') return [404, { message: 'Нет заявки' }]
    if (path.startsWith('/api/v1/nutrition/')) {
      if (failNutrition) return [503, { message: 'Попробуйте ещё раз' }]
      if (path.endsWith('/entries') || path.endsWith('/favorites')) return [200, pageOf([])]
      if (path.endsWith('/dashboard'))
        return [200, { today: { calories: 625 }, goal: { calories: 2200 } }]
      return [200, {}]
    }
    if (path === '/api/v1/ai_chat/history') return [200, []]
    if (path === '/api/v2/events') return [202, {}]
  })
  return {
    setState(value) {
      state = value
    },
    setFavoriteFailure(value) {
      failFavorite = value
    },
    setNutritionFailure(value) {
      failNutrition = value
    },
  }
}

test('главная меняет основное действие и сохраняет одну навигацию', async ({ page }) => {
  const fixtures = await setup(page)
  await page.goto('/home')
  await expect(page.getByRole('heading', { name: 'Силовая на всё тело' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Разделы приложения' })).toHaveCount(1)
  await expect(page.getByRole('link', { name: 'Каталог', exact: true })).toHaveCount(1)
  await expect(page.getByRole('link', { name: 'Начать тренировку' })).toHaveAttribute(
    'href',
    `/training/${ids.plan}?day=${ids.day}`,
  )
  await expect(page.getByText('8 тренировок')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Открыть чат' })).toHaveAttribute('href', '/ai-chat')
  await expect(page.getByRole('link', { name: /Сильная спина/ })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Вся подборка' })).toHaveAttribute(
    'href',
    '/recommendations',
  )

  await page.getByRole('link', { name: 'Начать тренировку' }).click()
  await expect(page.getByRole('button', { name: 'Добавить подход' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Выберите тренировочный день' })).toHaveCount(0)
  await page.reload()
  await page.getByRole('button', { name: 'Завершить и сохранить тренировку' }).click()
  await expect(page.getByRole('heading', { name: 'Тренировка сохранена' })).toBeVisible()
  await page.getByRole('button', { name: 'Начать следующее занятие' }).click()
  await expect(page.getByRole('heading', { name: 'Выберите тренировочный день' })).toBeVisible()
  await page.goto('/home')

  for (const [state, expected] of [
    ['rest_day', 'Открыть мой план'],
    ['inactive', 'Открыть мой план'],
    ['just_completed', 'Посмотреть результат'],
    ['new_user', 'Настроить профиль'],
  ]) {
    fixtures.setState(state)
    await page.reload()
    await expect(page.getByRole('link', { name: expected, exact: true })).toBeVisible()
  }
})

test('избранное в каталоге меняется только после подтверждения API', async ({ page }) => {
  const fixtures = await setup(page)
  await page.goto('/catalog')
  const favorite = page.getByRole('button', { name: 'Избранное: Силовая база' })
  await expect(favorite).toHaveAttribute('aria-pressed', 'false')
  await favorite.click()
  await expect(favorite).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(favorite).toHaveAttribute('aria-pressed', 'true')
  fixtures.setFavoriteFailure(true)
  await favorite.click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(favorite).toHaveAttribute('aria-pressed', 'true')
  fixtures.setFavoriteFailure(false)
  await favorite.click()
  await expect(favorite).toHaveAttribute('aria-pressed', 'false')
})

test('ключевые экраны и мобильное меню помещаются в ширину экрана', async ({ page }, testInfo) => {
  await setup(page)
  if (testInfo.project.name === 'desktop') await page.setViewportSize({ width: 1440, height: 1040 })
  const screens = [
    ['/home', 'Силовая на всё тело'],
    ['/catalog', 'Каталог программ'],
    [`/programs/${ids.program}`, 'Силовая база'],
    ['/plans', 'Мои планы'],
    [`/training/${ids.plan}`, 'Выберите тренировочный день'],
    ['/progress', 'Ваш прогресс'],
    ['/nutrition', 'Питание'],
    ['/ai-chat', 'AI-тренер'],
    ['/trainer', 'Кабинет тренера'],
    ['/admin', 'Управление платформой'],
  ]
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  for (const [index, [route, heading]] of screens.entries()) {
    await page.goto(route)
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
    if (route === '/nutrition')
      await expect(page.getByRole('heading', { name: 'Сводка за сегодня' })).toBeVisible()
    if (route.startsWith('/training/')) {
      await page.getByRole('button', { name: 'Силовая', exact: true }).click()
      await expect(page.getByRole('button', { name: 'Добавить подход' })).toBeVisible()
    }
    const root = page.locator('ion-router-outlet > .ion-page:visible')
    await expect(root).toHaveCount(1)
    const overflow = await root.evaluate((el) => {
      const viewport = document.documentElement.clientWidth
      return [...el.querySelectorAll('nav, main, h1, h2, button, input, select, img')]
        .filter((node) => {
          const box = node.getBoundingClientRect()
          return box.width && (box.left < -1 || box.right > viewport + 1)
        })
        .map((node) => node.getAttribute('aria-label') || node.textContent?.trim() || node.tagName)
    })
    expect(overflow, route).toEqual([])
    await page.screenshot({
      path: testInfo.outputPath(`club-${index}.png`),
      animations: 'disabled',
    })
  }
  expect(errors).toEqual([])
})

test('отмена выхода из аккаунта сохраняет правки в редакторе', async ({ page }) => {
  await setup(page)
  await page.goto(`/plans/${ids.plan}/edit`)
  const title = page.getByLabel('Название плана', { exact: true })
  await title.fill('Несохранённое название')
  await page.getByLabel('Меню профиля', { exact: true }).click()
  page.once('dialog', (dialog) => dialog.dismiss())
  await page.getByRole('button', { name: 'Выйти', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/plans/${ids.plan}/edit$`))
  await expect(title).toHaveValue('Несохранённое название')
  await page.getByLabel('Меню профиля', { exact: true }).click()
  await expect(page.getByRole('button', { name: 'Выйти', exact: true })).toBeVisible()
})

test('питание показывает ошибку загрузки и восстанавливается после повтора', async ({ page }) => {
  const fixtures = await setup(page)
  fixtures.setNutritionFailure(true)
  await page.goto('/nutrition')
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Сводка за сегодня' })).toHaveCount(0)
  fixtures.setNutritionFailure(false)
  await page.getByRole('button', { name: 'Повторить' }).click()
  await expect(page.getByRole('heading', { name: 'Сводка за сегодня' })).toBeVisible()
})

test('с клавиатуры можно пропустить меню и открыть главную с неизвестного адреса', async ({
  page,
}) => {
  await setup(page)
  await page.goto('/неизвестный-раздел')
  await expect(page.getByRole('heading', { name: 'Страница не найдена' })).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'К содержанию' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toHaveCount(1)
  await expect(page.getByRole('main')).toBeFocused()
  await page.keyboard.press('Tab')
  const home = page.getByRole('link', { name: 'На главную' })
  await expect(home).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Силовая на всё тело' })).toBeVisible()
})

test('на узком экране можно создать блюдо и сохранить порцию один раз', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  let entry
  let writes = 0
  let dishes = 0
  await mockApi(page, ({ method, url, request }) => {
    const path = url.pathname
    if (path === '/api/v1/nutrition/dishes' && method === 'POST') {
      dishes++
      return [201, { id: 8, ...request.postDataJSON() }]
    }
    if (path === '/api/v1/nutrition/entries' && method === 'POST') {
      writes++
      entry = { id: 1, ...request.postDataJSON() }
      return [201, entry]
    }
    if (path === '/api/v1/nutrition/entries')
      return entry ? [503, { message: 'Не удалось обновить дневник' }] : [200, pageOf([])]
    if (path.startsWith('/api/v1/nutrition/')) return [200, pageOf([])]
  })
  await page.goto('/nutrition/add-meal')
  await page.getByRole('button', { name: 'Добавить новое блюдо' }).click()
  await page.getByRole('textbox', { name: 'Название блюда' }).fill('Овсяная каша')
  await page.getByRole('textbox', { name: 'Съедено, грамм' }).fill('125,5')
  await page.getByRole('textbox', { name: 'Белки на 100г' }).fill('7,5')
  await page.getByRole('textbox', { name: 'Калории на 100г' }).fill('200,5')
  await page.getByRole('button', { name: 'Добавить приём пищи', exact: true }).click()
  await expect(page.getByText('Приём пищи добавлен')).toBeVisible()
  expect(entry).toMatchObject({
    title: 'Овсяная каша',
    grams: 125.5,
    protein_g: 7.5,
    calories: 200.5,
  })
  expect(entry).not.toHaveProperty('dish_id')
  expect(writes).toBe(1)
  expect(dishes).toBe(0)
  for (const locator of [
    page.getByRole('button', { name: 'Выбрать блюдо' }),
    page.getByRole('textbox', { name: 'Съедено, грамм' }),
  ]) {
    const box = await locator.boundingBox()
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(320)
  }
})

test('прямая ссылка загружает заметку со следующей страницы и защищает правки', async ({
  page,
}) => {
  await mockApi(page, ({ method, url }) => {
    if (method !== 'GET' || url.pathname !== '/api/v1/notes') return
    if (url.searchParams.get('offset') === '0')
      return [200, { total: 2, items: [{ id: 1, title: 'Другая запись' }] }]
    return [200, { total: 2, items: [{ id: 5, title: 'Итоги', body: 'Исходный текст' }] }]
  })
  await page.goto('/notes/5')
  const body = page.getByLabel('Текст', { exact: true })
  await expect(body).toHaveValue('Исходный текст')
  await body.fill('Завершить запись после тренировки')
  page.once('dialog', (dialog) => dialog.dismiss())
  await page.getByRole('link', { name: /назад/i }).click()
  await expect(page).toHaveURL(/\/notes\/5$/)
  await expect(body).toHaveValue('Завершить запись после тренировки')
})

test('несуществующая заметка открывается без пустой формы', async ({ page }) => {
  await mockApi(page, ({ url }) => {
    if (url.pathname === '/api/v1/notes') return [200, { total: 0, items: [] }]
  })
  await page.goto('/notes/9001')
  await expect(page.getByText('Запись не найдена. Откройте заметку из списка.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Сохранить', exact: true })).toHaveCount(0)
})
