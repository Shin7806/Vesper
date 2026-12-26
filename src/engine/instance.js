import { Engine } from './engine.js'
import { Sound } from './audio.js'
import { useVesper, act } from '../store.js'

export const sound = new Sound()
let engine = null
export const getEngine = () => engine

const embedded = id => document.getElementById(id)?.textContent
const asset = path => new URL(path, document.baseURI).href

export async function boot(canvas) {
  const s = useVesper.getState()
  engine = new Engine(canvas, {
    quality: s.quality, reduced: s.reduced, sound,
    assets: {
      model: embedded('vesper-model') || asset('models/vesper.glb'), lite: embedded('vesper-model') || asset('models/vesper-lite.glb'),
      ring: embedded('vesper-ring') || asset('textures/board-ring.webp'), main: embedded('vesper-main') || asset('textures/board-main.webp')
    }
  })
  await engine.load(p => act({ progress: p }))
  sync(useVesper.getState())
  useVesper.subscribe(sync)
  addEventListener('resize', () => engine.resize())
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'touch') engine.pointer.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2)
  }, { passive: true })
  document.addEventListener('visibilitychange', () => sound.pause(document.hidden))
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); act({ failed: true, bench: false }) })
  engine.start()
  if (import.meta.env.DEV || import.meta.env.VITE_INSPECT) window.vesper = engine
  return engine
}

let last = {}
function sync(s) {
  const b = engine.bench
  if (s.quality !== last.quality && last.quality) engine.setTier(s.quality)
  if (s.glaze !== last.glaze) engine.setGlaze(s.glaze)
  engine.reduced = s.reduced
  if (s.bench !== last.bench && (s.bench || last.bench)) {
    last = { ...last, bench: s.bench }      // act() below calls back into this function
    engine.setBench(s.bench)
    if (s.bench) act({ explode: b.explode, cut: 0, pass: 'lit', sun: Math.round(b.sunShown * 2) / 2 })
  }
  const now = useVesper.getState()
  Object.assign(b, { explode: now.explode, cut: now.cut, pass: now.pass, sun: now.sun, selected: now.selected, hover: now.hover })
  if (now.selected !== last.selected && now.selected && now.bench) engine.frame(now.selected)
  // Letting go of a part steps back to the whole instrument
  if (last.selected && !now.selected && now.bench && last.bench) engine.frame('whole')
  sound.set({ on: now.sound, volume: now.volume })
  last = now
}
