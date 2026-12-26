// node tools/posters.mjs [url] : renders the still pictures used when live 3D is unavailable, and the share image
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
const url = process.argv[2] ?? 'http://localhost:5190/'
const SHOTS = { dusk: 0, shells: 1.06, inside: 2.38, signal: 3.4, field: 4.3, drawing: 5.35, making: 6.5, night: 7.42 }
mkdirSync('public/posters', { recursive: true })
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--headless=new', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--force_high_performance_gpu'] })
for (const [w, h, end] of [[1600, 900, ''], [480, 900, '-tall'], [1200, 630, 'og']]) {
  const page = await b.newPage({ viewport: { width: w, height: h } })
  await page.addInitScript(() => localStorage.setItem('vesper', JSON.stringify({ quality: 'high' })))
  await page.goto(url)
  await page.waitForFunction(() => window.vesper?.dressed, null, { timeout: 40000 })
  const list = end === 'og' ? { dusk: 0 } : SHOTS
  for (const [name, p] of Object.entries(list)) {
    const data = await page.evaluate(async ([p, scale, type]) => {
      const e = window.vesper
      Object.assign(e, { paused: true, fixed: true, forced: scale, intro: 1, trim: 0 })
      e.pointer.set(0, 0); e.sway.set(0, 0)
      e.resize(); e.jump(p); e.sync(0); e.render()
      const blob = await new Promise(r => e.canvas.toBlob(r, type, .86))
      return new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(blob) })
    }, [p, end === '-tall' ? 1.8 : end === 'og' ? 1 : 1.2, end === 'og' ? 'image/jpeg' : 'image/webp'])
    const file = end === 'og' ? 'public/og.jpg' : `public/posters/${name}${end}.webp`
    writeFileSync(file, Buffer.from(data, 'base64'))
    console.log(file, Math.round(data.length * .75 / 1024) + ' KB')
  }
  await page.close()
}
await b.close()
