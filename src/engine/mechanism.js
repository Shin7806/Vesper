// Where every component goes when the instrument opens. Metres, glTF axes (+Y up, +Z front).
// Offsets are absolute, so scrubbing backwards and forwards never drifts.
import { MathUtils, Vector3 } from 'three'

const LIFT = .225      // the ring rises clear of the yoke before it separates
// name: [offset along the ring axis, order of departure 0..1]
const RING = {
  ScrewsFront: [.268, 0], Bezel: [.226, .06], Diaphragm: [.184, .14], Surround: [.150, .22], Spider: [.121, .30], Coil: [.092, .36], Magnets: [.060, .42],
  Emitters: [.012, .50], Flex: [-.040, .46], Housing: [-.085, .38], Logic: [-.132, .30], Spreader: [-.160, .22], RearPlate: [-.198, .12], ScrewsRear: [-.238, .02]
}
// Base: [vertical offset, order]
const BASE = { Foot: [0, 0], Keel: [.012, .06], Ballast: [.028, .16], Cells: [.047, .24], Board: [.071, .32], Drive_L: [.088, .40], Drive_R: [.088, .40], DialCore: [.096, .46], Deck: [.126, .5], Dial: [.158, .34], Yoke: [.170, .2] }
// Shell layers: [outwards, up, forwards, order]
const SHELL = { Porcelain: [.300, .150, 0, 0], Spine: [.232, .138, 0, .14], Guide: [.190, .128, 0, .24], Baffle: [.156, .120, 0, .32], Hinge: [.150, .070, 0, .20], Axle: [.150, .070, .100, .36] }

export const INTERNAL = new Set(['Surround', 'Spider', 'Coil', 'Magnets', 'Flex', 'Logic', 'Spreader', 'DialCore', 'Drive_L', 'Drive_R', 'Board', 'Cells', 'Ballast', 'Spine_L', 'Spine_R'])

const ease = t => t * t * t * (t * (t * 6 - 15) + 10)
const window01 = (t, order) => ease(MathUtils.clamp((t * 1.55 - order), 0, 1))

export function createMechanism(parts) {
  const last = { key: '' }
  const v = new Vector3()
  return function pose({ open = 0, ring = 0, shells = 0, base = 0, dial = 0, breath = 0 }) {
    const key = [open, ring, shells, base, dial, breath].map(n => n.toFixed(5)).join()
    if (key === last.key) return false
    last.key = key
    const raise = window01(Math.max(base, 0), .1) * .17
    const up = Math.max(LIFT * ease(MathUtils.clamp(ring * 2.2, 0, 1)), 0)
    for (const { name, node, home } of parts.values()) {
      const [kind, side] = name.split('_')
      node.position.copy(home)
      if (SHELL[kind]) {
        const s = side === 'L' ? -1 : 1, [x, y, z, order] = SHELL[kind]
        const t = window01(shells, order)
        const a = -s * open * MathUtils.degToRad(20)
        node.rotation.z = a * (1 - ease(shells) * .55)
        node.position.add(v.set(s * x * t, y * t + raise * (1 - .35 * t), z * t))
      } else if (RING[name]) {
        const [z, order] = RING[name]
        const t = window01(ring, order)
        node.position.y += up + raise * (1 - .55 * ease(MathUtils.clamp(ring, 0, 1)))
        node.position.z += z * t
        if (name === 'ScrewsFront' || name === 'ScrewsRear') node.rotation.z = (1 - t) * 0
        if (name === 'Diaphragm') node.position.z += breath * .0006 * (1 - t)
      } else if (BASE[name]) {
        const [y, order] = BASE[name]
        node.position.y += y * window01(base, order)
        if (name === 'Dial') node.rotation.y = dial
      }
    }
    return true
  }
}

// Order used for labels and the parts index
export const GROUPS = [
  ['Ring', ['ScrewsFront', 'Bezel', 'Diaphragm', 'Surround', 'Spider', 'Coil', 'Magnets', 'Emitters', 'Flex', 'Housing', 'Logic', 'Spreader', 'RearPlate']],
  ['Shells', ['Porcelain', 'Spine', 'Guide', 'Baffle', 'Hinge', 'Axle']],
  ['Base', ['Dial', 'DialCore', 'Yoke', 'Deck', 'Drive', 'Board', 'Cells', 'Ballast', 'Keel', 'Foot']]
]
export const nodesOf = id => id === 'ScrewsFront' ? ['ScrewsFront', 'ScrewsRear']
  : SHELL[id] || id === 'Drive' ? [id + '_L', id + '_R'] : [id]
export const idOf = node => node === 'ScrewsRear' ? 'ScrewsFront' : node.replace(/_[LR]$/, '')
