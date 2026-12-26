// The sound field. 24 emitters are phased so their waves arrive together at one listener.
// The same sum runs on the GPU for the ripples and on the CPU for the read-outs and audio level.
import * as T from 'three'

export const EMITTERS = 24
export const EXTENT = 1.5           // metres of water covered by the field texture
export const ORIGIN = new T.Vector2(-.75, -.22)
const WAVELENGTH = .021            // drawn wavelength; see the notes in the page copy
const K = 2 * Math.PI / WAVELENGTH
const R = .040, H = .148

const emitters = Array.from({ length: EMITTERS }, (_, i) => {
  const a = i * Math.PI * 2 / EMITTERS
  return new T.Vector3(R * Math.cos(a), H + R * Math.sin(a), 0)
})

export function level(x, z, listener) {
  let re = 0, im = 0
  for (const e of emitters) {
    const d = Math.hypot(x - e.x, e.y, z - e.z)
    const f = Math.hypot(listener.x - e.x, e.y, listener.z - e.z)
    const p = K * (d - f)
    re += Math.cos(p)
    im += Math.sin(p)
  }
  return Math.hypot(re, im) / EMITTERS
}
// The audible part of a parametric beam follows the square of its ultrasound pressure
export const heard = v => v * v
export const decibels = v => 20 * Math.log10(Math.max(heard(v), .0001))

export function createField(renderer) {
  const target = new T.WebGLRenderTarget(1024, 1024, { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false, wrapS: T.ClampToEdgeWrapping, wrapT: T.ClampToEdgeWrapping })
  const material = new T.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { uE: { value: emitters }, uL: { value: new T.Vector3() } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 vUv;uniform vec3 uE[${EMITTERS}];uniform vec3 uL;
      void main(){vec2 p=vec2(${ORIGIN.x.toFixed(3)},${ORIGIN.y.toFixed(3)})+vUv*${EXTENT.toFixed(3)};vec2 s=vec2(0.);
        for(int i=0;i<${EMITTERS};i++){vec3 e=uE[i];float d=length(vec3(p.x,0.,p.y)-e),f=length(uL-e);float a=mod(${K.toFixed(4)}*(d-f),6.2831853);s+=vec2(cos(a),sin(a));}
        s/=${EMITTERS}.;gl_FragColor=vec4(s,dot(s,s),1.);}`
  })
  const scene = new T.Scene(), camera = new T.Camera()
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  quad.frustumCulled = false
  scene.add(quad)
  const last = new T.Vector3(9, 9, 9)
  return {
    texture: target.texture, scene,
    update(listener) {
      if (last.distanceToSquared(listener) < 1e-8) return
      last.copy(listener)
      material.uniforms.uL.value.copy(listener)
      const before = renderer.getRenderTarget()
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      renderer.setRenderTarget(before)
    },
    dispose() { target.dispose(); material.dispose() }
  }
}
