import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'

const svg = await readFile('beta/logo.svg', 'utf8')
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  await page.setContent('<style>body{margin:0}svg{display:block;width:100%}</style>' + svg)
  for (const width of [64, 180, 192, 512]) {
    const name = width === 180 ? 'apple-touch-icon' : 'r-' + width
    await page.setViewportSize({ width, height: width })
    await page.screenshot({ path: 'beta/public/icons/' + name + '.png' })
  }
} finally {
  await browser.close()
}
