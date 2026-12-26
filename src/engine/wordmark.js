// VESPER as geometry. Every point exists in the narrowest and the widest master of the typeface,
// so the letters widen in the vertex shader the way the font's own width axis would.
import * as T from 'three'
import data from '../content/wordmark.json'
import { PASS, passUniforms } from './sky.js'

export function createWordmark() {
  const wide = [], narrow = [], index = []
  data.wide.forEach((contours, g) => {
    const v = contours.map(c => c.map(([x, y]) => new T.Vector2(x, y)))
    // The largest contour is the letter, the rest are counters
    const order = v.map((c, i) => [Math.abs(T.ShapeUtils.area(c)), i]).sort((a, b) => b[0] - a[0]).map(a => a[1])
    const start = wide.length / 2
    const outer = v[order[0]], holes = order.slice(1).map(i => v[i])
    for (const i of order) for (let k = 0; k < contours[i].length; k++) {
      wide.push(...contours[i][k])
      narrow.push(...data.narrow[g][i][k])
    }
    for (const f of T.ShapeUtils.triangulateShape(outer, holes)) index.push(...f.map(n => n + start))
  })
  const [wn, ww] = data.widths
  const g = new T.BufferGeometry()
  const pos = new Float32Array(wide.length / 2 * 3)
  const nar = new Float32Array(narrow.length)
  for (let i = 0; i < wide.length / 2; i++) {
    pos[i * 3] = wide[i * 2] - ww / 2
    pos[i * 3 + 1] = wide[i * 2 + 1]
    nar[i * 2] = narrow[i * 2] - wn / 2
    nar[i * 2 + 1] = narrow[i * 2 + 1]
  }
  g.setAttribute('position', new T.BufferAttribute(pos, 3))
  g.setAttribute('narrow', new T.BufferAttribute(nar, 2))
  g.setIndex(index)
  const uniforms = { ...passUniforms, uWide: { value: 0 }, uAlpha: { value: 0 }, uTint: { value: new T.Color('#f4eadc') }, uTop: { value: new T.Color('#f4eadc') } }
  const m = new T.ShaderMaterial({
    uniforms, transparent: true, side: T.DoubleSide,
    vertexShader: 'attribute vec2 narrow;uniform float uWide;varying float vY;void main(){vec2 p=mix(narrow,position.xy,uWide);vY=p.y/.72;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,0.,1.);}',
    fragmentShader: `layout(location = 1) out highp vec4 gInfo;varying float vY;uniform float uAlpha;uniform vec3 uTint,uTop;${PASS}
      void main(){gInfo=vec4(0.);if(uAlpha<.004)discard;gl_FragColor=vec4(mix(uTint,uTop,clamp(vY,0.,1.)),uAlpha);}`
  })
  const mesh = new T.Mesh(g, m)
  mesh.frustumCulled = false
  mesh.renderOrder = -3
  return { mesh, uniforms, width: w => T.MathUtils.lerp(wn, ww, w) }
}
