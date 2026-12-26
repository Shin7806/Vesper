// The film. Each key holds a full camera and scene state at a point p on the page,
// where the whole number is the chapter and the fraction is how far through it you are.
import { MathUtils } from 'three'

export const CHAPTERS = ['dusk', 'shells', 'inside', 'signal', 'field', 'drawing', 'making', 'night']

// az, el: orbit in degrees. x y z: what the camera looks at (m). w h: what must fit in frame (m).
// sx sy: where that point sits on screen. ap: aperture. fz: focus offset towards the camera (m).
const base = { az: 0, el: 4, x: 0, y: .135, z: 0, w: .5, h: .42, sx: .5, sy: .5, fov: 26, sun: 0, open: 0, ring: 0, shells: 0, base: 0, ap: 0, fz: 0, field: 0, draw: 0, bands: 0, solo: 0, only: 0, lamp: 1, word: 0, wide: 1, glow: 1 }
const K = (p, o, m) => ({ ...base, p, ...o, m })

export const KEYS = [
  K(0, { az: 13, el: 2.4, y: .160, w: .70, h: .402, sy: .535, sun: -1.4, word: 1, wide: 0, ap: .25, glow: .8 }, { w: .35, h: .59, sy: .47 }),
  K(.62, { az: -10, el: 3.4, y: .165, w: .66, h: .39, sun: -2.2, word: 1, wide: 1, ap: .3 }, { w: .34, h: .56 }),
  // Shells
  K(1.0, { az: -30, el: 13, x: -.066, y: .222, z: .02, w: .17, h: .138, sx: .765, sun: -4, ap: .85, fz: .035, word: 0 }, { sx: .5, sy: .33, w: .20, h: .30 }),
  K(1.36, { az: -24, el: 9, x: -.062, y: .060, z: .012, w: .135, h: .092, sx: .66, sun: -5, open: .22, ap: .55, fz: .030 }, { sx: .5, sy: .33, w: .115, h: .19 }),
  K(1.72, { az: -24, el: 8, y: .142, w: .56, h: .39, sx: .66, sun: -6.4, open: 1, ap: .2 }, { sx: .5, sy: .34, w: .43, h: .56 }),
  // Inside
  K(2.0, { az: 24, el: 7, y: .15, w: .46, h: .36, sun: -8, open: 1, ap: .25 }, { sy: .44, w: .42, h: .6 }),
  K(2.30, { az: 58, el: 10, y: .350, z: .015, w: .67, h: .40, sy: .545, sun: -8.6, open: 1, ring: 1, ap: .1 }, { sy: .46, w: .56, h: .62 }),
  K(2.44, { az: 63, el: 9, y: .350, z: .015, w: .66, h: .39, sy: .545, sun: -9, open: 1, ring: 1, ap: .1 }, { sy: .46, w: .56, h: .62 }),
  K(2.60, { az: 27, el: 9, x: .01, y: .352, z: -.125, w: .25, h: .195, sx: .69, sun: -9.6, open: 1, ring: 1, solo: 2, ap: .3, fz: .0 }, { sx: .5, sy: .42, w: .17, h: .28 }),
  K(2.80, { az: 34, el: 17, x: .012, y: .140, w: .56, h: .40, sx: .61, sy: .47, sun: -10.4, open: 1, ring: 1, shells: 1, base: 1, only: 2, lamp: 2.1, ap: .2 }, { sx: .37, sy: .42, w: .43, h: .5 }),
  K(2.94, { az: 33, el: 12, y: .285, w: 1.02, h: .70, sun: -12, open: 1, ring: 1, shells: 1, base: 1 }, { sy: .48, w: .72, h: 1.0 }),
  // Signal: the camera leaves the instrument and looks along the water
  K(3.10, { az: 10, el: 3, x: 0, y: .76, w: 1.2, h: .8, sun: -12.6, open: 1 }, { w: .62, h: 1.2, y: .92 }),
  K(3.80, { az: -3, el: 3.4, x: 0, y: .78, w: 1.2, h: .8, sun: -13, open: 1 }, { w: .62, h: 1.2, y: .94 }),
  // Field
  K(4.05, { az: 204, el: 26, x: .06, y: .03, z: .33, w: 1.13, h: .72, sx: .63, sun: -13.4, open: 1, field: 1, glow: 1.3 }, { sx: .5, sy: .42, w: .62, h: .95 }),
  K(4.90, { az: 211, el: 25, x: .06, y: .03, z: .33, w: 1.13, h: .72, sx: .63, sun: -14, open: 1, field: 1, glow: 1.3 }, { sx: .5, sy: .42, w: .62, h: .95 }),
  // Drawing: a very long lens flattens perspective into elevation views
  K(5.06, { az: 0, el: 0, y: .137, w: .62, h: .44, sx: .62, fov: 5, sun: -6, draw: 0, glow: .4 }, { sx: .43, sy: .60, w: .40, h: .66 }),
  K(5.22, { az: 0, el: 0, y: .137, w: .62, h: .44, sx: .62, fov: 5, sun: -6, draw: 1, glow: .4 }, { sx: .43, sy: .60, w: .40, h: .66 }),
  K(5.48, { az: 0, el: 0, y: .137, w: .62, h: .44, sx: .62, fov: 5, sun: -6, draw: 1, glow: .4 }, { sx: .43, sy: .60, w: .40, h: .66 }),
  K(5.68, { az: 90, el: 0, y: .137, w: .62, h: .44, sx: .62, fov: 5, sun: -6, draw: 1, glow: .4 }, { sx: .43, sy: .60, w: .40, h: .66 }),
  K(5.90, { az: 90, el: 0, y: .137, w: .62, h: .44, sx: .62, fov: 5, sun: -6, draw: 1, glow: .4 }, { sx: .43, sy: .60, w: .40, h: .66 }),
  // Making
  K(6.08, { az: 24, el: 8, y: .14, w: .64, h: .49, sy: .465, sun: -8, open: .55, draw: 0, bands: 0 }, { sy: .40, w: .42, h: .62 }),
  K(6.45, { az: 14, el: 7, y: .14, w: .64, h: .49, sy: .465, sun: -9, open: .55, bands: 1 }, { sy: .40, w: .42, h: .62 }),
  K(6.86, { az: -4, el: 7, y: .14, w: .64, h: .49, sy: .465, sun: -11, open: .55, bands: 1 }, { sy: .40, w: .42, h: .62 }),
  // Night
  K(7.15, { az: -8, el: 2.2, y: .218, w: .86, h: .575, sun: -18, glow: 1.7, bands: 2 }, { w: .52, h: 1.05, y: .25 }),
  K(7.44, { az: 8, el: 2.0, y: .236, w: .90, h: .61, sun: -18, glow: 1.7, bands: 2 }, { w: .54, h: 1.1, y: .27 })
]

const FIELDS = Object.keys(base)
export function sample(p, portrait, out = {}) {
  let i = 0
  while (i < KEYS.length - 2 && KEYS[i + 1].p < p) i++
  const a = KEYS[i], b = KEYS[i + 1]
  let t = MathUtils.clamp((p - a.p) / (b.p - a.p), 0, 1)
  t = t * t * (3 - 2 * t)
  for (const f of FIELDS) {
    const u = portrait ? a.m?.[f] ?? a[f] : a[f], v = portrait ? b.m?.[f] ?? b[f] : b[f]
    out[f] = u + (v - u) * t
  }
  return out
}
