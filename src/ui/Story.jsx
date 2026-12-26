import { useEffect, useRef } from 'react'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { Toggle } from '@base-ui/react/toggle'
import { getEngine } from '../engine/instance.js'
import { NEIGHBOURS } from '../engine/engine.js'
import { LEVEL } from '../engine/water.js'
import { COMPONENTS, STATS } from '../content/parts.js'
import { act, useVesper } from '../store.js'
import Signal, { W } from './Signal.jsx'

const n = new Intl.NumberFormat('en')

// A block of copy that is centred on screen when the page reaches `at` within its chapter
const Beat = ({ at, right, children }) => <div className={'beat' + (right ? ' right' : '')} style={{ '--at': at }}>{children}</div>

export default function Story() {
  const still = useVesper(s => s.failed)
  return (
    <main id="story">
      <section id="dusk" aria-labelledby="title">
        <h1 id="title" className="sr">Vesper / 01</h1>
        <div className="opening">
          <p className="lead">A listening instrument for shared rooms. It aims sound at one person, and the rest of the table stays quiet.</p>
          {still ? <p className="small">This browser cannot draw live 3D, so the story is told in still pictures.</p> : <div className="actions">
            <button className="solid" onClick={() => act({ bench: true })}>Take it apart</button>
            <SoundButton />
          </div>}
        </div>
      </section>

      <section id="shells">
        <Beat at={.06}>
          <h2>Porcelain, hung like a wing</h2>
          <p>Each shell is one hollow crescent of glazed clay, 2.7 mm thick. Clay cracks if you bolt it, so it hangs from a frame of ribs and stringers inside. Iron flecks show through the glaze.</p>
        </Beat>
        <Beat at={.38}>
          <h2>Thirty teeth and a spring</h2>
          <p>A brass gear in each barrel takes the drive. The spring beside it carries the weight, so the motor only has to steer.</p>
        </Beat>
        <Beat at={.72}>
          <h2>Open means listening</h2>
          <p>At 20 degrees the shells clear the ring and the amber seams come up. Closing them is the off switch.</p>
        </Beat>
      </section>

      <section id="inside">
        <div className="caption" ref={useWhile(p => between(p, 2.2, 2.5, .04))}><div>
          <h2>Everything inside the ring</h2>
          <p>Twelve layers on one axis.{!still && ' Pick a name to hold that part.'}</p>
        </div></div>
        <Beat at={.6}>
          <h2>One driver per emitter</h2>
          <p>The logic board is a ring too. Twenty-four identical channels sit around it, each wired to the emitter directly in front.</p>
        </Beat>
        <Beat at={.8}>
          <h2>The base is mostly ballast</h2>
          <p>Swinging shells want to tip the thing over. A brass plate sits under the cells to stop them.</p>
        </Beat>
      </section>

      <SignalPath />
      <Field />

      <section id="drawing" data-tone="paper">
        <div className="hold">
          <div className="side">
            <h2>Drawn by the model</h2>
            <p>This is the same live scene. A shader finds every edge and inks it, so the drawing cannot disagree with the object.</p>
            {!still && <Units />}
          </div>
        </div>
      </section>

      <section id="making">
        <div className="hold">
          <PassNames />
          <div className="making">
            <h2>How it is made</h2>
            <p>The full model has {n.format(STATS.triangles)} triangles in {COMPONENTS} components, built in Blender from Python scripts. Lathe marks, glaze flecks and woven cloth are calculated per pixel, so they stay sharp however close you get.</p>
          </div>
        </div>
      </section>

      <section id="night">
        <div className="closing">
          <h2>{still ? 'Good night' : 'Now you hold it'}</h2>
          <p>{still ? 'Open this page in a browser with WebGL to turn it, cut it in half and pull it apart.' : 'Turn it, cut it in half, pull it apart, change the hour.'}</p>
          <div className="actions">
            {!still && <button className="solid" onClick={() => act({ bench: true })}>Open the workbench</button>}
            <a className="quiet" href="#dusk">Back to sunset</a>
          </div>
          <div className="foot">
            <p className="credit">Designed, modelled and built by <a href="https://dhruvpoddar.is-a.dev/" target="_blank" rel="noreferrer">Dhruv Poddar</a><span><a href="https://www.linkedin.com/in/dhruvpoddar/" target="_blank" rel="noreferrer">LinkedIn</a><a href="https://github.com/Shin7806/Vesper" target="_blank" rel="noreferrer">Source on GitHub</a></span></p>
            <p className="small">Vesper / 01 is a concept. The model is built for the eye, not for manufacture, and private listening at this size is a proposal rather than a tested result.</p>
          </div>
        </div>
      </section>
    </main>
  )
}

const between = (p, a, b, f) => Math.min(1, Math.max(0, Math.min((p - a) / f, (b - p) / f)))

// Ties an element's opacity to the film, for copy that belongs to a moment and not to a place on the page
function useWhile(amount) {
  const ref = useRef(null), ready = useVesper(s => s.ready)
  useEffect(() => {
    const e = getEngine()
    if (!ready || !e) return
    let last = null
    const tick = () => {
      const a = amount(e.goal, e.state)
      if (a !== last) { last = a; ref.current.style.opacity = a }
    }
    e.listeners.add(tick)
    return () => e.listeners.delete(tick)
  }, [ready])
  return ref
}

function PassNames() {
  const ref = useWhile((p, s) => s.draw > .02 ? 0 : between(s.bands, .5, 1.45, .4))
  return <div className="passes" aria-hidden="true" ref={ref}><span>Wireframe</span><span>Clay</span><span>Occlusion</span><span>Normals</span><span>Lit</span></div>
}

export function SoundButton() {
  const on = useVesper(s => s.sound)
  return <button className="quiet" aria-pressed={on} onClick={() => act({ sound: !on })}>{on ? 'Sound is on' : 'Turn on sound'}</button>
}

export function Units() {
  const units = useVesper(s => s.units)
  return (
    <ToggleGroup className="segmented" value={[units]} onValueChange={v => v[0] && act({ units: v[0] })} aria-label="Units">
      <Toggle value="mm">Millimetres</Toggle><Toggle value="in">Inches</Toggle>
    </ToggleGroup>
  )
}

function SignalPath() {
  const section = useRef(null), strip = useRef(null)
  useEffect(() => {
    let raf = 0
    const rect = strip.current.querySelector('#pen rect'), title = section.current.querySelector('h2')
    const update = () => {
      raf = 0
      const r = section.current.getBoundingClientRect(), h = innerHeight
      if (r.top > h || r.bottom < 0) return
      title.style.opacity = Math.min(1, Math.max(0, 1 - (h - r.bottom) / 70))
      const t = Math.min(1, Math.max(0, (h * .55 - r.top) / (r.height - h * .75)))
      const u = strip.current.offsetWidth / W, view = innerWidth / u
      const pen = 120 + t * (W - 100)
      const pan = Math.min(W - view + 40, Math.max(-view * .07, pen - view * .74))
      strip.current.style.transform = `translate3d(${-pan * u}px,0,0)`
      rect.setAttribute('width', pen + 20)
      strip.current.style.setProperty('--pen', pen)
      strip.current.querySelectorAll('.note').forEach((el, i) => { el.dataset.on = pen > [120, 860, 1560, 2260, 2790][i] })
    }
    const ask = () => { raf ||= requestAnimationFrame(update) }
    addEventListener('scroll', ask, { passive: true })
    addEventListener('resize', ask)
    update()
    return () => { removeEventListener('scroll', ask); removeEventListener('resize', ask); cancelAnimationFrame(raf) }
  }, [])
  return (
    <section id="signal" ref={section}>
      <div className="hold clip">
        <h2>How sound finds one person</h2>
        <Signal ref={strip} />
      </div>
    </section>
  )
}

function Field() {
  const handle = useRef(null), tags = useRef(null), ear = useRef(null)
  const ready = useVesper(s => s.ready), still = useVesper(s => s.failed)
  useEffect(() => {
    const e = getEngine()
    if (!ready || !e) return
    const el = handle.current
    let live = null, mouse = null
    const tick = () => {
      const on = e.state.field > .6 && !e.bench.goal
      if (on !== live) { live = on; tags.current.dataset.on = on; el.tabIndex = on ? 0 : -1; if (!on) e.earAt = null }
      if (!on) return
      const p = e.project(e.beads.listener.mesh.position)
      el.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-50%)`
      NEIGHBOURS.forEach((v, i) => {
        const q = e.project(v.clone().setY(LEVEL)), t = tags.current.children[i + 1]
        t.style.transform = `translate(${Math.max(34, Math.min(innerWidth - 34, q.x))}px,${q.y + 14}px) translate(-50%,0)`
        t.textContent = `${Math.round(e.levelAt(v))} dB`
      })
      if (mouse) {
        const w = e.onWater(mouse.x, mouse.y)
        const inside = w && w.z > .1 && w.z < 1.25 && Math.abs(w.x) < .72
        e.earAt = inside ? w : null
        ear.current.style.opacity = inside ? 1 : 0
        if (inside) {
          ear.current.style.transform = `translate(${mouse.x + 16}px,${mouse.y + 16}px)`
          ear.current.textContent = `${Math.round(e.levelAt(w))} dB here`
        }
      }
    }
    const move = ev => { mouse = ev.pointerType === 'mouse' && !drag ? { x: ev.clientX, y: ev.clientY } : null; if (!mouse) ear.current.style.opacity = 0 }
    let drag = false
    const down = ev => { drag = true; el.setPointerCapture(ev.pointerId); el.dataset.drag = true }
    const slide = ev => { if (!drag) return; const w = e.onWater(ev.clientX, ev.clientY); if (w) e.moveListener(w) }
    const up = () => { drag = false; delete el.dataset.drag }
    const key = ev => {
      const d = { ArrowLeft: [.04, 0], ArrowRight: [-.04, 0], ArrowUp: [0, .05], ArrowDown: [0, -.05] }[ev.key]
      if (!d) return
      ev.preventDefault()
      ev.stopPropagation()
      e.moveListener(e.listenerGoal.clone().add({ x: d[0], y: 0, z: d[1] }))
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', slide)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('keydown', key)
    addEventListener('pointermove', move, { passive: true })
    e.listeners.add(tick)
    return () => { e.listeners.delete(tick); removeEventListener('pointermove', move) }
  }, [ready])
  return (
    <section id="field">
      <div className="hold">
        <div className="side">
          <h2>{still ? 'One bright path' : 'Move the listener'}</h2>
          <p>{still ? 'The lit bead is the listener, and the array aims at it. The three other beads are people nearby, where the sound is far quieter.' : 'Drag the lit bead and the array re-aims in real time. The three other beads are people nearby, and the figures show how much quieter it is where they sit.'}</p>
          {!still && <SoundButton />}
          <p className="small">Calculated from the positions of all 24 emitters. What you hear follows the square of the beam. Ripples are drawn about 2.4 times longer than a 40 kHz wave so you can see them.{!still && ' With sound on, your pointer is your ear.'}</p>
        </div>
      </div>
      <div className="fieldtags" ref={tags} data-on="false">
        <button ref={handle} className="listener" tabIndex={-1} aria-label="Listener. Use the arrow keys to move." />
        <span className="db" /><span className="db" /><span className="db" />
        <span className="ear" ref={ear} />
      </div>
    </section>
  )
}
