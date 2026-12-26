import { create } from 'zustand'

const saved = (() => { try { return JSON.parse(localStorage.getItem('vesper') ?? '{}') } catch { return {} } })()
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)')

export const useVesper = create((set, get) => ({
  progress: 0,
  ready: false,
  failed: false,
  chapter: 0,
  bench: false,
  explode: 0,
  cut: 0,
  pass: 'lit',
  sun: -5,
  glaze: saved.glaze ?? 'bone',
  selected: null,
  hover: null,
  finder: false,
  settings: false,
  sound: false,
  volume: saved.volume ?? .7,
  quality: saved.quality ?? 'auto',
  units: saved.units ?? 'mm',
  reduced: saved.reduced ?? reducedQuery.matches,
  set: patch => {
    set(patch)
    const { quality, units, reduced, volume, glaze } = get()
    if (['quality', 'units', 'reduced', 'volume', 'glaze'].some(k => k in patch)) {
      try { localStorage.setItem('vesper', JSON.stringify({ quality, units, reduced, volume, glaze })) } catch { /* storage may be blocked */ }
    }
  }
}))
export const act = patch => useVesper.getState().set(patch)
