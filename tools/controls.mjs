// node tools/controls.mjs <WxH> [url] : checks the workbench sliders, the looks and the drop-down part lists
import { chromium } from 'playwright'
const [size = '1440x900', url = 'http://localhost:5190/'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), phone = w < 760
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--headless=new', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', ...(process.env.GPU ? ['--force_high_performance_gpu'] : [])] })
const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: phone, isMobile: phone }); p.setDefaultTimeout(5000)
let failed = 0
const say = (ok, name, extra = '') => { failed += !ok; console.log(ok ? 'ok  ' : 'FAIL', name, extra) }
p.on('pageerror', e => say(false, 'pageerror', e.message))
p.on('console', m => m.type() === 'error' && say(false, 'console', m.text().slice(0, 200)))
const rest = ms => p.waitForTimeout(ms), S = () => p.evaluate(() => ({ explode: vesper.bench.explode, cut: vesper.bench.cut, sun: vesper.bench.sun, pass: vesper.bench.pass, sel: vesper.bench.selected }))
await p.goto(url); await p.waitForFunction(() => window.vesper?.dressed, null, { timeout: 40000 })
await p.getByRole('button', { name: 'Workbench', exact: true }).click(); await rest(2600)
const art = name => p.locator('.slide', { hasText: name }).locator('visible=true').first().locator('.art').boundingBox()

let r = await art('Take apart'), s
await p.mouse.move(r.x + 2, r.y + 15); await p.mouse.down(); await p.mouse.move(r.x + r.width / 2, r.y + 30, { steps: 6 }); await p.mouse.up()
s = await S(); say(Math.abs(s.explode - .5) < .03, 'handle drags along', s.explode)
await p.mouse.click(r.x + r.width * .8, r.y + 15); s = await S(); say(Math.abs(s.explode - .8) < .03, 'a click on the strip jumps there', s.explode)
const grip = await p.locator('.slide .pull').locator('visible=true').evaluateAll(l => l.map(e => Math.round(Math.min(e.offsetWidth, e.offsetHeight)))); say(grip.every(v => v >= 22), 'handles are easy to grab', grip.join(' ') + ' px')
const cut = p.getByRole('slider', { name: 'Cut through' }).locator('visible=true').first()
await cut.focus(); for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowRight'); s = await S(); say(Math.abs(s.cut - .02) < .001, 'arrow keys move it finely', s.cut)
await p.keyboard.press('End'); s = await S(); say(s.cut === 1, 'End goes to the end', s.cut); await p.keyboard.press('Home')
say(await cut.getAttribute('aria-valuetext') === '0%', 'says its value aloud')
const sun = (await S()).sun; await p.keyboard.press('Tab'); await p.keyboard.press('ArrowRight'); s = await S(); say(Math.abs(sun - s.sun - .25) < .13, 'Tab reaches the next slider', s.sun)
say(await p.evaluate(() => getComputedStyle(document.activeElement.closest('.pull')).outlineStyle) === 'solid', 'focused handle is outlined')

if (phone) await p.getByRole('tab', { name: 'Look' }).click()
const look = p.getByRole('group', { name: 'Look' }).locator('visible=true')
await look.getByRole('button', { name: 'Normals' }).click(); s = await S(); say(s.pass === 'normals', 'a printed look is one click', s.pass)
await look.getByRole('button', { name: 'Lit' }).click()
const clash = await p.evaluate(() => {
  const shown = [...document.querySelectorAll('.bench :is(.slide,.balls button,.glazes,.finish button,.heads button,.views button,.dock .line,[role=tab])')].filter(e => e.offsetParent !== null || e.ownerSVGElement === undefined).map(e => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width)
  const bad = []
  for (let i = 0; i < shown.length; i++) for (let j = i + 1; j < shown.length; j++) {
    const [a, q] = shown[i], [c, r] = shown[j]
    if (a.contains(c)) continue
    if (Math.min(q.right, r.right) - Math.max(q.left, r.left) > 1 && Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > 1) bad.push((a.textContent || a.className) + ' / ' + (c.textContent || c.tagName))
  }
  for (const [e, r] of shown) if (r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || r.top < 0) bad.push('off screen: ' + e.textContent)
  return bad
})
say(!clash.length, 'nothing overlaps or leaves the screen', clash.slice(0, 6).join(', '))

if (phone) {
  await p.locator('.dock .line').click(); await rest(700)
  const d = p.getByRole('dialog'), open = () => d.locator('ul:not([hidden])').getAttribute('aria-label')
  say(await open() === 'Ring', 'drawer opens on a group'); await d.getByRole('button', { name: 'Base', exact: true }).click(); say(await open() === 'Base', 'a heading switches group')
  await d.getByRole('button', { name: 'Ballast' }).click(); await rest(1500); s = await S(); say(s.sel === 'Ballast', 'picks the part', s.sel)
} else {
  const nav = p.getByRole('navigation', { name: 'Parts' }), head = n => nav.getByRole('button', { name: n, exact: true }), open = () => nav.locator('ul:not([hidden])').getAttribute('aria-label', { timeout: 250 }).catch(() => null)
  await p.mouse.move(w / 2, 10); await rest(400); say(await open() === null, 'lists start closed')
  await head('Shells').hover(); await rest(300); say(await open() === 'Shells', 'hover opens a list')
  await head('Base').hover(); await rest(300); say(await open() === 'Base', 'moving along switches it')
  await nav.getByRole('button', { name: 'Cells' }).hover(); await rest(500); say(await open() === 'Base', 'stays open while inside it')
  await p.mouse.move(w * .6, 10); await rest(600); say(await open() === null, 'closes on leaving')
  await head('Ring').click(); await p.mouse.move(w * .6, 10); await rest(600); say(await open() === 'Ring', 'a click keeps it open')
  await head('Ring').click(); await p.mouse.move(w * .6, 10); await rest(600); say(await open() === null, 'a second click closes it')
  await p.keyboard.press('Control+k'); await p.getByPlaceholder('Find a part').fill('ballast'); await rest(150); await p.keyboard.press('Enter'); await rest(1500)
  say(await open() === 'Base' && await nav.getByRole('button', { name: 'Ballast' }).getAttribute('aria-pressed') === 'true', 'choosing a part elsewhere opens its list')
  await p.keyboard.press('Escape'); await rest(500); say(await open() === null, 'letting go of the part closes it')
  await head('Shells').focus(); await p.keyboard.press('Enter'); await rest(200); await p.keyboard.press('Tab'); await p.keyboard.press('Tab')
  say(await p.evaluate(() => document.activeElement.textContent) === 'Porcelain shells', 'keyboard goes from heading into the list', await p.evaluate(() => document.activeElement.textContent))
}
console.log(failed ? failed + ' failed' : 'all passed'); await b.close()
