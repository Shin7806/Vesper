// Dimension lines that stay attached to the drawing. Figures come from the exported model.
import { useEffect, useRef } from 'react'
import * as T from 'three'
import NumberFlow from '@number-flow/react'
import { getEngine } from '../engine/instance.js'
import { STATS } from '../content/parts.js'
import { useVesper } from '../store.js'

const [W, H, D] = STATS.size
export function Length({ mm }) {
  const units = useVesper(s => s.units)
  return <NumberFlow value={units === 'mm' ? mm : mm / 25.4} suffix={units === 'mm' ? ' mm' : ' in'} format={{ minimumFractionDigits: units === 'mm' ? 1 : 2, maximumFractionDigits: units === 'mm' ? 1 : 2 }} />
}

export default function Dimensions() {
  const root = useRef(null)
  const ready = useVesper(s => s.ready)
  useEffect(() => {
    const engine = getEngine()
    if (!ready || !engine) return
    const [svg, ...tags] = root.current.children
    const [w, h, d, bore] = svg.children
    const v = new T.Vector3()
    let shown = true
    const at = (x, y, z) => engine.project(v.set(x, y, z))
    const tick = e => {
      const s = e.state, on = !e.bench.goal && s.draw > .97
      if (on !== shown) { shown = on; root.current.dataset.on = on }
      if (!on) return
      const { min, max } = e.bounds
      const front = Math.max(0, 1 - s.az / 14), side = Math.max(0, (s.az - 76) / 14)
      const cap = (x1, y1, x2, y2, g) => x1 === x2 ? `M${x1 - 5} ${y1}h10M${x1 - 5} ${y2}h10M${x1} ${y1}V${y2}` : `M${x1} ${y1 - 5}v10M${x2} ${y1 - 5}v10M${x1} ${y1}H${x2}${g ?? ''}`
      const gap = innerWidth < 760 ? 26 : 44
      const l = at(min.x, 0, 0), r = at(max.x, 0, 0), t = at(max.x, max.y, 0)
      const dl = at(0, 0, max.z), dr = at(0, 0, min.z), dt = at(0, max.y, min.z)
      w.setAttribute('d', cap(l.x, l.y + gap, r.x, 0))
      const hx = side > .5 ? dr.x : r.x, hy = side > .5 ? dt.y : t.y
      h.setAttribute('d', cap(hx + gap, l.y, hx + gap, hy))
      d.setAttribute('d', cap(dl.x, l.y + gap, dr.x, 0))
      const b1 = at(-.037, .148, .0286), b2 = at(.037, .148, .0286)
      bore.setAttribute('d', `M${b1.x} ${b1.y}H${b2.x}M${b1.x + 6} ${b1.y - 3.5}L${b1.x} ${b1.y}l6 3.5M${b2.x - 6} ${b2.y - 3.5}L${b2.x} ${b2.y}l-6 3.5`)
      const put = (el, x, y, a) => { el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; el.style.opacity = a }
      w.style.opacity = bore.style.opacity = front
      d.style.opacity = side
      h.style.opacity = Math.max(front, side)
      put(tags[0], (l.x + r.x) / 2, l.y + gap, front)
      put(tags[1], hx + gap, (l.y + hy) / 2, Math.max(front, side))
      if (innerWidth < 760) tags[1].style.transform += ' rotate(-90deg)'      // read from the right, as on a drawing
      put(tags[2], (dl.x + dr.x) / 2, l.y + gap + (side ? 24 : 0), side)
      put(tags[3], (b1.x + b2.x) / 2, b1.y - 17, front)
    }
    engine.listeners.add(tick)
    return () => engine.listeners.delete(tick)
  }, [ready])
  return (
    <div className="dims" ref={root} data-on="false">
      <svg aria-hidden="true"><path /><path /><path /><path /></svg>
      <span className="boxed"><Length mm={W} /></span><span className="boxed"><Length mm={H} /></span><span className="boxed"><Length mm={D} /></span><span><Length mm={74} /></span>
    </div>
  )
}
