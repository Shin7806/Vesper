// node tools/bench.mjs <outdir> <WxH> [url] : drives the workbench like a visitor and reports each step
import { chromium } from 'playwright'
const [out, size, url = 'http://localhost:5190/'] = process.argv.slice(2)
const [w, h] = size.split('x').map(Number), phone = w < 760
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--headless=new', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', ...(process.env.GPU ? ['--force_high_performance_gpu'] : [])] })
const page = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone })
page.on('console', m => ['error', 'warning'].includes(m.type()) && !/X3595|GPU stall/.test(m.text()) && console.log(m.type(), m.text().slice(0, 300)))
page.on('pageerror', e => console.log('pageerror', e.message, e.stack?.split('\n')[1] ?? ''))
page.setDefaultTimeout(5000)
page.setDefaultNavigationTimeout(30000)
const say = (ok, name, extra = '') => console.log(ok ? 'ok  ' : 'FAIL', name, extra)
let n = 0
const shot = async name => page.screenshot({ path: `${out}/bench${w}-${String(++n).padStart(2, '0')}-${name}.png` })
const S = () => page.evaluate(() => { const b = vesper.bench; return { on: b.on, goal: b.goal, explode: b.explode, ex: b.explodeShown, cut: b.cut, pass: b.pass, sun: b.sun, sel: b.selected, hover: b.hover, r: vesper.current.r, az: vesper.current.az, el: vesper.current.el, scale: vesper.scale } })
const rest = async ms => { await page.waitForTimeout(ms); await page.waitForFunction(() => !window.vesper?.flight, null, { timeout: 6000 }).catch(() => {}) }
if (process.env.QUALITY) await page.addInitScript(q => localStorage.setItem('vesper', JSON.stringify({ quality: q })), process.env.QUALITY)
await page.goto(url)
await page.waitForSelector('.loader[data-done]', { state: 'attached', timeout: 45000 })
await page.waitForFunction(() => !window.vesper || vesper.dressed, null, { timeout: 30000 })
await page.evaluate(() => { vesper.fixed = true; vesper.scale = 1; vesper.resize(); vesper.intro = vesper.lit = 1 })
await rest(400)
await page.getByRole('button', { name: 'Workbench', exact: true }).click()
await rest(2600)
let s = await S()
say(s.goal === 1 && s.on > .98, 'opens', `on ${s.on.toFixed(2)}`)
await shot('open')
const slide = async (name, f) => {
  const r = await page.locator('.slide', { hasText: name }).locator('visible=true').first().locator('.art').boundingBox()
  await page.mouse.click(r.x + r.width * f, r.y + r.height / 2)
}
await slide('Take apart', .995); await rest(2600)
s = await S(); say(s.explode > .97, 'explode slider', s.explode)
await shot('apart')
if (!phone) {
  const before = await S()
  await page.mouse.move(w * .5, h * .4); await page.mouse.down(); await page.mouse.move(w * .62, h * .44, { steps: 8 }); await page.mouse.up(); await rest(700)
  s = await S(); say(Math.abs(s.az - before.az) > .1, 'orbit by drag', `${before.az.toFixed(2)} -> ${s.az.toFixed(2)}`)
  await page.mouse.move(w * .5, h * .4); await page.mouse.wheel(0, -500); await rest(700)
  const z = await S(); say(z.r < s.r * .97, 'zoom by wheel', `${s.r.toFixed(2)} -> ${z.r.toFixed(2)}`)
}
// Pick a part by its position on screen
await page.getByRole('button', { name: 'Apart', exact: true }).click({ timeout: 1500 }).catch(() => page.evaluate(() => vesper.frame('exploded'))); await rest(1800)
const at = await page.evaluate(() => { const p = vesper.parts.get('Housing'), v = p.node.localToWorld(p.center.clone()); v.y += p.size.y * .46; return vesper.project(v) })
if (phone) await page.touchscreen.tap(at.x, at.y); else { await page.mouse.move(at.x, at.y); await rest(400); s = await S(); say(!!s.hover, 'hover names a part', s.hover); await page.mouse.click(at.x, at.y) }
await rest(2200)
s = await S(); say(!!s.sel, 'pick on the model', s.sel)
await shot('picked')
if (!phone) {
  await page.keyboard.press('Escape'); await rest(300)
  s = await S(); say(!s.sel && s.goal === 1, 'Escape clears the part first')
  await page.getByRole('button', { name: 'Ring', exact: true }).click(); await page.getByRole('navigation', { name: 'Parts' }).getByRole('button', { name: 'Diaphragm', exact: true }).click(); await rest(2200); await shot('sheet')
  await page.getByRole('button', { name: 'Show the whole instrument' }).click()
  await page.getByRole('button', { name: 'Whole', exact: true }).click(); await rest(2600)
  s = await S(); say(s.explode === 0 && s.ex < .03, 'Whole puts it together', s.ex.toFixed(3))
  await page.getByRole('navigation', { name: 'Parts' }).getByRole('button', { name: 'Voice coil', exact: true }).click(); await rest(2000); await shot('internal')
  const vis = await page.evaluate(() => vesper.parts.get('Coil').node.visible); say(vis, 'inner part shows while assembled')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Whole', exact: true }).click(); await rest(1500)
  await slide('Cut through', .55); await rest(1300); s = await S(); say(s.cut > .5, 'section cut', s.cut); await shot('cut')
  await slide('Cut through', .002); await rest(500)
  for (const [i, name] of ['lit', 'clay', 'wire', 'occlusion', 'normals', 'parts', 'drawing'].entries()) {
    await page.locator('body').press(String(i + 1)); await rest(name === 'drawing' ? 1700 : 450); s = await S()
    say(s.pass === name, 'pass key ' + (i + 1), s.pass); if (i) await shot('pass-' + name)
  }
  await page.getByRole('button', { name: 'Lit', exact: true }).click(); await rest(900)
  await page.getByRole('button', { name: 'Slate', exact: true }).click(); await slide('Hour', .98); await rest(1500); s = await S(); say(s.sun < -16, 'hour slider', s.sun); await shot('night-slate')
  await page.getByRole('button', { name: 'Bone', exact: true }).click()
  await page.getByRole('button', { name: 'Rear', exact: true }).click(); await rest(1700); await shot('rear')
  await page.getByRole('button', { name: 'Top', exact: true }).click(); await rest(1700); await shot('top')
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 6000 }).catch(() => null), page.getByRole('button', { name: 'Save image' }).locator('visible=true').click()])
  say(!!dl, 'save image', dl?.suggestedFilename()); if (dl) await dl.saveAs(`${out}/bench-saved.png`)
  await page.evaluate(() => document.activeElement.blur())
  await page.keyboard.press('Escape'); await rest(1800)
} else {
  await page.getByRole('button', { name: 'Show the whole instrument' }).click().catch(() => say(false, 'close sheet'))
  for (const t of ['Look', 'Adjust']) { await page.getByRole('tab', { name: t }).click(); await rest(700); await shot('tab-' + t.toLowerCase()) }
  await page.getByRole('button', { name: 'Parts', exact: true }).click(); await rest(900); await shot('drawer')
  await page.getByRole('dialog').getByRole('button', { name: 'Shells', exact: true }).click(); await rest(300); await page.getByRole('dialog').getByRole('button', { name: 'Porcelain', exact: false }).first().click(); await rest(2200); s = await S(); say(!!s.sel, 'pick from the drawer', s.sel); await shot('drawer-pick')
  await page.getByRole('button', { name: /Leave/ }).click(); await rest(1800)
}
s = await S(); say(s.goal === 0 && s.on < .03, 'leaves the bench', s.on.toFixed(3))
say(await page.evaluate(() => !('bench' in document.documentElement.dataset)), 'page scroll restored')
await shot('left')
await b.close()
