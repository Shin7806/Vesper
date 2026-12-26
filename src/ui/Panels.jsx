import { useEffect } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { Slider } from '@base-ui/react/slider'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { Toggle } from '@base-ui/react/toggle'
import { Command } from 'cmdk'
import NumberFlow from '@number-flow/react'
import { GROUPS } from '../engine/mechanism.js'
import { CHAPTERS } from '../engine/timeline.js'
import { PARTS } from '../content/parts.js'
import { act, useVesper } from '../store.js'
import { Close } from './icons.jsx'
import { NAMES, goTo } from './Hud.jsx'
import { PASS_NAMES } from './Bench.jsx'

function Choice({ label, value, options, onChange, note }) {
  return (
    <div className="setting"><span>{label}</span>
      <ToggleGroup className="segmented" value={[value]} onValueChange={v => v[0] !== undefined && onChange(v[0])} aria-label={label}>{options.map(([id, name]) => <Toggle key={id} value={id}>{name}</Toggle>)}</ToggleGroup>
      {note && <p>{note}</p>}
    </div>
  )
}

export function Settings() {
  const s = useVesper()
  return (
    <Dialog.Root open={s.settings} onOpenChange={settings => act({ settings })}>
      <Dialog.Portal>
        <Dialog.Backdrop className="backdrop" />
        <Dialog.Popup className="settings">
          <Dialog.Title>Settings</Dialog.Title>
          {!s.failed && <Choice label="Picture" value={s.quality} onChange={quality => act({ quality })} options={[['auto', 'Auto'], ['high', 'High'], ['balanced', 'Balanced'], ['light', 'Light']]} note="Light turns off depth of field and contact shading. Resolution adjusts by itself if your device falls behind." />}
          {!s.failed && <div className="setting"><span>Sound</span>
            <Slider.Root className="range" value={s.volume} min={0} max={1} step={.01} onValueChange={volume => act({ volume })}>
              <Slider.Label className="sr">Volume</Slider.Label>
              <Slider.Control className="control"><Slider.Track className="track"><Slider.Indicator className="fill" /><Slider.Thumb className="thumb" /></Slider.Track></Slider.Control>
            </Slider.Root>
            <p><button className="link" onClick={() => act({ sound: !s.sound })}>{s.sound ? 'Turn sound off' : 'Turn sound on'}</button></p>
          </div>}
          <Choice label="Motion" value={s.reduced ? 'less' : 'full'} onChange={v => act({ reduced: v === 'less' })} options={[['full', 'Full'], ['less', 'Reduced']]} note="Reduced holds the camera still and cuts between views." />
          <Choice label="Units" value={s.units} onChange={units => act({ units })} options={[['mm', 'Millimetres'], ['in', 'Inches']]} />
          <Dialog.Close className="icon" aria-label="Close settings"><Close /></Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

// Whole words before scattered letters: the start of a name, then a word in it, then what the part is made of
function rank(value, search, keywords = []) {
  const q = search.trim().toLowerCase(), v = value.toLowerCase().replace(/^go to /, '')
  if (!q || v.startsWith(q)) return 1
  if (v.includes(' ' + q)) return .8
  if (v.includes(q)) return .5
  return keywords.some(k => k.toLowerCase().includes(q)) ? .2 : 0
}

export function Finder() {
  const { finder, failed } = useVesper()
  useEffect(() => {
    const down = e => { if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); act({ finder: !useVesper.getState().finder }) } }
    addEventListener('keydown', down)
    return () => removeEventListener('keydown', down)
  }, [])
  const run = fn => { act({ finder: false }); fn() }
  return (
    <Command.Dialog open={finder} onOpenChange={v => act({ finder: v })} label="Find a part, chapter or view" loop filter={rank} overlayClassName="backdrop" contentClassName="finder">
      <Command.Input placeholder="Find a part, chapter or view" />
      <Command.List>
        <Command.Empty>Nothing by that name. Try “coil” or “hinge”.</Command.Empty>
        {!failed && GROUPS.map(([g, ids]) => (
          <Command.Group heading={g} key={g}>{ids.map(id => <Command.Item key={id} value={PARTS[id].name} keywords={PARTS[id].materials.map(m => m[0])} onSelect={() => run(() => act({ bench: true, selected: id }))}>{PARTS[id].name}</Command.Item>)}</Command.Group>
        ))}
        <Command.Group heading="Chapters">{CHAPTERS.map(c => <Command.Item key={c} value={'Go to ' + NAMES[c]} onSelect={() => run(() => { act({ bench: false }); goTo(c) })}>{NAMES[c]}</Command.Item>)}</Command.Group>
        {!failed && <Command.Group heading="Render passes">{PASS_NAMES.map(([id, name]) => <Command.Item key={id} value={name + ' pass'} onSelect={() => run(() => { act({ bench: true }); act({ pass: id }) })}>{name}</Command.Item>)}</Command.Group>}
      </Command.List>
    </Command.Dialog>
  )
}

// 120 folds, lit one by one as the model arrives
export function Loader() {
  const { progress, ready, failed } = useVesper()
  const lit = Math.round(progress * 120)
  return (
    <div className="loader" data-done={ready || failed || undefined} role="status" aria-label={ready ? 'Ready' : 'Loading the model'}>
      <svg viewBox="-100 -100 200 200" aria-hidden="true">{Array.from({ length: 120 }, (_, i) => {
        const a = i * Math.PI / 60 - Math.PI / 2, b = a + .16
        return <path key={i} data-lit={i < lit || undefined} d={`M${Math.cos(a) * 47} ${Math.sin(a) * 47}Q${Math.cos(a + .02) * 64} ${Math.sin(a + .02) * 64} ${Math.cos(b) * 80} ${Math.sin(b) * 80}`} />
      })}</svg>
      <NumberFlow value={Math.round(progress * 100)} suffix="%" />
    </div>
  )
}
