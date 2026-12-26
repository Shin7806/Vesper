// The signal path, drawn as one unbroken line. The delays and wavefronts are calculated, not sketched.
import { forwardRef, useMemo } from 'react'

export const W = 3080, H = 520, MID = 262
const N = 24, ROWS = i => 58 + i * 17.75
const FOCUS = { x: 2110, y: MID }
const music = x => Math.sin(x * .021) * .55 + Math.sin(x * .047 + 1) * .3 + Math.sin(x * .083 + 2.2) * .22
const line = (a, b, f, step = 2) => {
  let d = ''
  for (let x = a; x <= b; x += step) d += `${d ? 'L' : 'M'}${x.toFixed(1)} ${f(x).toFixed(2)}`
  return d
}
const ramp = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

function geometry() {
  const X = 1230                                  // emitter column
  const dist = Array.from({ length: N }, (_, i) => Math.hypot(FOCUS.x - X, FOCUS.y - ROWS(i)))
  const far = Math.max(...dist)
  const source = line(0, 560, x => MID + music(x) * 88 * ramp(x, 0, 90) * (1 - ramp(x, 470, 560)))
  const fan = Array.from({ length: N }, (_, i) => `M560 ${MID}C640 ${MID} 640 ${ROWS(i)} 720 ${ROWS(i)}`).join('')
  // Each copy waits: the nearer an emitter is to the listener, the later it fires
  const copies = Array.from({ length: N }, (_, i) => {
    const start = 780 + (far - dist[i]) * 2.6
    return line(720, X - 10, x => {
      const u = (x - start) / 150
      return ROWS(i) + (u > 0 && u < 1 ? Math.sin(u * Math.PI * 2 * 7) * Math.sin(u * Math.PI) * 6.4 : 0)
    }, 1.6)
  }).join('')
  const starts = Array.from({ length: N }, (_, i) => `${i ? 'L' : 'M'}${(780 + (far - dist[i]) * 2.6).toFixed(1)} ${ROWS(i)}`).join('')
  let fronts = ''
  for (let k = 0; k < 30; k++) for (let i = 0; i < N; i++) {
    const r = dist[i] - 26 - k * 28
    if (r < 16) continue
    const s = dist[i] - r                          // distance left to the listener
    const a = Math.atan2(FOCUS.y - ROWS(i), FOCUS.x - X), w = (11 * s / dist[i] + 7 * Math.exp(-s / 110) + 1) / r
    const p = q => `${(X + 8 + Math.cos(q) * r).toFixed(1)} ${(ROWS(i) + Math.sin(q) * r).toFixed(1)}`
    fronts += `M${p(a - w)}A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${p(a + w)}`
  }
  // In air the carrier falls away and leaves its envelope behind: the music
  const env = x => .55 + .45 * music(x * 1.15)
  const carrier = line(FOCUS.x, 2570, x => MID + Math.sin(x * 1.05) * 70 * env(x) * (1 - ramp(x, 2250, 2540)) * ramp(x, 2110, 2150), .7)
  const heard = line(2240, 2806, x => MID + music(x * 1.15) * 74 * ramp(x, 2240, 2520) * (1 - ramp(x, 2690, 2800)))
  return { X, source, fan, copies, starts, fronts, carrier, heard }
}

const NOTES = [
  [40, 'It starts as music.', 'One ordinary signal comes in through the base.'],
  [770, 'Then it becomes 24.', 'Every emitter gets its own copy. Each copy waits a different fraction of a second.'],
  [1420, 'The waits do the aiming.', 'Waves that left at different moments arrive at one place together. Everywhere else they cancel.'],
  [2130, 'Air turns it back into sound.', 'The beam is ultrasound, too high to hear. Where it is strongest, the air itself bends the wave and the music falls out of it.'],
  [2690, 'One person hears it.', 'Lean out of the beam and it is gone.']
]

export default forwardRef(function Signal(_, ref) {
  const g = useMemo(geometry, [])
  return (
    <div className="strip" ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <defs><clipPath id="pen"><rect x="-20" y="-40" width="0" height={H + 80} /></clipPath></defs>
        <g clipPath="url(#pen)" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <path d={g.source} strokeWidth="2.6" />
          <path d={g.fan} strokeWidth="1" opacity=".55" />
          <path d={g.copies} strokeWidth="1.3" />
          <path d={g.starts} strokeWidth="1" strokeDasharray="2 7" className="lit" />
          {Array.from({ length: N }, (_, i) => <path key={i} d={`M${g.X - 10} ${ROWS(i) - 6.4}h6a6.4 6.4 0 0 1 0 12.8h-6z`} strokeWidth="1.3" className="cup" />)}
          <path d={g.fronts} strokeWidth="1" opacity=".72" />
          <path d={g.carrier} strokeWidth=".9" opacity=".62" />
          <circle cx={FOCUS.x} cy={FOCUS.y} r="7" className="lit" strokeWidth="1.6" />
          <path d={g.heard} strokeWidth="2.6" className="lit" />
          <g strokeWidth="2.2">
            <path d="M2852 392c-22-8-34-30-37-58-4-34-22-50-26-88-6-56 34-104 90-104 60 0 100 46 98 104-2 44-26 62-42 88-14 24-12 62-46 72-14 4-26-6-37-14z" />
            <path d="M2822 236c4-34 28-58 60-58 36 0 60 28 58 62-2 28-20 40-30 58" />
            <path d="M2836 262c14-26 46-34 62-14 16 22-2 44-22 52-20 8-22 22-14 34" />
            <path d="M2806 262c12 4 16 16 10 28" />
          </g>
        </g>
      </svg>
      {NOTES.map(([x, h, t]) => <div className="note" key={x} style={{ left: `calc(${x} * var(--u))` }}><h3>{h}</h3><p>{t}</p></div>)}
    </div>
  )
})
