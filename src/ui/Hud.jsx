import { useEffect, useMemo, useRef } from 'react'
import { getEngine } from '../engine/instance.js'
import { CHAPTERS, sample } from '../engine/timeline.js'
import { act, useVesper } from '../store.js'
import { Mark, Search, SoundOff, SoundOn, Tune } from './icons.jsx'

// Where each chapter reads best. Also used by tools/posters.mjs
export const NAMES = { dusk: 'Sunset', shells: 'Shells', inside: 'Inside', signal: 'Signal', field: 'Field', drawing: 'Drawing', making: 'Making', night: 'Night' }
const REST = { dusk: 0, shells: .06, inside: .36, signal: .08, field: .3, drawing: .35, making: .55, night: .2 }

export function pageProgress() {
  const y = scrollY
  for (let i = CHAPTERS.length - 1; i >= 0; i--) {
    const el = document.getElementById(CHAPTERS[i])
    if (el && y >= el.offsetTop - 1) return i + Math.min(1, (y - el.offsetTop) / el.offsetHeight)
  }
  return 0
}

let leaving = false
export async function goTo(id) {
  const el = document.getElementById(id), i = CHAPTERS.indexOf(id)
  if (!el || leaving) return
  const top = Math.min(el.offsetTop + REST[id] * el.offsetHeight, document.documentElement.scrollHeight - innerHeight)
  const e = getEngine(), far = Math.abs(pageProgress() - i) > 1.3
  if (useVesper.getState().reduced || !e || useVesper.getState().failed) return scrollTo({ top, behavior: 'instant' })
  if (!far) return scrollTo({ top, behavior: 'smooth' })
  // Long jumps cut through black, like an edit
  leaving = true
  document.documentElement.dataset.cut = ''
  e.veilGoal = 1
  await new Promise(r => setTimeout(r, 340))
  scrollTo({ top, behavior: 'instant' })
  e.jump(pageProgress())
  e.veilGoal = 0
  delete document.documentElement.dataset.cut
  leaving = false
}

// The way through the page is the path of the sun. The curve is read from the lighting timeline.
function Evening() {
  const chapter = useVesper(s => s.chapter)
  const sun = useRef(null), read = useRef(null)
  const VW = 320, VH = 58, HY = 13
  const x = p => 8 + p / 7.42 * (VW - 16), y = a => HY + -a / 18 * (VH - HY - 9) + (a > -1.5 ? -5 : 0)
  const curve = useMemo(() => {
    let d = ''
    for (let p = 0; p <= 7.42; p += .04) d += `${d ? 'L' : 'M'}${x(p).toFixed(1)} ${y(sample(p, false).sun).toFixed(1)}`
    return d
  }, [])
  useEffect(() => {
    let raf
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const e = getEngine(), still = useVesper.getState().failed
      if (!still && e?.state?.sun === undefined) return
      const p = still ? pageProgress() : e.progress, a = still ? sample(p, false).sun : e.state.sun
      sun.current.setAttribute('transform', `translate(${x(Math.min(7.42, p)).toFixed(2)} ${y(a).toFixed(2)})`)
      const text = a > -.75 ? 'Sun on the horizon' : `Sun ${Math.abs(a).toFixed(0)}° below the horizon`
      if (read.current.textContent !== text) read.current.textContent = text
    }
    loop()
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <nav className="evening" aria-label="Chapters">
      <svg viewBox={`0 0 ${VW} ${VH}`} aria-hidden="true">
        <path d={`M0 ${HY}H${VW}`} strokeWidth="1" opacity=".55" />
        <path d={curve} strokeWidth="1" strokeDasharray="1.5 4" />
        {CHAPTERS.map((c, i) => <circle key={c} cx={x(i + REST[c])} cy={y(sample(i + REST[c], false).sun)} r={i === chapter ? 0 : 2.2} className="stop" />)}
        <g ref={sun} className="sun"><circle r="4.6" /></g>
      </svg>
      <ol>{CHAPTERS.map((c, i) => <li key={c} style={{ left: `${x(i + REST[c]) / VW * 100}%` }}><a href={'#' + c} aria-current={i === chapter ? 'location' : undefined}><span>{NAMES[c]}</span></a></li>)}</ol>
      <p><b>{NAMES[CHAPTERS[chapter]]}</b><span ref={read} /></p>
    </nav>
  )
}

export default function Hud() {
  const { bench, sound, ready, failed } = useVesper()
  return (
    <>
      <header className="top">
        <a href="#dusk" className="brand" aria-label="Vesper, back to the start"><Mark /></a>
        <div className="tools">
          <button className="icon" onClick={() => act({ finder: true })} aria-label="Find a part or chapter" title="Find (Ctrl K)"><Search /></button>
          {!failed && <button className="icon" aria-pressed={sound} onClick={() => act({ sound: !sound })} aria-label={sound ? 'Turn sound off' : 'Turn sound on'}>{sound ? <SoundOn /> : <SoundOff />}</button>}
          <button className="icon" onClick={() => act({ settings: true })} aria-label="Settings"><Tune /></button>
          {!failed && <button className="line" disabled={!ready} aria-pressed={bench} onClick={() => act({ bench: !bench, selected: null })}>{bench ? 'Leave the bench' : 'Workbench'}</button>}
        </div>
      </header>
      {!bench && <Evening />}
    </>
  )
}
