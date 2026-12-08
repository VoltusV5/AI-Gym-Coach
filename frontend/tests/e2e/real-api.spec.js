import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
const fixture = process.env.SPORTIK_FIXTURE_FILE
  ? JSON.parse(readFileSync(process.env.SPORTIK_FIXTURE_FILE, 'utf8'))
  : null
async function settled(page) {
  await expect(page.locator('ion-router-outlet > .ion-page:visible')).toHaveCount(1)
}
async function navigate(page, action) {
  const transition = page
    .locator('ion-router-outlet')
    .evaluate(
      (outlet) =>
        new Promise((resolve) =>
          outlet.addEventListener('ionNavDidChange', () => resolve(), { once: true }),
        ),
    )
  await Promise.all([transition, action()])
  await settled(page)
}
test.beforeEach(async ({ page }) => {
  test.skip(!fixture, 'Run from the isolated Go integration harness')
  await page.addInitScript((token) => {
    if (!localStorage.getItem('auth_token')) localStorage.setItem('auth_token', token)
  }, fixture.token)
})
test('dashboard and compatible programs use actual server data', async ({ page }) => {
  await page.goto('/home')
  await expect(page.getByRole('heading', { name: 'Ваш прогресс', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Программы для вас', exact: true })).toBeVisible()
  await settled(page)
  await page.screenshot({ path: test.info().outputPath('dashboard.png'), fullPage: true })
  await page.getByRole('link', { name: 'Вся подборка', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Программы под ваши условия' })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})
test('personal plan, workout and progress persist through the Go API', async ({ page }) => {
  const title = `Браузерный план ${test.info().project.name}`
  await page.goto('/plans/new')
  await page.getByLabel('Название плана').fill(title)
  await page.getByRole('button', { name: 'Добавить тренировочный день' }).click()
  await page.getByLabel('Поиск упражнения', { exact: true }).fill('жим ногами')
  await expect(
    page
      .getByRole('combobox', { name: /^Добавить или заменить упражнение/ })
      .locator('option[value="1"]'),
  ).toHaveText('Жим ногами лёжа')
  await page.getByRole('combobox', { name: /^Добавить или заменить упражнение/ }).selectOption('1')
  await page.getByRole('button', { name: 'Добавить упражнение', exact: true }).click()
  await page.getByLabel('Рабочий вес, кг', { exact: true }).fill('12.25')
  await page.getByRole('button', { name: 'Сохранить план' }).click()
  await expect(page).toHaveURL(/\/plans\/[0-9a-f-]{36}/)
  await page.getByRole('button', { name: 'Сделать активным' }).click()
  await expect(page.getByRole('button', { name: 'План активен' })).toBeVisible()
  await page.getByRole('link', { name: 'Начать тренировку' }).click()
  await expect(page.getByRole('button', { name: 'День 1', exact: true })).toBeVisible()
  await settled(page)
  await page.getByRole('button', { name: 'День 1', exact: true }).click()
  await expect(page.getByLabel('Вес, кг', { exact: true }).first()).toHaveValue('12.25')
  await page.getByLabel('Подход 1 · повторения').fill('10')
  await page.getByRole('button', { name: 'Завершить и сохранить тренировку' }).click()
  await expect(page.getByRole('heading', { name: 'Тренировка сохранена' })).toBeVisible()
  const trainingPath = new URL(page.url()).pathname
  await page.getByRole('link', { name: 'Открыть прогресс' }).click()
  await settled(page)
  await expect(page.getByRole('heading', { name: 'Ваш прогресс', exact: true })).toBeVisible()
  await settled(page)
  await page.getByRole('link', { name: 'Мои планы', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Мои планы', exact: true }),
  ).toBeVisible()
  await settled(page)
  await page.getByRole('link', { name: title, exact: true }).click()
  await expect(page.getByRole('heading', { name: title, exact: true, level: 1 })).toBeVisible()
  await settled(page)
  await page.getByRole('link', { name: 'Начать тренировку' }).click()
  await expect(page.getByRole('button', { name: 'День 1', exact: true })).toBeVisible()
  await settled(page)
  await expect(page).toHaveURL(new RegExp(trainingPath))
  await page.getByRole('button', { name: 'День 1', exact: true }).click()
  await page.getByRole('button', { name: 'Завершить и сохранить тренировку' }).click()
  await expect(page.getByRole('heading', { name: 'Тренировка сохранена' })).toBeVisible()

  await page.getByRole('link', { name: 'Открыть прогресс' }).click()
  await settled(page)
  await expect(page.getByRole('heading', { name: 'Ваш прогресс' })).toBeVisible()
  await expect(page.getByRole('link', { name: /2026/ }).first()).toBeVisible()
  await page.reload()
  await expect(page.getByText('Завершённых тренировок')).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('progress.png'), fullPage: true })
})
test('favorites and saved share library survive navigation', async ({ page }) => {
  await page.goto('/catalog')
  const card = page.locator('.platform-card').filter({ hasText: 'Version two' })
  await card.getByRole('link', { name: 'Version two', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Version two', exact: true, level: 1 }),
  ).toBeVisible()
  await settled(page)
  await expect(page.getByRole('button', { name: /В избранное|Убрать из избранного/ })).toBeVisible()
  const grant = page.getByRole('button', { name: 'Получить бесплатно', exact: true })
  if (await grant.isVisible()) await grant.click()
  await expect(page.getByRole('button', { name: 'Создать свою версию', exact: true })).toBeVisible()
  const favorite = page.getByRole('button', { name: 'В избранное', exact: true })
  if (await favorite.isVisible()) await favorite.click()
  await expect(page.getByRole('button', { name: 'Убрать из избранного' })).toBeVisible()
  await page.goto('/favorites')
  await expect(page.getByRole('link', { name: 'Version two', exact: true })).toBeVisible()
  await page.goto('/saved-shares')
  await expect(page.getByRole('heading', { name: 'Сохранённые ссылки' })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('registration, logout and login use the actual authentication service', async ({ page }) => {
  const email = `browser-${test.info().project.name}-${Date.now()}@example.test`,
    password = 'SyntheticFixturePass2026'
  await page.goto('/login')
  await settled(page)
  await page.getByLabel('Меню профиля', { exact: true }).click()
  await page.getByRole('button', { name: 'Выйти', exact: true }).click()
  await settled(page)
  await page.getByRole('button', { name: 'Создать аккаунт', exact: true }).click()
  await page.getByLabel('Электронная почта').fill(email)
  await page.getByLabel('Пароль', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Зарегистрироваться', exact: true }).click()
  await expect(page).toHaveURL(/\/home$/)
  await settled(page)
  await settled(page)
  await page.getByLabel('Меню профиля', { exact: true }).click()
  await page.getByRole('button', { name: 'Выйти', exact: true }).click()
  await settled(page)
  await page.getByLabel('Электронная почта').fill(email)
  await page.getByLabel('Пароль', { exact: true }).fill(password)
  await page.locator('form').getByRole('button', { name: 'Войти', exact: true }).click()
  await expect(page).toHaveURL(/\/home$/)
  await settled(page)
})
test('sandbox purchase, private fork and refund follow server state', async ({ page }) => {
  await page.goto('/catalog')
  await page
    .locator('.platform-card')
    .filter({ hasText: 'Licensed fixture' })
    .getByRole('link', { name: 'Licensed fixture', exact: true })
    .click()
  await page.getByRole('button', { name: 'К тестовой оплате' }).click()
  await page.getByRole('button', { name: 'Подтвердить тестовую оплату' }).click()
  await expect(page.getByText('Состояние: Подтверждён')).toBeVisible()
  const checkoutPath = new URL(page.url()).pathname
  await page.getByRole('link', { name: 'Открыть купленную программу' }).click()
  await page.getByRole('button', { name: 'Создать свою версию' }).click()
  await expect(page).toHaveURL(/\/plans\/[0-9a-f-]{36}/)
  const forkPath = new URL(page.url()).pathname
  await page.goto(checkoutPath)
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Тестовый возврат' }).click()
  await expect(page.getByText('Состояние: Возвращён')).toBeVisible()
  await page.goto(forkPath)
  await expect(page.getByLabel('Название плана')).toHaveValue('Licensed fixture — моя версия')
})

test('declined sandbox payment grants no access', async ({ page }) => {
  await page.goto('/catalog')
  await page
    .locator('.platform-card')
    .filter({ hasText: 'Licensed fixture' })
    .getByRole('link', { name: 'Licensed fixture', exact: true })
    .click()
  await expect(page.getByRole('heading', { name: 'Licensed fixture', level: 1 })).toBeVisible()
  const programPath = new URL(page.url()).pathname
  await page.getByRole('button', { name: 'К тестовой оплате' }).click()
  await page.getByRole('button', { name: 'Отклонить тестовый платёж' }).click()
  await expect(page.getByText('Состояние: Отклонён')).toBeVisible()
  await page.goto(programPath)
  await expect(page.getByRole('button', { name: 'К тестовой оплате' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Создать свою версию' })).toHaveCount(0)
})

test('public snapshot is saved, copied and revoked through the library', async ({ page }) => {
  const title = `Снимок ${test.info().project.name}`
  await page.goto('/plans/new')
  await page.getByLabel('Название плана').fill(title)
  await page.getByRole('button', { name: 'Добавить тренировочный день' }).click()
  await page.getByRole('button', { name: 'Сохранить план' }).click()
  await expect(page).toHaveURL(/\/plans\/[0-9a-f-]{36}/)
  await page.getByRole('button', { name: 'Создать публичную ссылку' }).click()
  await expect(page.getByLabel('Ссылка', { exact: true })).toHaveValue(/\/share\//)
  const sharePath = new URL(await page.getByLabel('Ссылка', { exact: true }).inputValue()).pathname
  await page.goto(sharePath)
  await navigate(page, () =>
    page.getByRole('button', { name: 'Сохранить ссылку', exact: true }).click(),
  )
  await expect(page).toHaveURL(/\/saved-shares\/[0-9a-f-]{36}/)
  await expect(page.getByRole('heading', { name: title, exact: true, level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Создать свою версию', exact: true }).click()
  await expect(page.getByLabel('Название плана')).toHaveValue(`${title} — моя версия`)
  await page.goto(sharePath)
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Отозвать ссылку', exact: true }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.goto('/saved-shares')
  await expect(
    page
      .locator('article')
      .filter({ hasText: title })
      .getByText('Ссылка отозвана или срок её действия закончился.'),
  ).toBeVisible()
})

test('questionnaire, generation and edited AI plan persist together', async ({ page }) => {
  await page.goto('/profile')
  await page.getByLabel('Возраст', { exact: true }).fill('26')
  await page.getByLabel('Рост, см', { exact: true }).fill('175')
  await page.getByLabel('Вес, кг', { exact: true }).fill('75.5')
  await page.getByRole('combobox', { name: 'Цель', exact: true }).selectOption('muscle_gain')
  await page.getByRole('combobox', { name: 'Уровень', exact: true }).selectOption('beginner')
  await page.getByLabel('Продолжительность занятия, мин.').fill('60')
  await page.getByLabel('Есть ограничения по здоровью').uncheck()
  for (const input of await page
    .locator('fieldset')
    .filter({ has: page.locator('legend', { hasText: 'Тренировочные дни' }) })
    .last()
    .locator('input[type=checkbox]')
    .all()) {
    await input.uncheck()
  }
  await page.getByLabel('Пн', { exact: true }).check()
  await page.getByLabel('Ср', { exact: true }).check()
  const equipment = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Оборудование', exact: true }) })
  for (const input of await equipment.locator('input[type=checkbox]').all()) await input.check()
  await page.getByRole('button', { name: 'Сохранить профиль', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Профиль сохранён')
  await page.goto('/training-days')
  await page.getByRole('button', { name: 'Завершить', exact: true }).click()
  await expect(page).toHaveURL(/\/equipment$/)
  await page.getByRole('button', { name: 'Сохранить и продолжить', exact: true }).click()
  await expect(page).toHaveURL(/\/plans\/generate$/)
  await page.getByRole('button', { name: 'Сгенерировать план', exact: true }).click()
  await page.getByRole('link', { name: 'Открыть редактор', exact: true }).click()
  await expect(page).toHaveURL(/\/plans\/[0-9a-f-]{36}\/edit$/)
  await settled(page)
  const title = `AI после анкеты ${test.info().project.name}`
  await page.getByLabel('Название плана').fill(title)
  await page.getByLabel('Название дня').first().fill('Мой первый AI-день')
  await page.getByRole('button', { name: 'Сохранить план', exact: true }).click()
  await expect(page.getByText('План сохранён', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Название плана')).toHaveValue(title)
  await expect(page.getByLabel('Название дня').first()).toHaveValue('Мой первый AI-день')
})

test('reviews unlock after three real workouts and can be removed by their author', async ({
  page,
}) => {
  test.setTimeout(90000)
  await page.goto('/login')
  await settled(page)
  await page.getByLabel('Меню профиля', { exact: true }).click()
  await page.getByRole('button', { name: 'Выйти', exact: true }).click()
  await settled(page)
  await page.getByRole('button', { name: 'Создать аккаунт', exact: true }).click()
  await page
    .getByLabel('Электронная почта')
    .fill(`review-${test.info().project.name}-${Date.now()}@example.test`)
  await page.getByLabel('Пароль', { exact: true }).fill('SyntheticFixturePass2026')
  await page.getByRole('button', { name: 'Зарегистрироваться', exact: true }).click()
  await expect(page).toHaveURL(/\/home$/)
  await page.goto('/catalog')
  await page.getByRole('link', { name: 'Version two', exact: true }).click()
  await expect(page).toHaveURL(/\/programs\/[0-9a-f-]{36}$/)
  await settled(page)
  const programPath = new URL(page.url()).pathname
  await page.getByRole('link', { name: 'Оценки и опыт участников' }).click()
  await expect(page.getByText('Отзыв станет доступен после')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Опубликовать отзыв', exact: true })).toHaveCount(0)
  await page.goto(programPath)
  await page.getByRole('button', { name: 'Получить бесплатно', exact: true }).click()
  await page.getByRole('button', { name: 'Создать свою версию', exact: true }).click()
  await expect(page).toHaveURL(/\/plans\/[0-9a-f-]{36}/)
  const planPath = new URL(page.url()).pathname
  await page.getByRole('button', { name: 'Сделать активным' }).click()
  await expect(page.getByRole('button', { name: 'План активен' })).toBeVisible()
  await page.getByRole('link', { name: 'Начать тренировку' }).click()
  await expect(page).toHaveURL(/\/training\/[0-9a-f-]{36}$/)
  const trainingPath = new URL(page.url()).pathname
  for (let index = 0; index < 3; index++) {
    if (index) await page.goto(trainingPath)
    await settled(page)
    await page.getByRole('button', { name: 'Day A', exact: true }).click()
    await page.getByRole('button', { name: 'Завершить и сохранить тренировку' }).click()
    await expect(page.getByRole('heading', { name: 'Тренировка сохранена' })).toBeVisible()
  }
  await page.goto(`${programPath}/reviews`)
  await page.getByLabel('Общая оценка').selectOption('4')
  const text = `Проверено тремя занятиями ${test.info().project.name}`
  await page.getByLabel('Ваш опыт').fill(text)
  await page.getByRole('button', { name: 'Опубликовать отзыв', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Сохранить отзыв', exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Ваш опыт')).toHaveValue(text)
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Удалить свой отзыв', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Опубликовать отзыв', exact: true })).toBeVisible()
  await page.goto(planPath)
  await expect(page.getByLabel('Название плана')).toHaveValue('Version two — моя версия')
})
