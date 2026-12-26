// The workbench: orbit, explode, section, render passes, hour, glaze, and a sheet for every part.
import { useEffect, useRef, useState } from 'react'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { Toggle } from '@base-ui/react/toggle'
import { Tabs } from '@base-ui/react/tabs'
import { Drawer } from '@base-ui/react/drawer'
import NumberFlow, { NumberFlowGroup } from '@number-flow/react'
import { getEngine } from '../engine/instance.js'
import { GROUPS } from '../engine/mechanism.js'
import { PARTS } from '../content/parts.js'
import { act, useVesper } from '../store.js'
import { Chevron, Close, Parts as PartsIcon, Save } from './icons.jsx'
import Slide from './Slide.jsx'

export const PASS_NAMES = [['lit', 'Lit'], ['clay', 'Clay'], ['wire', 'Wire'], ['occlusion', 'Occlusion'], ['normals', 'Normals'], ['parts', 'Parts'], ['drawing', 'Drawing']]
const GLAZE = [['bone', 'Bone', '#ece7dc'], ['dusk', 'Dusk', '#c98f86'], ['slate', 'Slate', '#5b6f82'], ['ink', 'Ink', '#1c2127']]

const percent = v => Math.round(v * 100) + '%'
const Explode = () => { const v = useVesper(s => s.explode); return <Slide kind="apart" label="Take apart" value={v} onChange={explode => act({ explode })} read={percent(v)} /> }
const Cut = () => { const v = useVesper(s => s.cut); return <Slide kind="cut" label="Cut through" value={v} onChange={cut => act({ cut })} read={percent(v)} /> }
const Hour = () => { const v = useVesper(s => s.sun); return <Slide kind="hour" label="Hour" value={-v} max={18} step={.25} onChange={s => act({ sun: -s })} read={v > -1 ? 'Sunset' : v > -6.5 ? 'Dusk' : v > -12.5 ? 'Late dusk' : 'Night'} /> }

// Each look on a small sample ball, the way a 3D artist compares surfaces
const BALLS = {
  wire: <g className="lines"><circle r="10.5" /><ellipse rx="4.5" ry="10.5" /><ellipse rx="10.5" ry="4" /><path d="M0-10.5v21M-10.5 0h21M-9-5.5H9M-9 5.5H9" /></g>,
  parts: <><path fill="#e8694a" d="M0 0V-11A11 11 0 0 1 9.5 5.5Z" /><path fill="#4aa394" d="M0 0 9.5 5.5A11 11 0 0 1-9.5 5.5Z" /><path fill="#e3b04b" d="M0 0-9.5 5.5A11 11 0 0 1 0-11Z" /></>,
  drawing: <g className="lines"><circle className="paper" r="10.5" /><path d="M-3 10 10-3M1 10.3 10.3 1M5 9.2 9.2 5M-6.5 8.2 8.2-6.5" /></g>
}
function Looks() {
  const pass = useVesper(s => s.pass)
  return (
    <ToggleGroup className="balls" value={[pass]} onValueChange={v => v[0] && act({ pass: v[0] })} aria-label="Look">
      {PASS_NAMES.map(([id, name]) => <Toggle key={id} value={id}><i className={'ball ' + id}>{BALLS[id] && <svg viewBox="-12 -12 24 24" aria-hidden="true">{BALLS[id]}</svg>}</i>{name}</Toggle>)}
    </ToggleGroup>
  )
}
function Glaze() {
  const glaze = useVesper(s => s.glaze)
  return <ToggleGroup className="glazes" value={[glaze]} onValueChange={v => v[0] && act({ glaze: v[0] })} aria-label="Porcelain glaze">{GLAZE.map(([id, name, c]) => <Toggle key={id} value={id} aria-label={name} title={name}><i style={{ background: c }} /></Toggle>)}</ToggleGroup>
}
async function saveImage() {
  const blob = await getEngine().capture()
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'vesper.png'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}

// Three headings that never move. A list drops under one of them: while the pointer is over it, when a part in it
// is chosen anywhere, or for good once its heading is clicked.
const groupOf = id => GROUPS.find(g => g[1].includes(id))?.[0] ?? null
function List({ onPick, always }) {
  const { selected, hover } = useVesper()
  const [held, hold] = useState(always ? { group: groupOf(selected) ?? 'Ring', by: 'click' } : null)
  const [peek, setPeek] = useState(null)
  const box = useRef(null), timer = useRef(0)
  const open = peek ?? held?.group ?? null
  useEffect(() => {
    if (selected) hold(h => h?.group === groupOf(selected) ? h : { group: groupOf(selected), by: 'part' })
    else hold(h => h?.by === 'part' ? null : h)
  }, [selected])
  useEffect(() => { box.current.querySelector('li [aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }) }, [selected, open])
  useEffect(() => () => clearTimeout(timer.current), [])
  const later = (g, ms) => { clearTimeout(timer.current); timer.current = setTimeout(() => setPeek(g), ms) }
  const mouse = f => always ? undefined : e => e.pointerType === 'mouse' && f()
  const click = g => {
    clearTimeout(timer.current); setPeek(null)
    hold(h => h?.group === g && h.by === 'click' && !always ? null : { group: g, by: 'click' })
  }
  return (
    <div className="list" ref={box} onPointerLeave={mouse(() => later(null, 260))} onPointerEnter={mouse(() => clearTimeout(timer.current))}>
      <div className="heads">
        {GROUPS.map(([name, ids]) => <button key={name} aria-expanded={open === name} aria-controls={'parts-' + name + (always ? '-drawer' : '')}
          data-held={(held?.group === name && held.by === 'click') || undefined} data-has={(hover && ids.includes(hover)) || undefined}
          onPointerEnter={mouse(() => later(name, open ? 60 : 130))} onClick={() => click(name)}>{name}<Chevron /></button>)}
      </div>
      {GROUPS.map(([name, ids]) => (
        <ul key={name} id={'parts-' + name + (always ? '-drawer' : '')} hidden={open !== name} aria-label={name}>
          {ids.map(id => <li key={id}><button aria-pressed={selected === id} data-hover={hover === id || undefined}
            onPointerEnter={() => act({ hover: id })} onPointerLeave={() => act({ hover: null })}
            onClick={() => { act({ selected: selected === id ? null : id }); onPick?.() }}>{PARTS[id].name}</button></li>)}
        </ul>
      ))}
    </div>
  )
}

function Sheet() {
  const { selected, units } = useVesper()
  if (!selected) return null
  const p = PARTS[selected], k = units === 'mm' ? 1 : 1 / 25.4, d = units === 'mm' ? 1 : 2
  const f = { minimumFractionDigits: d, maximumFractionDigits: d }
  return (
    <aside className="sheet" aria-live="polite">
      <button className="icon" onClick={() => act({ selected: null })} aria-label="Show the whole instrument"><Close /></button>
      <h2>{p.name}</h2>
      <p>{p.text}</p>
      <dl>
        <dt>{p.pair ? 'Size, each' : 'Size'}</dt>
        <dd><NumberFlowGroup><NumberFlow value={p.size[0] * k} format={f} /> × <NumberFlow value={p.size[1] * k} format={f} /> × <NumberFlow value={p.size[2] * k} format={f} suffix={' ' + units} /></NumberFlowGroup></dd>
        <dt>Triangles</dt><dd><NumberFlow value={p.tris} /></dd>
        <dt>Made of</dt><dd><ul className="mats">{p.materials.map(([name, c]) => <li key={name}><i style={{ background: c }} />{name}</li>)}</ul></dd>
      </dl>
    </aside>
  )
}

export default function Bench() {
  const bench = useVesper(s => s.bench)
  const [drawer, setDrawer] = useState(false)
  const root = useRef(null)
  useEffect(() => {
    if (!bench) return
    const e = getEngine(), canvas = e.canvas
    document.documentElement.dataset.bench = ''
    let start = null, busy = 0
    const down = ev => { start = [ev.clientX, ev.clientY] }
    const up = async ev => {
      if (!start || Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) > 5) return
      const id = await e.pick(ev.clientX, ev.clientY, true)
      const now = useVesper.getState().selected
      act({ selected: id === now ? null : id })
    }
    const move = async ev => {
      if (ev.pointerType === 'touch' || ev.buttons || performance.now() - busy < 60) return
      busy = performance.now()
      const id = await e.pick(ev.clientX, ev.clientY)
      if (id !== undefined && id !== useVesper.getState().hover) act({ hover: id })
      canvas.style.cursor = id ? 'pointer' : 'grab'
    }
    const key = ev => {
      if (ev.altKey || ev.ctrlKey || ev.metaKey || useVesper.getState().finder || useVesper.getState().settings) return
      if (ev.key === 'Escape') return act(useVesper.getState().selected ? { selected: null } : { bench: false })
      if (ev.target.closest?.('[role=dialog]')) return
      const n = +ev.key
      if (n >= 1 && n <= 7) return act({ pass: PASS_NAMES[n - 1][0] })
      if (ev.target.closest?.('input,[role=slider]')) return
      const c = e.controls
      if (!c.enabled || ev.target.closest?.('[role=group],[role=tablist]')) return
      const turn = { ArrowLeft: [.14, 0], ArrowRight: [-.14, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[ev.key]
      if (turn) { ev.preventDefault(); c.rotateLeft(turn[0]); c.rotateUp(turn[1]) }
      if (['+', '=', '-'].includes(ev.key)) e.camera.position.sub(c.target).multiplyScalar(ev.key === '-' ? 1.14 : .88).add(c.target)
    }
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointermove', move)
    addEventListener('keydown', key)
    return () => {
      delete document.documentElement.dataset.bench
      canvas.style.cursor = ''
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointermove', move)
      removeEventListener('keydown', key)
    }
  }, [bench])
  // The drawing pass is ink on paper, so the controls that sit on it change ink too
  const pass = useVesper(s => s.pass)
  useEffect(() => {
    if (!bench) return
    document.documentElement.dataset.tone = pass === 'drawing' ? 'paper' : 'night'
    return () => { dispatchEvent(new Event('scroll')) }
  }, [bench, pass])
  if (!bench) return null
  return (
    <div className="bench" ref={root}>
      <nav className="index" aria-label="Parts"><List /></nav>
      <Sheet />
      <div className="views" role="group" aria-label="Camera">
        {[['whole', 'Whole'], ['rear', 'Rear'], ['top', 'Top'], ['exploded', 'Apart']].map(([id, name]) => <button key={id} onClick={() => { act({ selected: null, ...(id === 'exploded' ? { explode: 1 } : id === 'whole' ? { explode: 0 } : {}) }); getEngine().frame(id) }}>{name}</button>)}
      </div>
      <div className="slides"><Explode /><Cut /><Hour /></div>
      <div className="looks"><Looks /></div>
      <div className="finish corner"><Glaze /><button className="quiet" onClick={saveImage}><Save />Save image</button></div>
      <Tabs.Root className="dock" defaultValue="adjust">
        <Tabs.Panel value="adjust" className="panel slides-panel"><Explode /><Cut /><Hour /></Tabs.Panel>
        <Tabs.Panel value="look" className="panel"><Looks /><div className="finish"><Glaze /><button className="icon" onClick={saveImage} aria-label="Save image"><Save /></button></div></Tabs.Panel>
        <div className="tabs">
          <Tabs.List className="tablist"><Tabs.Tab value="adjust">Adjust</Tabs.Tab><Tabs.Tab value="look">Look</Tabs.Tab></Tabs.List>
          <Drawer.Root open={drawer} onOpenChange={setDrawer}>
            <Drawer.Trigger className="line"><PartsIcon />Parts</Drawer.Trigger>
            <Drawer.Portal>
              <Drawer.Backdrop className="backdrop" />
              <Drawer.Viewport className="drawer-viewport">
                <Drawer.Popup className="drawer"><span className="grip" /><Drawer.Content><Drawer.Title>Parts</Drawer.Title><List always onPick={() => setDrawer(false)} /></Drawer.Content></Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        </div>
      </Tabs.Root>
    </div>
  )
}
