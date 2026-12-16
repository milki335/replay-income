import { test, expect, type Page } from '@playwright/test'
import { empty } from '../src/model.ts'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const click = (page: Page, name: string) => button(page, name).click()
const ready = async (page: Page) => {
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL))
    .toMatch(/beta\/sw.js$/)
}
async function sell(page: Page, amount: string, count: string) {
  await click(page, 'Записать продажу')
  await page.getByPlaceholder('0,00').fill(amount)
  await click(page, count)
  await click(page, 'Сохранить')
  await expect(page.locator('.sheet')).toHaveCount(0)
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err
  })
  await page.clock.setFixedTime(new Date('2026-12-17T16:22:00+03:00'))
  await page.goto('./beta/')
  await expect(page.locator('.live .figure')).toHaveText('0 ₽')
})
test('BETA · Сегодня, прогноз, рекорды, отмена и итоги', async ({ page }, info) => {
  const photo = (name: string) =>
    page.screenshot({ path: '.tools/' + info.project.name + '-beta-' + name + '.png' })
  const total = page.locator('.figure')
  await photo('start')
  await click(page, 'Записать смену')
  await click(page, 'Сохранить')
  await expect(total).toHaveText('1 496 ₽')
  await sell(page, '25000', '3')
  await expect(total).toHaveText('2 148,50 ₽')
  await expect(page.locator('.sales-now')).toContainText('25 000 ₽')
  await expect(page.locator('.bonus')).toContainText('89 ч')
  await click(page, 'Месяц')
  await expect(page.locator('.projection')).toContainText('7 смен')
  await expect(page.locator('.breakdown dt').first()).toHaveText('Оплата за 11 ч')
  await click(page, 'Аванс')
  await expect(total).toHaveText('2 992 ₽')
  await click(page, 'Сегодня')
  await sell(page, '37000', '4')
  const prize = page.locator('dialog.prize')
  await expect(prize).toContainText('Рекордный чек')
  await expect(prize).toContainText('Больше всего вещей')
  await photo('record')
  await click(page, 'Готово')
  await click(page, 'Отменить')
  await expect(total).toHaveText('2 148,50 ₽')
  await page.reload()
  await expect(total).toHaveText('2 148,50 ₽')
  await photo('today')
  await click(page, 'Месяц')
  await photo('month')
  await click(page, 'Статистика')
  await page.locator('.records summary').click()
  await expect(page.locator('.records')).toContainText('25 000 ₽')
  await expect(page.locator('.records')).toContainText('17 декабря 2026')
  await photo('stats')
  await click(page, 'Итоги месяца')
  await expect(prize).toContainText('Доход на руки')
  await click(page, 'Далее')
  await expect(prize).toContainText('25 000 ₽')
  await click(page, 'Закрыть')
  await click(page, 'Главная')
  await sell(page, '38000', '5+')
  await prize.locator('h2').click()
  await expect(prize).toHaveCount(0)
  await page.clock.setFixedTime(new Date('2026-12-17T22:00:00+03:00'))
  await page.reload()
  await expect(total).toHaveText('4 636,30 ₽')
  await expect(page.locator('.daily[open]')).toContainText('2 / 8')
})
test('BETA · установка, отдельное хранилище и работа без сети', async ({ page, context }) => {
  await ready(page)
  const manifest = await page.evaluate(async () => {
    const m = await (await fetch('./manifest.webmanifest')).json()
    const img = new Image()
    img.src = document.querySelector<HTMLLinkElement>('link[rel=apple-touch-icon]')!.href
    await img.decode()
    return [m.name, m.id, m.scope, m.start_url, m.display, img.naturalWidth, img.naturalHeight]
  })
  expect(manifest).toEqual(['Replay BETA', './', './', './', 'standalone', 180, 180])
  await expect(page.locator('meta[name=apple-mobile-web-app-title]')).toHaveAttribute(
    'content',
    'Replay BETA'
  )
  await sell(page, '10000', '2')
  await expect(page.locator('.figure')).toHaveText('261 ₽')
  await page.goto('./')
  await expect(page.locator('.figure')).toHaveText('0 ₽')
  await click(page, 'Записать продажу')
  await page.getByPlaceholder('0,00').fill('10000')
  await click(page, 'Сохранить')
  await expect(page.locator('.figure')).toHaveText('87 ₽')
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL))
    .toMatch(/replay-income\/sw.js$/)
  await page.goto('./beta/')
  await ready(page)
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('.figure')).toHaveText('261 ₽')
  await page.goto('./')
  await expect(page.locator('.figure')).toHaveText('87 ₽')
})
test('BETA · импорт копии и узкий экран', async ({ page }, info) => {
  const backup = empty()
  backup.shifts = Array.from({ length: 10 }, (_, i) => ({
    id: 's' + i,
    createdAt: '2026-12-17T10:00:00.000Z',
    date: '2026-12-' + (i + 1).toString().padStart(2, '0'),
    paidHours: 11
  }))
  await click(page, 'Настройки')
  await page
    .locator('input[type=file]')
    .setInputFiles({
      name: 'replay.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(backup))
    })
  await click(page, 'Заменить данные')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await click(page, 'Главная')
  await expect(page.locator('.bonus')).toContainText('110 ч')
  await page.setViewportSize({ width: 320, height: 667 })
  await sell(page, '1234567,89', '2')
  await page.reload()
  await expect(page.locator('.figure')).toHaveText('32 222,22 ₽')
  await page.screenshot({ path: '.tools/' + info.project.name + '-beta-small.png' })
  for (const name of ['Сегодня', 'Месяц', 'Аванс', 'Зарплата', 'Статистика', 'Настройки']) {
    await click(page, name)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    if (name === 'Сегодня') {
      expect(
        await page.locator('.figure').evaluate((el) => el.scrollWidth - el.clientWidth)
      ).toBeLessThanOrEqual(1)
      expect(
        await page.locator('.actions').evaluate((el) => el.getBoundingClientRect().bottom)
      ).toBeLessThan(await page.locator('nav').evaluate((el) => el.getBoundingClientRect().top))
    }
  }
})
test('BETA · 99 → 100 ч, фокус на сумме и анимация начисления', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const backup = empty()
  backup.shifts = Array.from({ length: 9 }, (_, i) => ({
    id: 's' + i,
    createdAt: '2026-12-17T10:00:00.000Z',
    date: '2026-12-0' + (i + 1),
    paidHours: 11
  }))
  await click(page, 'Настройки')
  await page
    .locator('input[type=file]')
    .setInputFiles({
      name: 'replay.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(backup))
    })
  await click(page, 'Заменить данные')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await click(page, 'Главная')
  await expect(page.locator('.bonus')).toContainText('До премии ещё 1 ч')
  await click(page, 'Записать смену')
  await click(page, 'Неполная')
  for (let n = 0; n < 4; n++) await click(page, 'Уменьшить')
  await click(page, 'Сохранить')
  await expect(page.locator('.bonus')).toContainText('2 323,29 ₽')
  await click(page, 'Записать продажу')
  await expect(page.getByPlaceholder('0,00')).toBeFocused()
  await page.getByPlaceholder('0,00').fill('25000')
  await click(page, '3')
  await click(page, 'Сохранить')
  await expect(page.locator('.reward')).toContainText('+652,50 ₽')
  await expect(page.locator('.figure')).toHaveText('924,50 ₽')
})
