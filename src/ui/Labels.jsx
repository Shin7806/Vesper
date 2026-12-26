// Leader lines from the live model to its part names. Clicking a name opens that part on the bench.
import { useEffect, useRef } from 'react'
import { getEngine } from '../engine/instance.js'
import { nodesOf } from '../engine/mechanism.js'
import { PARTS } from '../content/parts.js'
import { act, useVesper } from '../store.js'

const RING = ['Bezel', 'Diaphragm', 'Surround', 'Spider', 'Coil', 'Magnets', 'Emitters', 'Flex', 'Housing', 'Logic', 'Spreader', 'RearPlate']
const RING_FEW = new Set(['Bezel', 'Diaphragm', 'Coil', 'Emitters', 'Housing', 'RearPlate'])
const BASE = ['Yoke', 'Dial', 'Deck', 'DialCore', 'Board', 'Cells', 'Ballast', 'Keel', 'Foot']
const between = (p, a, b, f = .035) => Math.min(1, Math.max(0, Math.min((p - a) / f, (b - p) / f)))

export default function Labels() {
  const box = useRef(null), lines = useRef(null)
  const ready = useVesper(s => s.ready)
  useEffect(() => {
    const engine = getEngine()
    if (!ready || !engine) return
    const items = [...RING.map(id => ({ id, set: 'ring' })), ...BASE.map(id => ({ id, set: 'base' }))]
    items.forEach((it, i) => {
      it.el = box.current.children[i]
      it.path = lines.current.children[i]
    })
    const measure = () => items.forEach(it => { it.w = it.el.offsetWidth })
    measure()
    document.fonts.ready.then(measure)
    addEventListener('resize', measure)
    let shown = true
    const tick = e => {
      const p = e.progress, off = e.bench.goal || e.bench.on > .02
      const g = e.goal, ring = off || g < 2.15 || g > 2.54 ? 0 : between(p, 2.24, 2.51), base = off || g < 2.68 || g > 2.92 ? 0 : between(p, 2.745, 2.865)
      if (ring + base === 0) {
        if (shown) { box.current.style.visibility = lines.current.style.visibility = 'hidden'; shown = false }
        return
      }
      shown = true
      box.current.style.visibility = lines.current.style.visibility = 'visible'
      const narrow = innerWidth < 760
      for (const set of ['ring', 'base']) {
        const a = set === 'ring' ? ring : base
        const list = items.filter(i => i.set === set)
        for (const it of list) {
          const on = a > 0 && !(narrow && set === 'ring' && !RING_FEW.has(it.id))
          it.el.style.opacity = it.path.style.opacity = on ? a : 0
          it.el.style.pointerEvents = a > .5 && on ? 'auto' : 'none'
          it.el.tabIndex = a > .5 && on ? 0 : -1
          it.on = on
          if (!on) continue
          const name = nodesOf(it.id)[0], part = e.parts.get(name), v = e.anchor(name)
          if (set === 'ring') v.y += part.size.y * .5
          else v.x += part.size.x * .5
          it.at = e.project(v)
        }
        const live = list.filter(i => i.on)
        if (!live.length) continue
        if (set === 'ring') {
          live.sort((x, y) => x.at.x - y.at.x)
          // Two rows. A leader from the upper row has to pass the name before it, so names slide until it can.
          const low = Math.min(...live.map(i => i.at.y)) - 46, gap = narrow ? 30 : 36
          const x = []
          live.forEach((it, i) => {
            const a = live[i - 1], b = live[i - 2]
            x[i] = Math.max(it.at.x - 9, a ? x[i - 1] + (i % 2 ? (narrow ? 8 : 12) : a.w - 8) : 10, b ? x[i - 2] + b.w + 2 : 10)
          })
          const drift = live.reduce((n, it, i) => n + x[i] - it.at.x + 9, 0) / live.length
          const last = live.length - 1, over = x[last] + live[last].w + 10 - innerWidth
          const shift = Math.min(x[0] - 6, Math.max(drift, over))
          live.forEach((it, i) => {
            const y = low - (i % 2 ? 0 : gap), at = x[i] - shift
            it.el.style.transform = `translate(${at}px,${y - 24}px)`
            it.path.setAttribute('d', `M${at + 9} ${y}V${low + 10}L${it.at.x} ${Math.max(low + 26, it.at.y - 5)}V${it.at.y - 5}`)
          })
        } else {
          live.sort((x, y) => x.at.y - y.at.y)
          const x = Math.min(innerWidth - 130, Math.max(...live.map(i => i.at.x)) + (narrow ? 18 : 90))
          let last = -99
          for (const it of live) {
            const y = Math.max(it.at.y, last + 30)
            last = y
            it.el.style.transform = `translate(${x + 10}px,${y - 13}px)`
            it.path.setAttribute('d', `M${it.at.x + 4} ${it.at.y}L${x - 24} ${y}H${x + 4}`)
          }
        }
      }
    }
    engine.listeners.add(tick)
    return () => { engine.listeners.delete(tick); removeEventListener('resize', measure) }
  }, [ready])
  const ids = [...RING, ...BASE]
  return (
    <div className="labels">
      <svg ref={lines} aria-hidden="true">{ids.map(id => <path key={id} />)}</svg>
      <div ref={box}>
        {ids.map(id => <button key={id} tabIndex={-1} onClick={() => act({ bench: true, selected: id })} onPointerEnter={() => { getEngine().spot = id }} onPointerLeave={() => { getEngine().spot = null }}>{PARTS[id].name}</button>)}
      </div>
    </div>
  )
}
