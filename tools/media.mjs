// node tools/media.mjs stills|ui|film|apart|turn|waves [folder] : pictures and clips for the README and portfolio.
// Needs `npm run dev` and, for clips, ffmpeg. Every frame is drawn by the site's own renderer at a fixed time step.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
const [what = 'stills', out = 'media'] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--headless=new', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--force_high_performance_gpu'] })
const open = async (w, h) => {
  const page = await b.newPage({ viewport: { width: w, height: h } })
  await page.addInitScript(() => localStorage.setItem('vesper', JSON.stringify({ quality: 'high' })))
  await page.goto(process.env.URL_VESPER ?? 'http://localhost:5190/')
  await page.waitForFunction(() => window.vesper?.dressed, null, { timeout: 40000 })
  await page.evaluate(() => {
    const e = window.vesper
    Object.assign(e, { paused: true, fixed: true, forced: 1, intro: 1, trim: 0 })
    e.pointer.set(0, 0); e.sway.set(0, 0); e.resize()
    window.beats = []
    Object.defineProperty(e.sound, 'ages', { get: () => window.beats.map(t => e.clock - t).filter(a => a >= 0 && a < 6).slice(-4) })
    // One frame. p: place in the story. bench: hand control to the workbench. cam: a camera of our own.
    window.shoot = async ({ p, dt = 0, bench, cam, beat, type = 'image/jpeg', q = .95 }) => {
      e.clock += dt
      if (beat !== undefined) window.beats = [-4, -3, -2, -1, 0, 1, 2, 3].map(k => e.clock - beat + k * 1.5)
      if (p !== undefined) e.jump(p)
      if (bench) { const { sun, open, ...rest } = bench; Object.assign(e.bench, { on: 1, goal: 1, ...rest }); if (sun !== undefined) e.bench.sun = e.bench.sunShown = sun; if (rest.explode !== undefined) e.bench.explodeShown = rest.explode }
      e.sync(dt)
      if (cam) { e.current = e.camPose({ x: 0, z: 0, fov: 26, sx: .5, sy: .5, ap: .2, fz: 0, ...cam }); e.place(e.current) }
      e.render()
      const blob = await new Promise(r => e.canvas.toBlob(r, type, q))
      return new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(blob) })
    }
  })
  return page
}
const shoot = (page, o) => page.evaluate(o => window.shoot(o), o).then(d => Buffer.from(d, 'base64'))
const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10) }
const mix = (a, b, t) => a + (b - a) * t

// Frames go straight into ffmpeg; `args` decide the format
const clip = async (file, w, h, fps, seconds, at, args) => {
  const page = await open(w, h), n = Math.round(seconds * fps)
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(fps), '-i', '-', ...args, `${out}/${file}`], { stdio: ['pipe', 'inherit', 'inherit'] })
  // Run in first, so lights and springs have settled before the first kept frame
  await page.evaluate(() => { vesper.lit = 1 })
  for (let i = 0; i < 45; i++) await shoot(page, { dt: 1 / 30, ...at(0, 0), q: .3 })
  for (let i = 0; i < n; i++) if (!ff.stdin.write(await shoot(page, { dt: 1 / fps, ...at(i / fps, i / n) }))) await new Promise(r => ff.stdin.once('drain', r))
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); await page.close()
  console.log(`${out}/${file}`, n, 'frames')
}
const mp4 = ['-c:v', 'libx264', '-crf', '25', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']
const webp = ['-c:v', 'libwebp_anim', '-quality', '72', '-compression_level', '5', '-loop', '0']

if (what === 'stills') {
  const page = await open(2400, 1200)
  const SHOTS = {
    '01-dusk': { p: 0 },
    '02-shells': { p: 1.06, cam: { az: -24, el: 5, x: -.03, y: .175, w: .36, h: .21, ap: .4 } },
    '03-inside': { p: 2.38 },
    '04-exploded': { p: 2, bench: { sun: -5, explode: 1 }, cam: { az: 50, el: 13, y: .285, x: .02, w: .84, h: .585, ap: .1 } },
    '05-field': { p: 4.3 },
    '06-drawing': { p: 5.35, cam: { az: 0, el: 1, y: .133, w: .5, h: .33, ap: 0 } },
    '07-making': { p: 6.5 },
    '08-night': { p: 7.42, cam: { az: 14, el: 3.4, y: .165, w: .6, h: .40, sy: .54 } },
    '09-folds': { p: 0, bench: { sun: -4, explode: 0 }, cam: { az: 34, el: 6, x: .045, y: .175, w: .15, h: .10, ap: .5, fz: .02 } },
    '10-hinge': { p: 0, bench: { sun: -7, explode: 0 }, cam: { az: -26, el: 9, x: -.055, y: .060, w: .19, h: .115, ap: .4, fz: .03 } },
  }
  for (const [name, o] of Object.entries(SHOTS)) {
    if (!o.bench) await page.evaluate(() => Object.assign(vesper.bench, { on: 0, goal: 0 }))
    await shoot(page, o); writeFileSync(`${out}/${name}.jpg`, await shoot(page, { ...o, q: .92 })); console.log(name)
  }
}
// The interface itself, as a visitor sees it
if (what === 'ui') {
  const go = async (w, h, scale = 1) => {
    const page = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale, isMobile: w < 760, hasTouch: w < 760 })
    await page.addInitScript(() => localStorage.setItem('vesper', JSON.stringify({ quality: 'high' })))
    await page.goto(process.env.URL_VESPER ?? 'http://localhost:5190/')
    await page.waitForFunction(() => window.vesper?.dressed, null, { timeout: 40000 })
    await page.evaluate(() => { Object.assign(vesper, { fixed: true, scale: 1, intro: 1, lit: 1 }); vesper.resize() })
    await page.waitForTimeout(1200)
    return page
  }
  const snap = (page, n) => page.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 90 })
  let page = await go(1600, 900)
  await snap(page, 'ui-opening')
  await page.getByRole('button', { name: 'Workbench', exact: true }).click(); await page.waitForTimeout(2500)
  await page.getByRole('button', { name: 'Ring', exact: true }).click(); await page.getByRole('button', { name: 'Diaphragm' }).click()
  await page.mouse.move(800, 6); await page.waitForTimeout(2500); await snap(page, 'ui-workbench')
  await page.close()
  page = await go(390, 844, 2); await snap(page, 'ui-phone'); await page.close()
}
// The whole evening in one take: hold on a chapter, then travel to the next
const STOPS = [[0, 2.2], [1.06, 1.6], [2.38, 2.6], [4.3, 2], [5.35, 1.4], [6.5, 1.6], [7.42, 2.6]], MOVE = 2
const story = t => {
  for (let i = 0; i < STOPS.length; i++) {
    const [p, hold] = STOPS[i]
    if (t < hold || i === STOPS.length - 1) return p
    t -= hold
    if (t < MOVE) return mix(p, STOPS[i + 1][0], ease(t / MOVE))
    t -= MOVE
  }
}
if (what === 'film') await clip('vesper-film.mp4', 1920, 1080, 30, STOPS.reduce((a, s) => a + s[1], 0) + MOVE * (STOPS.length - 1), t => ({ p: story(t) }), mp4)
if (what === 'apart') await clip('take-apart.webp', 1000, 560, 20, 7, t => {
  const k = t < 3.6 ? ease((t - .3) / 2.6) : 1 - ease((t - 4.1) / 2.5)
  return { p: 1, bench: { sun: -5, explode: k }, cam: { az: mix(26, 50, k), el: mix(9, 13, k), y: mix(.137, .30, k), w: mix(.52, 1.02, k), h: mix(.40, .72, k), ap: .1 } }
}, webp)
if (what === 'turn') await clip('turntable.webp', 800, 560, 20, 8, (t, f) => ({ p: 1, bench: { sun: -6, explode: 0 }, cam: { az: 20 + f * 360, el: 8, y: .137, w: .46, h: .37, ap: .12 } }), webp)
if (what === 'waves') {
  // Notes land at the same place in every loop, so the clip repeats cleanly
  await clip('sound-waves.webp', 1000, 560, 20, 6, t => ({ p: 1, bench: { sun: -7, explode: 0 }, cam: { az: 18, el: 17, y: .115, w: .74, h: .46, ap: .08 }, beat: t }), webp)
}
await b.close()
