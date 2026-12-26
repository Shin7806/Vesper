import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--headless=new', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', ...(process.env.GPU ? ['--force_high_performance_gpu'] : [])] })
const page = await b.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
page.on('pageerror', e => console.log('pageerror', e.message))
page.setDefaultTimeout(9000)
if (process.env.QUALITY) await page.addInitScript(q => localStorage.setItem('vesper', JSON.stringify({ quality: q })), process.env.QUALITY)
await page.goto('http://localhost:5190/')
await page.waitForSelector('.loader[data-done]', { state: 'attached', timeout: 45000 })
await page.getByRole('button', { name: 'Workbench', exact: true }).click()
await page.waitForTimeout(2500)
for (let i = 0; i < 6; i++) {
  const t = Date.now()
  const [d] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.getByRole('button', { name: 'Save image' }).locator('visible=true').click()])
  const p = d && await d.path()
  console.log(i, d ? 'saved' : 'NONE', Date.now() - t + 'ms', p ? (await import('fs')).statSync(p).size : '')
  await page.waitForTimeout(600)
}
await b.close()
