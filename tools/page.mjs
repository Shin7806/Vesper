// node tools/page.mjs <outdir> <WxH> <chapter:fraction,...> [url] : screenshots of the finished page
import { chromium } from 'playwright'
const [out, size, list, url = 'http://localhost:5190/'] = process.argv.slice(2)
const [w, h] = size.split('x').map(Number), phone = w < 600
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--headless=new', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', ...(process.env.GPU ? ['--force_high_performance_gpu'] : [])] })
const page = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone, reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference' })
const seen = new Set()
const say = s => { if (!seen.has(s)) { seen.add(s); console.log(s) } }
page.on('console', m => ['error', 'warning'].includes(m.type()) && !/X3595|GPU stall/.test(m.text()) && say(m.type() + ' ' + m.text().slice(0, 700)))
page.on('pageerror', e => say('pageerror ' + e.message + ' ' + (e.stack?.split('\n')[1] ?? '')))
if (process.env.QUALITY) await page.addInitScript(q => localStorage.setItem('vesper', JSON.stringify({ quality: q })), process.env.QUALITY)
await page.goto(url)
await page.waitForSelector('.loader[data-done]', { state: 'attached', timeout: 45000 })
await page.waitForFunction(() => !window.vesper || vesper.dressed, null, { timeout: 30000 })
if (await page.evaluate(() => !!window.vesper)) await page.evaluate(() => { vesper.fixed = true; vesper.scale = 1; vesper.resize(); vesper.intro = vesper.lit = 1 })
await page.waitForTimeout(700)
for (const item of list.split(',')) {
  const [id, f] = item.split(':')
  await page.evaluate(([id, f]) => { const e = document.getElementById(id); scrollTo({ top: e.offsetTop + f * e.offsetHeight, behavior: 'instant' }) }, [id, +f])
  await page.evaluate(() => { dispatchEvent(new Event('scroll')); if (window.vesper) vesper.jump(vesper.goal) })
  await page.waitForTimeout(+(process.env.WAIT ?? 1100))
  await page.screenshot({ path: `${out}/${w}-${id}-${f}.png` })
}
// Compare with the real screen: a phone quietly widens innerWidth to fit whatever sticks out
const wide = await page.evaluate(w => ({ page: Math.max(document.documentElement.scrollWidth, innerWidth) - w, by: [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > w + 1 && !e.closest('svg')).slice(0, 12).map(e => e.tagName.toLowerCase() + '.' + (e.className?.baseVal ?? e.className) + ' ' + Math.round(e.getBoundingClientRect().right)) }), w)
say('overflow-x ' + wide.page + (wide.page > 0 ? ' ' + wide.by.join(' | ') : ''))
await b.close()
