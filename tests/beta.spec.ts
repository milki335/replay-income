import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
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
  await expect(page.locator('.timeline')).toHaveCount(0)
  await expect(page.locator('.home')).not.toContainText('Премия продавца')
  await photo('start')
  await click(page, 'Записать смену')
  await expect(page.getByRole('dialog')).not.toContainText(/обед|перерыв/i)
  await click(page, 'Сохранить')
  await expect(total).toHaveText('1 496 ₽')
  await expect(page.locator('.timeline i')).toHaveCount(12)
  await sell(page, '25000', '3')
  await expect(total).toHaveText('2 148,50 ₽')
  await expect(page.locator('.sales-now')).toContainText('25 000 ₽')
  await expect(page.locator('.timeline .done')).toHaveCount(6)
  await expect(page.locator('.actions + .daily')).toHaveCount(1)
  await click(page, 'Месяц')
  await expect(page.locator('.projection')).toContainText('7 смен')
  await expect(page.locator('.projection small')).toContainText('Пока без будущих комиссий')
  await expect(page.locator('.breakdown dt').first()).toHaveText('Оплата за 11 ч')
  await click(page, 'Аванс')
  await expect(total).toHaveText('2 992 ₽')
  await click(page, 'Сегодня')
  await sell(page, '37000', '4')
  const prize = page.locator('dialog.prize')
  await expect(prize).toContainText('Рекордный чек')
  await expect(prize).toContainText('Больше всего вещей')
  await expect(prize).toContainText('4 вещи')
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
  await expect(page.locator('.records div.row b').nth(1)).toHaveText('3 в.')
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
  await expect(page.locator('.timeline .done')).toHaveCount(12)
  await expect(page.locator('.daily[open]')).toContainText('2 / 8')
})
for (const [width, height] of [
  [390, 844],
  [834, 1194]
]) {
  test('BETA · выплаты, статистика и настройки на ширине ' + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    const checkScreen = async (name: string) => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      await page.screenshot({ path: `.tools/${info.project.name}-beta-${width}-${name}.png` })
    }
    const date = page.locator('dialog input[type=date]')
    await click(page, 'Записать смену')
    await click(page, 'Неполная')
    await date.fill('2026-11-27')
    await click(page, 'Сохранить')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await click(page, 'Записать продажу')
    await date.fill('2026-11-27')
    await page.getByPlaceholder('0,00').fill('10000')
    await click(page, 'Сохранить')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.reload()
    await expect(page.locator('.home .actions:last-child')).toBeVisible()
    await checkScreen('today')
    await click(page, 'Месяц')
    await expect(page.locator('.projection strong')).toHaveText('≈ 27 706 ₽')
    await expect(page.locator('.projection .row b')).toHaveText(['8 смен · 88 ч', '≈ 1 595 ₽'])
    await expect(page.locator('.projection small')).toHaveCount(0)
    await checkScreen('month')
    await click(page, 'Зарплата')
    await expect(page.locator('.hero small')).toHaveCount(0)
    await expect(page.locator('.figure')).toHaveText('0 ₽')
    await expect(page.locator('.hero')).toContainText('До НДФЛ 0 ₽')
    await expect(page.locator('.payout')).toHaveText([/Аванс.*28 декабря/, /Зарплата.*13 января/])
    await checkScreen('salary')
    await click(page, 'Статистика')
    await expect(page.locator('.averages small')).toHaveText(['За смену на руки'])
    await expect(page.locator('.averages b')).toHaveText('—')
    await page.locator('.records summary').click()
    await expect(page.locator('.records div.row > svg')).toHaveCount(4)
    await expect(page.locator('.records div.row b')).toHaveText([
      '10 000 ₽',
      '1 в.',
      '10 000 ₽',
      '1 438,11 ₽'
    ])
    await checkScreen('empty')
    await click(page, 'Предыдущий месяц')
    await expect(page.locator('.switch')).toContainText('Ноябрь 2026')
    await expect(page.locator('.averages small')).toHaveText(['За смену на руки'])
    await expect(page.locator('.averages b')).toHaveText('1 438,11 ₽')
    await expect(page.locator('.stats .card b').last()).toHaveText('4,5 ч')
    await expect(button(page, 'Итоги месяца')).toBeVisible()
    await expect(page.locator('.stats .card').nth(2)).toContainText('Вещи')
    await page.locator('.records summary').click()
    await expect(page.locator('.records div.row').nth(1)).toContainText('Больше всего вещей')
    await expect(page.locator('.records div.row small').nth(1)).toHaveText('27 ноября 2026')
    await checkScreen('populated')
    await click(page, 'Следующий месяц')
    await expect(page.locator('.averages b')).toHaveText('—')
    await click(page, 'Настройки')
    await expect(page.locator('.profile + h3')).toHaveText('Данные')
    await expect(page.locator('main')).not.toContainText('Старт графика')
    await expect(page.getByText('Экспорт данных')).toBeVisible()
    await expect(page.getByText('Импорт данных')).toBeVisible()
    await checkScreen('settings')
  })
}
test('BETA · длительность неполной смены сохраняется при правке, смене типа и импорте', async ({
  page
}, info) => {
  const form = page.getByRole('dialog')
  const timeline = page.locator('.timeline')
  const submit = async () => {
    await click(page, 'Сохранить')
    await expect(form).toHaveCount(0)
  }
  const edit = async () => {
    await click(page, 'Статистика')
    await page.locator('.shifts:not(.records) summary').click()
    await click(page, 'Изменить смену')
  }
  await click(page, 'Записать смену')
  await click(page, 'Неполная')
  await expect(form).not.toContainText(/обед|перерыв/i)
  await expect(form.locator('.counter b')).toHaveText('5')
  await expect(form.locator('.summary b')).toHaveText('1 224 ₽')
  await page.screenshot({ path: '.tools/' + info.project.name + '-shift-five.png' })
  await submit()
  await expect(timeline).toHaveCount(0)
  await expect(page.locator('.live-status')).toHaveText('4,5 ч')
  await expect(page.locator('.figure')).toHaveText('1 224 ₽')
  await click(page, 'Аванс')
  await expect(page.locator('.breakdown dt')).toHaveText('Оплата за 4,5 ч')
  await expect(page.locator('.figure')).toHaveText('1 224 ₽')
  await click(page, 'Месяц')
  await expect(page.locator('.figure')).toHaveText('1 335,22 ₽')
  await page.reload()
  await expect(page.locator('.figure')).toHaveText('1 224 ₽')
  await page.screenshot({ path: '.tools/' + info.project.name + '-today-five.png' })
  await edit()
  await expect(form.locator('.counter b')).toHaveText('5')
  await submit()
  await expect(page.locator('.shifts .edit b')).toHaveText('4,5 ч')
  await click(page, 'Настройки')
  const download = page.waitForEvent('download')
  await page.getByText('Экспорт данных').click()
  const buffer = await readFile(await (await download).path())
  expect(JSON.parse(buffer.toString()).shifts[0]).toMatchObject({ durationHours: 5, paidHours: 4.5 })
  await edit()
  await click(page, 'Полная')
  await submit()
  await click(page, 'Главная')
  await expect(timeline.locator('.done')).toHaveCount(6)
  await edit()
  await click(page, 'Неполная')
  await expect(form.locator('.counter b')).toHaveText('11')
  await expect(form.locator('.summary b')).toHaveText('2 720 ₽')
  await submit()
  await click(page, 'Главная')
  await expect(timeline).toHaveCount(0)
  await click(page, 'Настройки')
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'test.json', mimeType: 'application/json', buffer })
  await click(page, 'Заменить данные')
  await expect(form).toHaveCount(0)
  await click(page, 'Главная')
  await expect(page.locator('.figure')).toHaveText('1 224 ₽')
  await edit()
  await expect(form.locator('.counter b')).toHaveText('5')
  await click(page, 'Увеличить')
  await expect(form.locator('.summary b')).toHaveText('1 496 ₽')
  await submit()
  await expect(page.locator('.shifts .edit b')).toHaveText('5,5 ч')
})
test('BETA · перенос старой смены на другой день не меняет оплаченные часы', async ({ page }) => {
  const data = empty()
  data.shifts = [{ id: 'old', createdAt: '2026-12-16T10:00:00.000Z', date: '2026-12-16', paidHours: 5 }]
  await click(page, 'Настройки')
  await page
    .locator('input[type=file]')
    .setInputFiles({
      name: 'old.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data))
    })
  await click(page, 'Заменить данные')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await click(page, 'Статистика')
  await page.locator('.shifts:not(.records) summary').click()
  await click(page, 'Изменить смену')
  await page.locator('dialog input[type=date]').fill('2026-12-17')
  await expect(page.locator('.summary b')).toHaveText('1 360 ₽')
  await click(page, 'Сохранить')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await click(page, 'Главная')
  await expect(page.locator('.figure')).toHaveText('1 360 ₽')
  await expect(page.locator('.timeline')).toHaveCount(0)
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
  await page.locator('input[type=file]').setInputFiles({
    name: 'replay.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup))
  })
  await click(page, 'Заменить данные')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await click(page, 'Главная')
  await expect(page.locator('.home')).not.toContainText('Премия продавца')
  await click(page, 'Месяц')
  await expect(page.locator('.breakdown dt').first()).toHaveText('Оплата за 110 ч')
  await expect(page.locator('.breakdown dt').last()).toHaveText('Премия продавца')
  await click(page, 'Сегодня')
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
  await page.locator('input[type=file]').setInputFiles({
    name: 'replay.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup))
  })
  await click(page, 'Заменить данные')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await click(page, 'Главная')
  await click(page, 'Месяц')
  await expect(page.locator('.breakdown dt')).toHaveText(['Оплата за 99 ч', 'Проезд'])
  await click(page, 'Сегодня')
  await click(page, 'Записать смену')
  await click(page, 'Неполная')
  for (let n = 0; n < 4; n++) await click(page, 'Уменьшить')
  await click(page, 'Сохранить')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.timeline')).toHaveCount(0)
  await click(page, 'Зарплата')
  await expect(page.locator('.breakdown dt')).toHaveText(['Проезд', 'Премия продавца'])
  await expect(page.locator('.breakdown dd')).toHaveText(['2 471,59 ₽', '2 323,29 ₽'])
  await click(page, 'Сегодня')
  await click(page, 'Записать продажу')
  await expect(page.getByPlaceholder('0,00')).toBeFocused()
  await page.getByPlaceholder('0,00').fill('25000')
  await click(page, '3')
  await click(page, 'Сохранить')
  await expect(page.locator('.reward')).toContainText('+652,50 ₽')
  await expect(page.locator('.figure')).toHaveText('924,50 ₽')
})
