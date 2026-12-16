import { test, expect } from '@playwright/test'

test('mobile layout', async ({ page }, info) => {
  page.on('pageerror', (e) => {
    throw e
  })
  await page.goto('./')
  await expect(page.getByText('Кирилл', { exact: true })).toBeVisible()
  for (const width of [390, 320, 430]) {
    await page.setViewportSize({ width, height: width === 320 ? 667 : 844 })
    await expect(page.locator('nav button')).toHaveText(['Главная', 'Статистика', 'Настройки'])
    for (const name of ['Главная', 'Статистика', 'Настройки']) {
      await page.getByRole('button', { name, exact: true }).click()
      await expect(page.locator('nav [aria-current]')).toHaveText(name)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      if (name === 'Главная')
        expect(
          await page.locator('.actions').evaluate((el) => el.getBoundingClientRect().bottom)
        ).toBeLessThan(await page.locator('nav').evaluate((el) => el.getBoundingClientRect().top))
      if (width === 390 || name === 'Главная')
        await page.screenshot({ path: '.tools/' + info.project.name + width + name + '.png' })
    }
  }
})
