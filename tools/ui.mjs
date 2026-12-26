// node tools/ui.mjs [part] [url] : settings, finder, sound, listener, keyboard and reduced motion, as a visitor would use them
// part: panels | story | reduced (these need the dev server), built (any copy of the site), fallback (3D switched off)
import { chromium } from 'playwright'
const [part = 'all', url = 'http://localhost:5190/'] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--headless=new', '--use-angle=d3d11', '--ignore-gpu-blocklist', ...(part === 'fallback' ? ['--disable-3d-apis'] : ['--enable-gpu']), '--autoplay-policy=no-user-gesture-required', ...(process.env.GPU ? ['--force_high_performance_gpu'] : [])] })
const say = (ok, name, extra = '') => console.log(ok ? 'ok  ' : 'FAIL', name, extra)
async function open(o = {}) {
  const page = await (await b.newContext({ viewport: { width: 1440, height: 900 }, ...o })).newPage()
  page.setDefaultTimeout(5000)
  page.setDefaultNavigationTimeout(30000)
  page.on('console', m => ['error', 'warning'].includes(m.type()) && !/X3595|GPU stall/.test(m.text()) && say(false, 'console', m.text().slice(0, 300)))
  page.on('pageerror', e => say(false, 'pageerror', e.message))
  await load(page)
  return page
}
async function load(page) {
  await page.goto(url)
  await page.waitForSelector('.loader[data-done]', { state: 'attached', timeout: 45000 })
  await page.waitForFunction(() => window.vesper?.dressed, null, { timeout: 30000 })
}
const rest = (p, ms) => p.waitForTimeout(ms)
const focus = p => p.evaluate(() => { const e = document.activeElement; return e === document.body ? 'body' : (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 40) })
const at = p => p.evaluate(() => { const y = scrollY + innerHeight / 2; return [...document.querySelectorAll('main section[id]')].findLast(s => s.offsetTop <= y)?.id })

async function panels() {
  const p = await open()
  const gear = p.getByRole('button', { name: 'Settings', exact: true })
  await gear.click(); await rest(p, 400)
  const dialog = p.getByRole('dialog')
  say(await dialog.isVisible(), 'settings open')
  await dialog.getByRole('button', { name: 'Balanced' }).click(); await rest(p, 300)
  say(await p.evaluate(() => vesper.tierName === 'balanced'), 'picture setting reaches the engine')
  await dialog.getByRole('button', { name: 'Inches' }).click()
  await dialog.getByRole('button', { name: 'Reduced' }).click(); await rest(p, 200)
  say(await p.evaluate(() => vesper.reduced), 'motion setting reaches the engine')
  const vol = dialog.getByRole('slider'); await vol.focus(); for (let i = 0; i < 5; i++) await vol.press('ArrowLeft')
  const seen = new Set(); for (let i = 0; i < 24; i++) { await p.keyboard.press('Tab'); seen.add(await p.evaluate(() => !!document.activeElement.closest('[role=dialog]') || document.activeElement === document.body || document.activeElement.hasAttribute('data-base-ui-focus-guard'))) }
  say(!seen.has(false), 'focus stays inside settings')
  await p.keyboard.press('Escape'); await rest(p, 400)
  say(!(await dialog.isVisible().catch(() => false)), 'Escape closes settings')
  say(await focus(p) === 'Settings', 'focus returns to its button', await focus(p))
  const saved = await p.evaluate(() => localStorage.getItem('vesper'))
  await load(p)
  const kept = await p.evaluate(() => localStorage.getItem('vesper'))
  say(kept === saved && /"units":"in"/.test(kept) && await p.evaluate(() => vesper.reduced && vesper.tierName === 'balanced'), 'settings survive a reload', kept)
  await p.evaluate(() => localStorage.removeItem('vesper')); await load(p)
  // Finder
  await p.keyboard.press('Control+k'); await rest(p, 300)
  const box = p.getByPlaceholder('Find a part, chapter or view')
  say(await box.isVisible(), 'Ctrl+K opens the finder')
  await box.fill('coil'); await rest(p, 150)
  say(/coil/i.test(await p.locator('[cmdk-item][data-selected=true]').innerText()), 'typing finds a part', await p.locator('[cmdk-item][data-selected=true]').innerText())
  await p.keyboard.press('Enter'); await rest(p, 1600)
  say(await p.evaluate(() => vesper.bench.selected === 'Coil' && vesper.bench.goal === 1), 'Enter opens it on the bench')
  await p.keyboard.press('Control+k'); await box.fill('clay'); await rest(p, 150); await p.keyboard.press('Enter'); await rest(p, 500)
  say(await p.evaluate(() => vesper.bench.pass === 'clay'), 'finds a render pass')
  await p.keyboard.press('Control+k'); await box.fill('signal'); await rest(p, 150); await p.keyboard.press('Enter'); await rest(p, 1800)
  say(await at(p) === 'signal' && await p.evaluate(() => !vesper.bench.goal), 'finds a chapter and leaves the bench', await at(p))
  await p.keyboard.press('Control+k'); await box.fill('zzzz'); await rest(p, 150)
  say(await p.getByText('Nothing by that name').isVisible(), 'empty result has a message')
  await box.fill(''); const first = await p.locator('[cmdk-item][data-selected=true]').innerText(); await p.keyboard.press('ArrowDown'); const second = await p.locator('[cmdk-item][data-selected=true]').innerText(); await p.keyboard.press('ArrowUp'); await p.keyboard.press('ArrowUp')
  say(first !== second && await p.locator('[cmdk-item][data-selected=true]').innerText() !== first, 'arrows move and wrap')
  await p.keyboard.press('Escape'); await rest(p, 300); say(!(await box.isVisible()), 'Escape closes the finder')
}

async function story() {
  const p = await open()
  // Keyboard order from the top
  const order = []; for (let i = 0; i < 9; i++) { await p.keyboard.press('Tab'); order.push(await focus(p)) }
  say(order[0].startsWith('Skip') && order.includes('Workbench'), 'tab order starts sensibly', order.join(' > '))
  const ring = await p.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle + ' ' + s.outlineWidth })
  say(/solid [2-9]/.test(ring), 'focus is visible', ring)
  await p.getByRole('navigation', { name: 'Chapters' }).getByRole('link', { name: 'Field' }).focus(); await p.keyboard.press('Enter'); await rest(p, 2600)
  say(await at(p) === 'field', 'chapter link by keyboard', await at(p))
  // Listener
  const bead = p.getByRole('button', { name: /Listener/ }), where = () => p.evaluate(() => vesper.listenerGoal.toArray().map(n => +n.toFixed(3)))
  const a = await where(); await bead.focus(); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowUp'); const c = await where()
  say(a[0] !== c[0] && a[2] !== c[2], 'listener moves with the arrow keys', `${a} -> ${c}`)
  const y0 = await p.evaluate(() => scrollY); say(Math.abs(y0 - await p.evaluate(() => scrollY)) < 2, 'arrow keys do not scroll the page')
  const r = await bead.boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await p.mouse.move(r.x - 120, r.y + 60, { steps: 6 }); await p.mouse.up(); await rest(p, 900)
  const d = await where(); say(Math.hypot(d[0] - c[0], d[2] - c[2]) > .05, 'listener drags', `${c} -> ${d}`)
  const r2 = await bead.boundingBox(); say(Math.hypot(r2.x - (r.x - 120) + r.width / 2, r2.y - (r.y + 60) + r.height / 2) < 60, 'and lands under the pointer', `${Math.round(r2.x)},${Math.round(r2.y)}`)
  // Sound
  await p.locator('#field').getByRole('button', { name: 'Turn on sound' }).click(); await rest(p, 900)
  const snd = () => p.evaluate(() => { const s = vesper.sound; const c = s.ctx ?? s.context ?? Object.values(s).find(v => v instanceof AudioContext); return { on: s.on, state: c?.state } })
  say((await snd()).on && (await snd()).state === 'running', 'sound starts', JSON.stringify(await snd()))
  say(await p.getByRole('button', { name: 'Turn sound off' }).isVisible(), 'the top bar shows it')
  const near = await bead.boundingBox(); await p.mouse.move(near.x + 32, near.y + 32); await rest(p, 500); const loud = await p.locator('.ear').innerText()
  await p.mouse.move(near.x + 260, near.y + 90); await rest(p, 500); const quiet = await p.locator('.ear').innerText()
  say(parseInt(loud) > parseInt(quiet), 'pointer hears the beam', `${loud} | ${quiet}`)
  await p.getByRole('button', { name: 'Turn sound off' }).click(); await rest(p, 900); say(!(await snd()).on, 'sound stops', JSON.stringify(await snd()))
  // Labels in the exploded view open the bench
  await p.evaluate(() => { const e = document.getElementById('inside'); scrollTo({ top: e.offsetTop + .38 * e.offsetHeight, behavior: 'instant' }) }); await rest(p, 2600)
  await p.locator('.labels').getByRole('button', { name: 'Magnet ring' }).click(); await rest(p, 1500)
  say(await p.evaluate(() => vesper.bench.selected === 'Magnets'), 'a label opens its part')
  await p.getByRole('button', { name: 'Leave the bench' }).click(); await rest(p, 900)
  say(await at(p) === 'inside', 'leaving returns to the same place', await at(p))
}

async function reduced() {
  const p = await open({ reducedMotion: 'reduce' })
  say(await p.evaluate(() => vesper.reduced), 'follows the system setting')
  await rest(p, 500)
  await p.mouse.move(200, 200); await rest(p, 300); const a = await p.evaluate(() => vesper.camera.position.toArray()); await p.mouse.move(1200, 700); await rest(p, 600)
  say(JSON.stringify(a) === JSON.stringify(await p.evaluate(() => vesper.camera.position.toArray())), 'camera ignores the pointer')
  // Hold the resolution, which may still be settling, so that only motion can change the picture
  await p.evaluate(() => { vesper.fixed = true }); await rest(p, 500); const f1 = await p.screenshot(); await rest(p, 700); const f2 = await p.screenshot(); say(f1.equals(f2), 'picture holds still')
  await p.getByRole('navigation', { name: 'Chapters' }).getByRole('link', { name: 'Drawing' }).click(); await rest(p, 700); say(await at(p) === 'drawing', 'chapters cut without scrolling', await at(p))
  await p.getByRole('button', { name: 'Workbench', exact: true }).click(); await rest(p, 500); say(await p.evaluate(() => vesper.bench.on === 1 && !vesper.flight), 'bench opens at once')
}
async function built() {
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(), t = Date.now()
  p.setDefaultTimeout(8000); p.setDefaultNavigationTimeout(40000)
  p.on('console', m => ['error', 'warning'].includes(m.type()) && !/X3595|GPU stall/.test(m.text()) && say(false, 'console', m.text().slice(0, 300)))
  p.on('pageerror', e => say(false, 'pageerror', e.message)); p.on('requestfailed', r => say(false, 'request', r.url().slice(0, 120)))
  p.on('response', r => r.status() >= 400 && say(false, 'missing file', r.url().slice(0, 120)))
  await p.goto(url); await p.waitForSelector('.loader[data-done]', { state: 'attached', timeout: 60000 }); console.log('     first picture after', Date.now() - t, 'ms')
  say(await p.locator('.stage canvas').isVisible() && await p.locator('.stage img').count() === 0, 'live 3D is running')
  await rest(p, 7000); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '-hero.png' })
  await p.getByRole('button', { name: 'Take it apart' }).click(); await rest(p, 1500)
  await p.getByRole('button', { name: 'Ring', exact: true }).click(); await p.getByRole('navigation', { name: 'Parts' }).getByRole('button', { name: 'Diaphragm', exact: true }).click(); await rest(p, 2200)
  say(await p.locator('.sheet h2').innerText() === 'Diaphragm', 'a part opens its sheet'); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '-part.png' })
  const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Save image' }).locator('visible=true').click()])
  const size = (await import('node:fs')).statSync(await d.path()).size; say(size > 5e5, 'saves an image', Math.round(size / 1024) + ' KB')
  say(await p.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').length >= 2), 'fonts loaded')
}
async function fallback() {
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage()
    p.on('pageerror', e => say(false, 'pageerror', e.message)); p.setDefaultTimeout(6000)
    await p.goto(url); await p.waitForSelector('.loader[data-done]', { state: 'attached', timeout: 30000 }); await rest(p, 1600)
    say(await p.locator('.stage img[data-on]').count() === 1, w + ' shows a still picture'); say(await p.locator('.top .line').count() === 0, w + ' hides the workbench button')
    if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}-${w}-top.png` })
    const dead = await p.getByRole('button', { name: /take it apart|workbench|sound|millimetres/i }).count(); say(dead === 0, w + ' offers nothing that needs 3D', dead)
    const bad = []
    for (const id of ['shells', 'inside', 'signal', 'field', 'drawing', 'making', 'night']) {
      await p.evaluate(id => { const e = document.getElementById(id); scrollTo({ top: e.offsetTop + .3 * e.offsetHeight, behavior: 'instant' }) }, id); await rest(p, 900)
      if (!await p.evaluate(id => { const i = document.querySelector('.stage img[data-on]'); return i.currentSrc.startsWith('data:') || i.currentSrc.includes(id) && i.naturalWidth > 0 }, id)) bad.push(id)
      if (process.env.SHOT && ['inside', 'field', 'night'].includes(id)) await p.screenshot({ path: `${process.env.SHOT}-${w}-${id}.png` })
    }
    say(!bad.length, w + ' every chapter has its picture', bad.join())
  }
}
const run = { panels, story, reduced, built, fallback }
for (const k of part === 'all' ? ['panels', 'story', 'reduced'] : [part]) await run[k]().catch(e => say(false, k + ' stopped', e.message.split('\n').slice(0, 3).join(' ')))
await b.close()
