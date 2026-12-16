import { test, expect } from '@playwright/test'
import { empty } from '../src/model.ts'

test('Перенос записей из первой версии и обновление кэша', async ({ page, context, baseURL }) => {
  test.skip(
    !baseURL!.startsWith('http://127.0.0.1:4195/'),
    'Только на стенде со второй версией service worker'
  )
  const old = empty()
  old.settings.name = 'Проверка'
  old.sales = [
    {
      id: 'test-one',
      createdAt: '2026-12-01T09:00:00.000Z',
      items: 1,
      amountCents: 1000000,
      date: '2026-12-01'
    }
  ]
  await page.clock.setFixedTime(new Date('2026-12-16T10:00:00+03:00'))
  await page.goto('manifest.webmanifest')
  await page.evaluate((data) => localStorage.setItem('kirill-income-local-v1', JSON.stringify(data)), old)
  await page.goto('./')
  await expect(page.locator('.figure')).toHaveText('87 ₽')
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await page.evaluate(async () => {
    await caches.open('other-site')
    await navigator.serviceWorker.register('./sw.js?upgrade')
  })
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL))
    .toContain('?upgrade')
  await expect
    .poll(() => page.evaluate(async () => (await caches.keys()).some((k) => k.includes('upgrade-'))))
    .toBe(true)
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('.figure')).toHaveText('87 ₽')
  await expect(page.locator('.welcome')).toContainText('Проверка')
  expect(await page.evaluate(() => caches.keys())).toContain('other-site')
})

test('Одновременное изменение в двух вкладках не теряет записи', async ({ page, context, baseURL }) => {
  const second = await context.newPage()
  await Promise.all([page.goto(baseURL!), second.goto(baseURL!)])
  for (const tab of [page, second]) {
    await tab.getByText('Записать продажу').click()
    await tab.getByPlaceholder('0,00').fill('10000')
  }
  await page.getByText('Сохранить').click()
  await expect(page.locator('.figure')).toHaveText('87 ₽')
  await second.getByText('Сохранить').click()
  await expect(second.getByRole('alert')).toContainText('другой вкладке')
  await second.getByLabel('Закрыть').click()
  await expect(second.locator('.figure')).toHaveText('87 ₽')
})
