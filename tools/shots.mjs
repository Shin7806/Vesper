// node tools/shots.mjs <outdir> <size> <p,p,p...> : captures story frames straight from the engine
import { chromium } from 'playwright'
const [out, size, list, q = 'high'] = process.argv.slice(2)
const [w, h] = size.split('x').map(Number)
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--headless=new', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] })
const page = await b.newPage({ viewport: { width: w, height: h } })
const seen = new Set()
page.on('console', m => { if (process.env.VERBOSE && m.type()==='log') console.log(m.text()); if (['error', 'warning'].includes(m.type()) && !seen.has(m.text())) { seen.add(m.text()); console.log(m.type(), m.text().slice(0, 1800)) } })
page.on('pageerror', e => console.log('pageerror', e.message, e.stack?.split('\n')[1]))
const t = Date.now()
await page.goto('http://localhost:5190/tools/lab.html?q=' + q)
try { await page.waitForFunction('window.ok', null, { timeout: 45000 }) } catch { console.log('never became ready') }
console.log('ready', Date.now() - t, 'ms')
for (const p of list.split(',')) {
  await page.evaluate(p => window.shot?.(p), +p)
  await page.screenshot({ path: `${out}/${w}-${p}.png` })
}
console.log(await page.evaluate(() => ({ gpu: e.renderer.getContext().getParameter(e.renderer.getContext().RENDERER), calls: e.renderer.info.render.calls, tris: e.renderer.info.render.triangles })))
await b.close()
