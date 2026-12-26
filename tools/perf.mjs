// node tools/perf.mjs <WxH> [url] : load time, then frame time per chapter. Run it with no other GPU work going on.
import { chromium } from 'playwright'
const [size = '1440x900', url = 'http://localhost:5190/'] = process.argv.slice(2)
const [w, h] = size.split('x').map(Number), phone = w < 600
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: !process.env.HEADED, args: [...(process.env.HEADED ? [] : ['--headless=new']), '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', ...(process.env.GPU ? ['--force_high_performance_gpu'] : [])] })
const page = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? 3 : 1, hasTouch: phone, isMobile: phone })
const t0 = Date.now()
await page.goto(url)
await page.waitForSelector('.loader[data-done]', { state: 'attached', timeout: 60000 })
console.log('ready after', Date.now() - t0, 'ms')
console.log(await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), x = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(x.UNMASKED_RENDERER_WEBGL) }))
await page.waitForFunction(() => !window.vesper || vesper.dressed, null, { timeout: 30000 }); console.log('fully lit after', Date.now() - t0, 'ms'); await page.waitForTimeout(3000)
for (const [id, f] of [['dusk', 0], ['shells', .06], ['inside', .38], ['inside', .93], ['signal', .5], ['field', .3], ['drawing', .35], ['making', .5], ['night', .4]]) {
  const r = await page.evaluate(async ([id, f]) => {
    const e = document.getElementById(id)
    scrollTo({ top: e.offsetTop + f * e.offsetHeight, behavior: 'instant' })
    await new Promise(r => setTimeout(r, 700))
    const t = []
    await new Promise(done => { let last = performance.now(); const go = now => { t.push(now - last); last = now; t.length < 90 && performance.now() - s < 2600 ? requestAnimationFrame(go) : done() }; const s = performance.now(); requestAnimationFrame(go) })
    t.sort((a, b) => a - b)
    const v = window.vesper, i = v?.renderer.info.render
    return { med: t[t.length >> 1].toFixed(1), p95: t[Math.floor(t.length * .95)].toFixed(1), tier: v?.tierName, scale: v?.scale.toFixed(2), trim: v?.trim, gpu: v?.cost?.toFixed(1), px: v?.size.join('x'), calls: i?.calls, tris: i?.triangles }
  }, [id, f])
  console.log(id.padEnd(8), f, JSON.stringify(r))
}
await b.close()
