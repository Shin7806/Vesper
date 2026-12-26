// Three sliders for the workbench. Each one shows on its own track what it does to the instrument.
import { Slider } from '@base-ui/react/slider'

const RINGS = ['#f6eee3', '#ffa648', '#f6eee3', '#c98f4e', '#ffa648', '#f6eee3', '#8fa3b5', '#f6eee3', '#c46f45', '#5fa08d', '#c46f45', '#f6eee3']
const mix = (a, b, t) => `color-mix(in oklab, ${a}, ${b} ${Math.round(t * 100)}%)`

const ART = {
  // The stack of rings pulls apart along its axis. Faint outlines mark where each one is going
  apart: ({ f }) => <>{RINGS.map((c, i) => <i key={i} className="ghost" style={{ left: i / 12 * 100 + '%' }} />)}{RINGS.map((c, i) => <i key={i} className="ring" style={{ left: f * i / 12 * 100 + '%', '--c': c }} />)}</>,
  // The outline of the base, filled with the hatching a cut leaves on the model
  cut: ({ f }) => <i className="hatch" style={{ clipPath: `inset(0 ${(1 - f) * 100}% 0 0)` }} />,
  // The evening from sunset to night
  hour: () => null
}

export default function Slide({ kind, label, value, min = 0, max = 1, step = .005, read, onChange }) {
  const f = (value - min) / (max - min), Art = ART[kind]
  return (
    <Slider.Root className={'slide ' + kind} value={value} min={min} max={max} step={step} largeStep={(max - min) / 10} onValueChange={onChange}>
      <Slider.Label>{label}</Slider.Label>
      <span className="read">{read}</span>
      <Slider.Control className="control">
        <Slider.Track className="art">
          <Art f={f} />
          <Slider.Thumb className="pull" getAriaValueText={() => read} style={kind === 'hour' ? { '--sun': f < .55 ? mix('#ffb45e', '#ff7f6b', f / .55) : mix('#ff7f6b', '#f3f1ff', (f - .55) / .45) } : undefined} />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  )
}
