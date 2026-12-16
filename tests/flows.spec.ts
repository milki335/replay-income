import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const click = async (page: Page, name: string) => btn(page, name).click()
const date = (page: Page) => page.locator('dialog input[type=date]')
const form = (page: Page) => page.getByRole('dialog')
const price = (page: Page) => page.getByPlaceholder('0,00')

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e
  })
  await page.clock.setFixedTime(new Date('2026-12-16T09:00:00+03:00'))
  await page.goto('./')
  await expect(page.locator('.figure')).toHaveText('0 ₽')
  await expect(page.locator('.welcome')).toContainText('Доброе утро')
  await expect(page.locator('.payout').nth(0)).toContainText('28 декабря')
  await expect(page.locator('.payout').nth(1)).toContainText('13 января')
})
test('Продажа, изменение, график, UPT и удаление', async ({ page }, info) => {
  await click(page, 'Записать продажу')
  await expect(date(page)).toHaveValue('2026-12-16')
  await expect(btn(page, 'Уменьшить')).toBeDisabled()
  await price(page).fill('10 000,00')
  await expect(page.locator('.summary')).toHaveText(/1%.*87/)
  await click(page, 'Увеличить')
  await expect(page.locator('.summary')).toHaveText(/3%.*261/)
  await page.screenshot({ path: '.tools/' + info.project.name + 'Sale.png' })
  await click(page, 'Сохранить')
  await expect(page.locator('.figure')).toHaveText('261 ₽')
  await click(page, 'Аванс')
  await expect(page.locator('.figure')).toHaveText('0 ₽')
  await click(page, 'Зарплата')
  await expect(page.locator('.figure')).toHaveText('261 ₽')
  await click(page, 'Продажи')
  await expect(page.locator('.stats b')).toHaveText(['10 000 ₽', '1', '2', '2,00'])
  await click(page, 'Вещи')
  await click(page, '16 декабря, 2')
  await expect(page.locator('.chart strong')).toHaveText('2')
  await click(page, 'Чеки')
  await expect(page.locator('.chart strong')).toHaveText('1')
  await click(page, 'Изменить продажу')
  await date(page).fill('2026-12-15')
  await click(page, 'Уменьшить')
  await click(page, 'Сохранить')
  await expect(page.locator('.receipt')).toContainText('15 декабря')
  await expect(page.locator('.receipt')).toContainText('+87 ₽')
  await click(page, 'Удалить продажу')
  await click(page, 'Отмена')
  await expect(page.locator('.receipt')).toHaveCount(1)
  await click(page, 'Удалить продажу')
  await click(page, 'Удалить')
  await expect(page.locator('.receipt')).toHaveCount(0)
})
test('Смены, несколько дат, изменение, удаление, календарь', async ({ page }, info) => {
  await click(page, 'Записать смену')
  await click(page, 'Сохранить')
  await expect(page.locator('.figure')).not.toHaveText('0 ₽')
  await click(page, 'Записать смену')
  await expect(btn(page, 'Сохранить')).toBeDisabled()
  await click(page, 'Несколько')
  const multi = (day: number) =>
    form(page).getByRole('button', { name: new RegExp('^' + day + ' декабря') })
  await expect(multi(17)).toBeDisabled()
  await expect(multi(16)).toBeDisabled()
  await multi(14).click()
  await multi(15).click()
  await expect(form(page)).toContainText('Выбрано дней — 2')
  await page.screenshot({ path: '.tools/' + info.project.name + 'Multi.png' })
  await click(page, 'Добавить смены')
  await expect(form(page)).toHaveCount(0)
  await click(page, 'Календарь')
  await expect(page.locator('.counters b')).toHaveText(['11 ч', '33 ч'])
  const today = page.locator('.today')
  await today.click()
  await click(page, 'Изменить смену')
  await click(page, 'Неполная')
  await click(page, 'Уменьшить')
  await click(page, 'Сохранить')
  await expect(page.locator('.counters b')).toHaveText(['10 ч', '32 ч'])
  await expect(today.locator('.partial')).toHaveCount(1)
  await expect(today.locator('.extra')).toHaveCount(1)
  await today.click()
  await click(page, 'Удалить смену')
  await click(page, 'Удалить')
  await expect(page.locator('.counters b')).toHaveText(['0 ч', '22 ч'])
  await click(page, 'Предыдущий месяц')
  await expect(page.locator('.switch')).toContainText('Ноябрь 2026')
  await click(page, 'Следующий месяц')
  await page.getByRole('button', { name: /^17 декабря/ }).click()
  await expect(form(page)).toContainText('Работа 12 часов')
  await expect(form(page).getByText('Записать смену')).toHaveCount(0)
})
test('Профиль, резервная копия, подтверждение очистки и импорта', async ({ page }) => {
  await click(page, 'Записать продажу')
  await price(page).fill('10000')
  await click(page, 'Сохранить')
  await expect(page.locator('.figure')).toHaveText('87 ₽')
  await click(page, 'Настройки')
  await click(page, 'Кирилл')
  await form(page).getByRole('textbox').fill('Тест')
  await click(page, 'Сохранить')
  await expect(page.locator('.profile')).toContainText('Тест')
  await page.getByText('Старт графика').click()
  await date(page).fill('2026-12-19')
  await click(page, 'Сохранить')
  await expect(page.locator('main')).toContainText('19.12.2026')
  const file = page.waitForEvent('download')
  await page.getByText('Экспорт данных').click()
  const buffer = await readFile(await (await file).path())
  const data = JSON.parse(buffer.toString())
  expect(data.settings.scheduleRules).toHaveLength(2)
  expect(data.sales).toHaveLength(1)
  const upload = (bytes: Buffer) =>
    page
      .locator('input[type=file]')
      .setInputFiles({ name: 'copy.json', mimeType: 'application/json', buffer: bytes })
  await upload(Buffer.from('{"sales":[]}'))
  await expect(page.getByRole('alert')).toContainText('Записи не изменены')
  await page.getByText('Очистить все данные').click()
  await click(page, 'Отмена')
  await expect(page.locator('.profile')).toContainText('Тест')
  await page.getByText('Очистить все данные').click()
  await click(page, 'Очистить всё')
  await expect(page.locator('.profile')).toContainText('Кирилл')
  await upload(buffer)
  await click(page, 'Отмена')
  await expect(page.locator('.profile')).toContainText('Кирилл')
  await upload(buffer)
  await click(page, 'Заменить данные')
  await expect(page.locator('.profile')).toContainText('Тест')
  await page.reload()
  await expect(page.locator('.welcome')).toContainText('Тест')
  await expect(page.locator('.figure')).toHaveText('87 ₽')
})
test('Манифест, PNG и автономное открытие из подпути', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL!).origin
  const fetched: string[] = []
  context.on('request', (r) => {
    if (r.url().startsWith('http')) fetched.push(r.url())
  })
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await click(page, 'Записать продажу')
  await price(page).fill('10000')
  await click(page, 'Сохранить')
  await expect(page.locator('.figure')).toHaveText('87 ₽')
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('.figure')).toHaveText('87 ₽')
  const meta = await page.evaluate(async () => {
    const manifest = await (await fetch('./manifest.webmanifest')).json()
    const icons = [
      document.querySelector('link[rel=apple-touch-icon]')!.getAttribute('href'),
      ...manifest.icons.map((i) => i.src)
    ]
    const sizes = await Promise.all(
      icons.map(async (src) => {
        const img = new Image()
        img.src = src
        await img.decode()
        return [img.naturalWidth, img.naturalHeight]
      })
    )
    return { sizes, scope: manifest.scope, start: manifest.start_url, display: manifest.display }
  })
  expect(meta).toEqual({
    sizes: [
      [180, 180],
      [192, 192],
      [512, 512],
      [512, 512]
    ],
    scope: './',
    start: './',
    display: 'standalone'
  })
  await click(page, 'Записать смену')
  await click(page, 'Сохранить')
  await expect(page.locator('.figure')).not.toHaveText('87 ₽')
  const second = await context.newPage()
  await second.goto(baseURL!)
  await expect(second.locator('.figure')).toHaveText(await page.locator('.figure').innerText())
  expect(fetched.every((url) => new URL(url).origin === origin && url.startsWith(baseURL!))).toBe(true)
})
