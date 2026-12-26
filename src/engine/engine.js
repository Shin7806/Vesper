import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { PASS, createEnvironments, createSkyDome, createSkyMap, evening, passUniforms, setSky, skyUniforms, sunAzimuth } from './sky.js'
import { dress, rehearsal, shared, wireMaterial } from './materials.js'
import { LEVEL, createMirror, createWater } from './water.js'
import { createField, decibels, heard, level } from './field.js'
import { GROUPS, INTERNAL, createMechanism, idOf, nodesOf } from './mechanism.js'
import { KEYS, sample } from './timeline.js'
import { createWordmark } from './wordmark.js'
import { Post } from './post.js'

const { clamp, damp, degToRad: rad, lerp } = T.MathUtils
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }
const outExpo = t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)

export const TIERS = {
  high: { dpr: 2, samples: 4, mirror: .6, every: 1, ao: true, dof: 44, shadow: 2048, lite: false },
  balanced: { dpr: 1.5, samples: 2, mirror: .45, every: 2, ao: true, dof: 28, shadow: 1536, lite: false },
  light: { dpr: 1.5, samples: 0, mirror: .33, every: 2, ao: false, dof: 0, shadow: 1024, lite: true }
}
const BASE_IDS = new Set(GROUPS[2][1])
export const PASSES = ['lit', 'clay', 'wire', 'occlusion', 'normals', 'parts']
export const GLAZES = { bone: ['#ece7dc', 1], dusk: ['#c98f86', .7], slate: ['#5b6f82', .5], ink: ['#1c2127', .15] }

export const NEIGHBOURS = [new T.Vector3(-.28, 0, .50), new T.Vector3(.40, 0, .74), new T.Vector3(-.18, 0, .95)]

// A starting point only. The engine measures itself once it runs and trims from there.
function guessTier(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const chip = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
  if ((navigator.deviceMemory ?? 8) <= 4 || /SwiftShader|Basic Render|llvmpipe|\bU?HD Graphics|Mali-[4T]|Mali-G[35]\d\b|Adreno[^\d]*[3-5]\d\d|PowerVR/i.test(chip)) return 'light'
  if (matchMedia('(pointer: coarse)').matches || /Intel|Iris|Apple|Mali|Adreno|Radeon(\(TM\))? (Graphics|Vega)/i.test(chip)) return 'balanced'
  return 'high'
}

// canvas.toBlob compresses only while the page is idle, and a running scene leaves it no idle time (7 s for one picture).
// A worker does it at once and keeps the scene smooth.
async function png(canvas) {
  const picture = await createImageBitmap(canvas)
  const url = URL.createObjectURL(new Blob([`onmessage = async ({ data }) => {
    const c = new OffscreenCanvas(data.width, data.height)
    c.getContext('2d').drawImage(data, 0, 0)
    data.close()
    postMessage(await c.convertToBlob({ type: 'image/png' }))
  }`], { type: 'text/javascript' }))
  const worker = new Worker(url)
  try {
    return await new Promise((ok, fail) => {
      worker.onmessage = e => ok(e.data)
      worker.onerror = fail
      worker.postMessage(picture, [picture])
    })
  } finally { worker.terminate(); URL.revokeObjectURL(url) }
}

export class Engine {
  constructor(canvas, { quality = 'auto', reduced = false, assets, sound } = {}) {
    this.canvas = canvas
    this.sound = sound
    this.assets = assets
    this.reduced = reduced
    this.quality = quality
    this.scale = 1
    this.trim = 0
    this.turn = 0
    this.listeners = new Set()
    this.progress = this.goal = 0
    this.pointer = new T.Vector2()
    this.sway = new T.Vector2()
    this.state = {}
    this.evening = {}
    this.listener = new T.Vector3(.05, 0, .66)
    this.listenerGoal = this.listener.clone()
    this.levels = [0, 0, 0]
    this.ear = 1
    this.bench = { on: 0, goal: 0, explode: 0, explodeShown: 0, cut: 0, cutShown: 0, pass: 'lit', sun: -5, sunShown: -5, selected: null }
    this.intro = 0
    this.clock = 0
    this.dial = 0
    this.pulse = 9
    this.lastOpen = 0
    this.frames = []
    this.beat = this.calm = 0
    this.dressed = false      // real surfaces compiled
    this.lit = 0              // and how far their light has come up
    this.veil = this.veilGoal = 0
  }

  async load(onProgress) {
    const renderer = this.renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false })
    const gl = renderer.getContext()
    this.tierName = this.quality === 'auto' ? guessTier(gl) : this.quality
    this.tier = TIERS[this.tierName]
    this.timer = gl.getExtension('EXT_disjoint_timer_query_webgl2')
    renderer.toneMapping = T.NoToneMapping
    renderer.outputColorSpace = T.SRGBColorSpace
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    renderer.shadowMap.autoUpdate = false
    renderer.info.autoReset = false
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const textures = new T.TextureLoader()
    const board = (url, key) => textures.loadAsync(url).then(t => {
      t.flipY = false
      t.anisotropy = 8
      shared[key].value = t
    })
    const url = this.tier.lite ? this.assets.lite : this.assets.model
    const arriving = Promise.all([
      loader.loadAsync(url, e => onProgress?.(e.total ? e.loaded / e.total * .8 : .4)),
      board(this.assets.ring, 'uRingBoard'), board(this.assets.main, 'uMainBoard')
    ])
    // Everything but the model, so its shaders can compile while the model is still on its way
    const scene = this.scene = new T.Scene()
    this.camera = new T.PerspectiveCamera(26, 1, .02, 90)
    this.skyMap = createSkyMap(renderer)
    this.sky = createSkyDome()
    this.water = createWater()
    this.field = createField(renderer)
    this.water.uniforms.uField.value = this.field.texture
    this.mirror = createMirror(renderer)
    this.water.uniforms.uMirror.value = this.mirror.target.texture
    this.water.uniforms.uMirrorVP.value = this.mirror.matrix
    this.word = createWordmark()
    this.beads = this.createBeads()
    scene.add(this.sky, this.water.mesh, this.word.mesh, this.beads.group)
    this.envs = createEnvironments(renderer)
    this.lights()
    this.post = new Post(renderer)
    this.applyEvening(0)
    this.resize()
    this.skyMap.update(0, 0)
    const small = this.compile([scene, this.field.scene, this.post.group()], true)
    const last = this.compile([this.post.group(true)], false)
    const detailed = this.compile([rehearsal()], true)
    const [gltf] = await arriving
    onProgress?.(.86)
    this.model = gltf.scene
    this.parts = dress(this.model)
    this.bounds = new T.Box3().setFromObject(this.model)
    this.pose = createMechanism(this.parts)
    this.byId = new Map([...this.parts.values()].map(p => [p.id, p]))
    scene.add(this.model)
    this.controls = new OrbitControls(this.camera, this.canvas)
    Object.assign(this.controls, { enabled: false, enableDamping: true, dampingFactor: .08, minDistance: .07, maxDistance: 3.4, maxPolarAngle: Math.PI / 2 - .015, maxTargetRadius: .8, zoomToCursor: true })
    this.canvas.style.touchAction = ''
    this.controls.addEventListener('start', () => { this.flight = null; this.bench.auto = false })
    onProgress?.(.93)
    await Promise.all([small, last])
    this.sync()
    this.render()
    onProgress?.(1)
    // The detailed surfaces take several seconds to compile on Windows. Until then the instrument is a silhouette.
    this.finish = detailed.catch(() => {}).then(() => { this.dressed = true })
  }

  // Shader programs depend on where they draw to, so say which: a render target or the screen
  compile(groups, offscreen) {
    const { renderer } = this
    renderer.setRenderTarget(offscreen ? this.post.main : null)
    const jobs = groups.map(g => renderer.compileAsync(g, this.camera, this.scene))
    renderer.setRenderTarget(null)
    return Promise.all(jobs)
  }

  lights() {
    const { scene } = this
    this.key = new T.DirectionalLight(0xffffff, 2)
    this.key.position.set(-.8, 1.15, .95)
    this.key.castShadow = true
    this.key.shadow.mapSize.setScalar(this.tier.shadow)
    this.key.shadow.normalBias = .0005
    this.key.shadow.bias = -.0001
    this.key.shadow.radius = 2.4
    Object.assign(this.key.shadow.camera, { near: .2, far: 4 })
    this.key.target.position.set(0, .2, 0)
    this.rim = new T.DirectionalLight(0xffffff, 1.5)
    this.rim.position.copy(sunAzimuth).multiplyScalar(2).setY(.55)
    this.amber = [-1, 1].map(s => {
      const l = new T.PointLight('#ff9038', .01, .5, 2)
      l.position.set(s * .088, .15, .012)
      scene.add(l)
      return l
    })
    scene.add(this.key, this.key.target, this.rim)
  }

  createBeads() {
    const group = new T.Group()
    const geometry = new T.SphereGeometry(.0085, 32, 20)
    const make = p => {
      const uniforms = { ...skyUniforms, ...passUniforms, uOn: { value: 0 }, uAlpha: { value: 0 } }
      const m = new T.Mesh(geometry, new T.ShaderMaterial({
        uniforms, transparent: true,
        vertexShader: 'varying vec3 vN;varying vec3 vV;void main(){vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vV=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader: `layout(location = 1) out highp vec4 gInfo;varying vec3 vN;varying vec3 vV;uniform float uOn,uAlpha;uniform vec3 uMid,uZenith,uGlow;${PASS}
          void main(){if(uAlpha<.01)discard;vec3 n=normalize(vN);float f=pow(1.-max(dot(n,vV),0.),3.);
          vec3 c=vec3(.86,.83,.77)*(uMid*2.2+.16)*(.35+.65*(n.y*.5+.5))+f*(uMid*1.5+.05);
          c=mix(c,vec3(1.9,.78,.22)*(1.1-f*.5),smoothstep(.05,.95,uOn));gl_FragColor=vec4(c,uAlpha);gInfo=vec4(n,.9);}`
      }))
      m.position.copy(p).setY(LEVEL + .004)
      group.add(m)
      return { mesh: m, uniforms }
    }
    const listener = make(this.listener)
    listener.mesh.scale.setScalar(1.35)
    return { group, listener, others: NEIGHBOURS.map(make) }
  }

  resize() {
    const w = innerWidth, h = innerHeight
    if (!w || !h || !this.post) return
    this.portrait = w / h < .82
    this.dpr = this.forced || Math.min(devicePixelRatio || 1, this.tier.dpr) * this.scale
    this.renderer.setPixelRatio(this.dpr)
    this.renderer.setSize(w, h, false)
    const W = Math.floor(w * this.dpr), H = Math.floor(h * this.dpr)
    this.size = [W, H]
    const look = this.look
    this.post.resize(W, H, look.samples)
    this.mirror.resize(W * look.mirror, H * look.mirror)
    this.camera.aspect = w / h
    // Stand the wordmark on the horizon so it fills the opening frame
    const s = sample(0, this.portrait), d = this.distance(s) + .62
    const span = 2 * d * Math.tan(rad(s.fov / 2)) * this.camera.aspect
    this.wordScale = span * (this.portrait ? .86 : .80) / this.word.width(1)
    this.word.mesh.scale.setScalar(this.wordScale)
    this.word.mesh.position.set(-Math.sin(rad(s.az)) * .62, this.portrait ? .352 : .268, -Math.cos(rad(s.az)) * .62)
    this.word.mesh.rotation.y = rad(s.az)
    this.dirty = true
  }

  // What the current tier still allows after trimming
  get look() {
    const t = this.tier, n = this.trim
    return n ? { ...t, ao: false, every: 2, samples: n > 1 ? 0 : t.samples, dof: n > 2 ? 0 : t.dof, mirror: n > 2 ? Math.min(t.mirror, .33) : t.mirror } : t
  }

  setTier(name) {
    this.quality = name
    this.tierName = name === 'auto' ? guessTier(this.renderer.getContext()) : name
    this.tier = TIERS[this.tierName]
    this.scale = 1
    this.trim = 0
    this.frames.length = 0
    this.key.shadow.mapSize.setScalar(this.tier.shadow)
    this.key.shadow.map?.dispose()
    this.key.shadow.map = null
    this.renderer.shadowMap.needsUpdate = true
    this.resize()
  }

  distance(s) {
    return Math.max(s.h, s.w / this.camera.aspect) / (2 * Math.tan(rad(s.fov / 2)))
  }

  applyEvening(sun) {
    if (this.sunNow === sun) return
    this.sunNow = sun
    const e = evening(sun, this.evening)
    setSky(skyUniforms, e, sun)
    this.scene.environment = this.envs[e.index]
    shared.uEnvB.value = this.envs[e.index + 1]
    shared.uEnvMix.value = e.mix
    this.keyBase = e.key
    this.key.color.copy(e.keyCol)
    this.rim.intensity = e.rim * .62
    this.rim.color.copy(e.glow).lerp(new T.Color('#f3ece6'), clamp(.4 - sun / 24, 0, .9))
    this.word.uniforms.uTint.value.copy(e.west).lerp(new T.Color('#fff3e2'), .72)
  }

  // ---- State ------------------------------------------------------------
  setProgress(p) { this.goal = p }
  jump(p) { this.goal = this.progress = p }

  setBench(on) {
    if (!!this.bench.goal === on) return
    const from = this.current
    this.bench.goal = on ? 1 : 0
    this.controls.enabled = false
    if (on) {
      Object.assign(this.bench, { explode: Math.round(this.state.ring * 100) / 100, explodeShown: this.state.ring, sunShown: this.state.sun, baseShown: this.state.base, openShown: this.state.open })
      this.frame(this.state.ring > .5 ? 'exploded' : 'whole', from)
    } else {
      this.flight = { from, t: 0, to: null }
      this.bench.selected = null
    }
  }

  // Preset cameras for the bench
  view(name) {
    const p = this.portrait
    const views = {
      whole: { az: 24, el: 10, y: .134, w: p ? .36 : .47, h: p ? .58 : .41 }, exploded: { az: 50, el: 15, y: .30, w: p ? .80 : 1.02, h: p ? 1.3 : .80 },
      rear: { az: 160, el: 13, y: .137, w: p ? .36 : .5, h: .44 }, top: { az: 0, el: 80, y: .1, w: .4, h: .44 }
    }
    let v = views[name]
    if (!v && this.parts.has(nodesOf(name)[0])) {
      const part = this.parts.get(nodesOf(name)[0]), c = this.anchor(part.name)
      const r = part.size.length()
      const az = part.name.endsWith('_L') ? -36 : 38
      v = { az, el: 14, x: c.x, y: c.y, z: c.z, w: r * (p ? 1.15 : 2.0), h: r * (p ? 2.1 : 1.15), sx: p ? .5 : .455 }
    }
    return this.camPose({ x: 0, z: 0, fov: 26, sx: .5, sy: p ? (views[name] ? .40 : .30) : name === 'whole' ? .49 : .47, ap: .12, fz: 0, ...v })
  }

  frame(name, from = this.current) {
    const b = this.bench, ex = b.explode
    const to = name === 'whole' || name === 'exploded' ? this.mixPose(this.view('whole'), this.view('exploded'), smooth(ex * 1.3)) : this.view(name)
    this.controls.enabled = false
    this.flight = { from, to, t: 0, bench: true }
    b.auto = name === 'whole' || name === 'exploded'
    b.framed = ex
  }

  camPose(s) {
    const r = this.distance(s), el = rad(s.el), az = rad(s.az)
    const target = new T.Vector3(s.x, s.y, s.z)
    return { target, az, el, r, fov: s.fov, sx: s.sx, sy: s.sy, ap: s.ap, fz: s.fz }
  }

  place(c) {
    const { camera } = this
    const y = Math.max(c.target.y + Math.sin(c.el) * c.r, LEVEL + .006)
    camera.position.set(c.target.x + Math.sin(c.az) * Math.cos(c.el) * c.r, y, c.target.z + Math.cos(c.az) * Math.cos(c.el) * c.r)
    camera.up.set(0, 1, 0)
    camera.lookAt(c.target)
    camera.fov = c.fov
    camera.near = Math.max(.012, c.r > 2.4 ? c.r - 1.6 : c.r * .04)
    camera.far = c.r + 70
    camera.setViewOffset(innerWidth, innerHeight, (.5 - c.sx) * innerWidth, (.5 - c.sy) * innerHeight, innerWidth, innerHeight)
    camera.updateMatrixWorld()
    this.current = c
    this.focus = Math.max(.02, c.r - c.fz)
    this.aperture = c.ap
  }

  mixPose(a, b, t) {
    const d = Math.atan2(Math.sin(b.az - a.az), Math.cos(b.az - a.az))
    const o = { target: a.target.clone().lerp(b.target, t), az: a.az + d * t }
    for (const k of ['el', 'r', 'fov', 'sx', 'sy', 'ap', 'fz']) o[k] = lerp(a[k], b[k], t)
    return o
  }

  sync(dt = 0) {
    const { bench: b, reduced } = this
    // Story time
    let target = this.goal
    if (reduced) target = KEYS.reduce((m, k) => Math.abs(k.p - this.goal) < Math.abs(m - this.goal) ? k.p : m, 0)
    this.progress = reduced || dt === 0 ? target : damp(this.progress, target, 5.2, dt)
    if (Math.abs(this.progress - target) < .00005) this.progress = target
    const s = sample(this.progress, this.portrait, this.state)
    b.on = reduced ? b.goal : damp(b.on, b.goal, 6, dt)
    if (Math.abs(b.on - b.goal) < .001) b.on = b.goal
    const k = b.on
    const chase = (key, goal, speed = 6) => (b[key] = reduced ? goal : damp(b[key] ?? goal, goal, speed, dt))
    // Mechanism
    const ex = chase('explodeShown', b.explode)
    const cut = chase('cutShown', b.cut, 8)
    const pose = {
      open: lerp(s.open, Math.max(clamp(ex * 4, 0, 1), 0), k), ring: lerp(s.ring, clamp(ex * 1.25, 0, 1), k),
      shells: lerp(s.shells, clamp(ex * 1.35 - .1, 0, 1), k), base: lerp(s.base, clamp(ex * 1.5 - .5, 0, 1), k), dial: this.dial, breath: 0
    }
    const speed = dt ? Math.abs(pose.open - this.lastOpen) / dt : 0
    this.sound?.servo(speed * 1.6)
    if ((this.lastOpen < .985 && pose.open >= .985) || (this.lastOpen > .015 && pose.open <= .015)) {
      this.sound?.tick(pose.open > .5 ? 1.2 : .8)
      this.pulse = 0
    }
    this.lastOpen = pose.open
    const moved = this.pose(pose)
    const cutOn = k > .5 && cut > .004
    for (const p of this.parts.values()) {
      const isShell = /^Spine/.test(p.name), isBase = /^(Dial|Drive|Board|Cells|Ballast)/.test(p.name)
      const isOpen = cutOn || (isShell ? pose.shells : isBase ? pose.base : pose.ring) > .0005
      const held = b.goal && b.selected === idOf(p.name)
      p.node.visible = (!INTERNAL.has(p.name) || isOpen || held) && p.uniforms.uGhost.value < 1.98
    }
    if (moved || this.dirty) {
      const spread = Math.max(pose.ring, pose.shells, pose.base)
      const c = this.key.shadow.camera, e = lerp(.24, .62, spread)
      if (c.right !== e) { c.left = c.bottom = -e; c.right = c.top = e; c.updateProjectionMatrix() }
      this.renderer.shadowMap.needsUpdate = true
    }
    // Camera
    const story = this.camPose(s)
    const intro = reduced ? 1 : outExpo(this.intro)
    if (intro < 1) { story.r *= 1 + (1 - intro) * .42; story.el += (1 - intro) * .05; story.az -= (1 - intro) * .35 }
    if (!reduced) {
      this.sway.x = damp(this.sway.x, this.pointer.x, 2.6, dt)
      this.sway.y = damp(this.sway.y, this.pointer.y, 2.6, dt)
      const g = (1 - s.draw) * (s.fov < 10 ? 0 : 1) * (1 - s.field * .6)
      story.az += this.sway.x * .045 * g
      story.el = Math.max(story.el - this.sway.y * .022 * g, .012)
    }
    if (this.flight) {
      const f = this.flight
      f.t = reduced ? 1 : Math.min(1, f.t + dt / 1.25)
      const t = smooth(f.t)
      this.place(this.mixPose(f.from, f.to ?? story, t))
      if (f.t >= 1) {
        this.flight = null
        if (f.bench) this.takeControls()
      }
    } else if (b.goal) {
      if (!this.controls.enabled) this.takeControls()
      if (b.selected) {
        const at = this.anchor(nodesOf(b.selected)[0])
        if (this.heldId === b.selected && this.heldAt.distanceToSquared(at) > 1e-12) {
          const d = at.clone().sub(this.heldAt)
          this.controls.target.add(d)
          this.camera.position.add(d)
        }
        this.heldId = b.selected
        this.heldAt = at
      } else {
        this.heldId = null
        if (b.auto && Math.abs(ex - b.framed) > .0005) {
          b.framed = ex
          this.place(this.mixPose(this.view('whole'), this.view('exploded'), smooth(ex * 1.3)))
          this.takeControls()
        }
      }
      this.controls.update()
      const o = this.camera.position.clone().sub(this.controls.target), r = o.length()
      this.camera.near = Math.max(.012, r * .04)
      this.camera.far = r + 70
      this.camera.updateProjectionMatrix()
      this.camera.updateMatrixWorld()
      this.current = { ...this.current, target: this.controls.target.clone(), r, el: Math.asin(o.y / r), az: Math.atan2(o.x, o.z) }
      this.focus = r
    } else this.place(story)
    // Light and look
    if (this.dressed) this.lit = reduced || dt === 0 ? 1 : Math.min(1, this.lit + dt / 1.8)
    const lit = smooth(this.lit)
    this.scene.environmentIntensity = lit
    const sun = lerp(s.sun, chase('sunShown', b.sun, 5), k)
    this.applyEvening(sun)
    this.key.intensity = this.keyBase * lerp(s.lamp, 1, k) * lit
    this.rim.intensity = this.evening.rim * .62 * (1 - .8 * Math.max(pose.base, pose.ring * .4)) * (.12 + .88 * lit)
    const draw = b.goal ? (b.pass === 'drawing' ? 1 : 0) : s.draw
    this.drawShown = b.goal || k > .01 ? (reduced ? draw : damp(this.drawShown ?? draw, draw, 4, dt)) : draw
    // Each note lifts the seams a little and sends one wave out over the water, in the outline of the base
    const ages = this.sound?.ages ?? [], waves = this.water.uniforms.uWaves.value
    waves.forEach((v, i) => {
      const a = ages[i]
      if (a === undefined || reduced) v.y = damp(v.y, 0, 3, dt)
      else v.set(.012 + a * .155, smooth(a * 5) * Math.exp(-a * .85) * (1 - s.field * (1 - k)))
    })
    this.throb = damp(this.throb ?? .5, ages.length ? .35 + Math.max(...ages.map(a => Math.exp(-a * 2.2))) : .5, 9, dt)
    const beat = this.throb
    shared.uGlow.value = lerp(s.glow, 1 + clamp(-sun / 18, 0, 1) * .5, k) * (.92 + .16 * beat) * smooth(this.intro * 2.4 - .5 + (reduced ? 1 : 0)) * lit
    this.amber.forEach((l, i) => {
      l.intensity = shared.uGlow.value * .006 * (1 + clamp(-sun / 9, 0, 1.4)) * (1 - pose.ring)
      const g = this.parts.get(i ? 'Guide_R' : 'Guide_L').node
      l.position.set(g.position.x + (i ? .022 : -.022), g.position.y + .1, .012)
    })
    shared.uCutOn.value = cutOn ? 1 : 0
    shared.uCut.value.set(1, 0, 0, lerp(.30, -.13, cut))
    // A wide aperture would turn every star into a disc
    const sharp = 1 - smooth(this.aperture * 2.4)
    skyUniforms.uStars.value = this.evening.stars * sharp
    this.water.uniforms.uVenusOn.value = this.evening.venus * .22 * sharp
    this.water.uniforms.uStars.value = skyUniforms.uStars.value * .4
    // Passes
    const banding = b.goal ? 0 : s.bands
    passUniforms.uBandOn.value = banding > .001 && banding < 1.999 ? 1 : 0
    if (passUniforms.uBandOn.value) {
      const run = i => {
        const start = this.portrait ? .22 : .33, step = this.portrait ? .19 : .115
        const inn = smooth(banding * 1.7 - (3 - i) * .22), out = smooth((banding - 1) * 1.8 - (3 - i) * .2)
        const rest = start + i * step
        return banding <= 1 ? lerp(-.15, rest, inn) : lerp(rest, 1.15, 0) - (rest + .15) * out
      }
      passUniforms.uBands.value.set(run(0), run(1), run(2), run(3))
    }
    passUniforms.uPass.value = b.goal ? Math.max(0, PASSES.indexOf(b.pass)) : 0
    // Wordmark
    const w = this.word.uniforms, narrow = reduced ? 1 : smooth(this.intro * 1.25 - .12)
    w.uWide.value = narrow * lerp(.86, 1, s.wide)
    w.uAlpha.value = s.word * (1 - k) * smooth(this.intro * 3 + (reduced ? 1 : 0)) * .96
    this.word.mesh.visible = w.uAlpha.value > .005
    // Field
    const f = s.field * (1 - k)
    this.water.uniforms.uFieldOn.value = f
    this.listener.lerp(this.listenerGoal, reduced ? 1 : 1 - Math.exp(-dt * 9))
    if (f > .001) this.field.update(this.listener)
    this.water.uniforms.uListener.value.copy(this.listener)
    this.beads.group.visible = f > .01
    if (f > .01) {
      const bob = i => Math.sin(this.clock * 1.3 + i * 2) * .0008
      this.beads.listener.mesh.position.set(this.listener.x, LEVEL + .004 + bob(0), this.listener.z)
      this.beads.listener.uniforms.uOn.value = 1
      this.beads.listener.uniforms.uAlpha.value = f
      this.beads.others.forEach((o, i) => {
        this.levels[i] = level(NEIGHBOURS[i].x, NEIGHBOURS[i].z, this.listener)
        o.uniforms.uOn.value = smooth((this.levels[i] - .3) / .6)
        o.uniforms.uAlpha.value = f
        o.mesh.position.y = LEVEL + .004 + bob(i + 1)
      })
    }
    this.sound?.hear(f > .5 && this.earAt ? Math.max(.01, heard(level(this.earAt.x, this.earAt.z, this.listener))) : 1)
    // Part emphasis
    for (const p of this.parts.values()) {
      const id = idOf(p.name), u = p.uniforms
      // The story isolates the logic board, then the base. The bench ghosts whatever is not selected.
      const ghost = b.goal ? (b.selected && b.selected !== id ? 1 : 0) : Math.min(2, (id === 'Logic' ? 0 : s.solo) + (BASE_IDS.has(id) ? 0 : s.only))
      const hi = b.goal && (b.hover === id && b.selected !== id) ? .55 : this.spot === id ? .22 : 0
      u.uGhost.value = reduced || dt === 0 || k === 0 ? ghost : damp(u.uGhost.value, ghost, 7, dt)
      if (Math.abs(u.uGhost.value - ghost) < .004) u.uGhost.value = ghost
      const open = cutOn || u.uGhost.value > .001
      if (this.dressed && p.open !== open) { p.open = open; for (const m of p.meshes) m.material = open ? m.userData.open : m.userData.solid }
      u.uHi.value = reduced ? hi : damp(u.uHi.value, hi, 11, dt)
      const cast = u.uGhost.value < .5
      if (p.cast !== cast) { p.cast = cast; for (const m of p.meshes) m.castShadow = cast && m.material.name !== 'amber' && m.material.name !== 'led'; this.renderer.shadowMap.needsUpdate = true }
    }
    this.veil = this.reduced ? 0 : clamp(this.veil + Math.sign(this.veilGoal - this.veil) * dt / .28, Math.min(this.veil, this.veilGoal), Math.max(this.veil, this.veilGoal))
    // Clocks
    skyUniforms.uTime.value = reduced ? 0 : this.clock
    shared.uClock.value = this.water.uniforms.uClock.value = reduced ? 1.7 : this.clock
    this.pulse += dt
    this.water.uniforms.uPulse.value.set(this.pulse * .32, 0, 0, reduced ? 0 : Math.exp(-this.pulse * 1.5) * clamp(this.pulse * 8, 0, 1))
    this.water.uniforms.uCam.value.copy(this.camera.position)
    this.water.uniforms.uAmber.value = clamp(-sun / 12, 0, 1)
    this.water.uniforms.uShadowOn.value = 1
    this.dirty = false
  }

  takeControls() {
    const c = this.controls
    c.target.copy(this.current.target)
    c.enabled = true
    c.update()
  }

  render() {
    const { renderer, scene, camera, post, mirror, sky, water } = this
    renderer.info.reset()
    const [W, H] = this.size
    const drawing = this.drawShown > .999
    this.skyMap.update(this.sunNow, skyUniforms.uTime.value)
    const look = this.look
    // 1. Reflection. Lighter tiers refresh it every second frame; its matrix is kept, so it stays in place.
    if (!drawing && (this.forced || this.turn++ % look.every === 0)) {
      sky.visible = water.mesh.visible = false
      passUniforms.uRes.value.set(mirror.target.width, mirror.target.height)
      const band = passUniforms.uBandOn.value
      mirror.render(scene, camera)
      passUniforms.uBandOn.value = band
      sky.visible = water.mesh.visible = true
    }
    // 2. Scene
    passUniforms.uRes.value.set(W, H)
    renderer.setRenderTarget(post.main)
    renderer.setClearColor(0x05090e, 1)
    renderer.clear()
    renderer.render(scene, camera)
    if (passUniforms.uBandOn.value || passUniforms.uPass.value === 2) {
      renderer.autoClear = false
      scene.overrideMaterial = wireMaterial
      const hidden = [sky, water.mesh, this.word.mesh, this.beads.group].map(o => [o, o.visible])
      hidden.forEach(([o]) => { o.visible = false })
      renderer.render(scene, camera)
      hidden.forEach(([o, v]) => { o.visible = v })
      scene.overrideMaterial = null
      renderer.autoClear = true
    }
    // 3. Image
    const ap = look.dof ? this.aperture * (1 - this.drawShown) * (passUniforms.uPass.value || passUniforms.uBandOn.value ? 0 : 1) : 0
    post.render(camera, { still: this.reduced, eye: this.current, ao: look.ao, taps: look.dof, aperture: ap, focus: this.focus, exposure: this.evening.exposure, draw: this.drawShown, dpr: this.dpr, star: this.star(), fade: Math.max(this.reduced ? 0 : 1 - smooth(this.intro * 3.2), this.veil) })
  }

  // Where Venus falls on screen, and how bright it is
  star(out = this.starAt ??= new T.Vector3()) {
    out.copy(skyUniforms.uVenus.value).multiplyScalar(40).add(this.camera.position)
    const ahead = out.clone().applyMatrix4(this.camera.matrixWorldInverse).z < 0
    out.project(this.camera)
    return out.set(out.x * .5 + .5, out.y * .5 + .5, ahead ? this.evening.venus : 0)
  }

  start() {
    let last = performance.now()
    this.renderer.setAnimationLoop(now => {
      if (document.hidden || this.paused) { last = now; return }
      const raw = (now - last) / 1000
      last = now
      const dt = Math.min(raw, .05)
      this.clock += dt
      this.intro = Math.min(1, this.intro + Math.min(raw, .25) / 3.4)
      this.sync(dt)
      this.timed(() => this.render())
      for (const fn of this.listeners) fn(this)
      this.adapt(raw)
    })
  }

  // Time the graphics chip itself on every fourth frame, where the browser allows it
  timed(draw) {
    const gl = this.renderer.getContext(), x = this.timer
    if (!x) return draw()
    if (this.query) {
      if (!gl.getQueryParameter(this.query, gl.QUERY_RESULT_AVAILABLE)) return draw()
      if (!gl.getParameter(x.GPU_DISJOINT_EXT)) this.frames.push(gl.getQueryParameter(this.query, gl.QUERY_RESULT) / 1e6)
      gl.deleteQuery(this.query)
      this.query = null
    }
    if (++this.beat % 4) return draw()
    const q = gl.createQuery()
    gl.beginQuery(x.TIME_ELAPSED_EXT, q)
    draw()
    gl.endQuery(x.TIME_ELAPSED_EXT)
    this.query = q
  }

  // Keep a frame inside its budget: first a little resolution, then the costliest effects, then more resolution.
  adapt(dt) {
    if (this.fixed || dt > .25) return
    if (!this.timer) this.frames.push(dt * 1000)
    const need = this.timer ? 7 : 45
    if (this.frames.length < need) return
    const ms = this.frames.sort((a, b) => a - b)[need >> 1]
    this.frames.length = 0
    this.cost = ms
    const budget = this.timer ? 14 : 19, { scale } = this
    if (ms > budget * 1.12) {
      if (scale <= .8 && this.trim < 3 && this.quality === 'auto' && this.tierName !== 'light') { this.trim++; this.scale = Math.min(1, scale * 1.06) }
      else this.scale = Math.max(.55, scale * Math.max(.8, Math.sqrt(budget / ms)))
      this.calm = 0
    } else if (ms < budget * (this.timer ? .74 : .9) && scale < 1 && ++this.calm > 2) {
      this.scale = Math.min(1, scale * Math.min(1.25, Math.sqrt(budget * .9 / ms)))
      this.calm = 0
    }
    if (Math.abs(this.scale - scale) > .01) this.resize()
  }

  // ---- Queries for the interface ------------------------------------------
  anchor(name, out = new T.Vector3()) {
    const p = this.parts.get(name)
    return p.node.localToWorld(out.copy(p.center))
  }

  project(v) {
    const q = v.clone().project(this.camera)
    return { x: (q.x * .5 + .5) * innerWidth, y: (-q.y * .5 + .5) * innerHeight, z: q.z }
  }

  onWater(clientX, clientY) {
    const ray = this.ray ??= new T.Raycaster()
    ray.setFromCamera(new T.Vector2(clientX / innerWidth * 2 - 1, 1 - clientY / innerHeight * 2), this.camera)
    return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -LEVEL), new T.Vector3())
  }

  moveListener(v) {
    const z = clamp(v.z, .22, 1.08), x = clamp(v.x, -.52, .52)
    this.listenerGoal.set(clamp(x, -z * .95, z * .95), 0, z)
  }

  levelAt(v) { return decibels(level(v.x, v.z, this.listener)) }

  // Reads the part number under a point. Hovering gives up if a read is running, a click waits its turn.
  // Smoothed edges blend two part numbers into a third, so read 3 by 3 pixels and trust only a repeated whole number
  async pick(clientX, clientY, wait = false) {
    if (this.picking && !wait) return undefined
    while (this.picking) await new Promise(r => setTimeout(r, 4))
    this.picking = true
    const main = this.post.main, buf = new Uint16Array(36), hold = (v, top) => Math.min(top - 2, Math.max(1, v)) - 1
    const x = hold(Math.floor(clientX * this.dpr), main.width), y = hold(main.height - 1 - Math.floor(clientY * this.dpr), main.height)
    try {
      await this.renderer.readRenderTargetPixelsAsync(main, x, y, 3, 3, buf, undefined, 1)
    } finally { this.picking = false }
    const votes = new Map()
    for (let i = 3; i < 36; i += 4) {
      const v = T.DataUtils.fromHalfFloat(buf[i]), id = Math.round(v)
      if (Math.abs(v - id) < .02) votes.set(id, (votes.get(id) ?? 0) + 1)
    }
    const [id, n] = [...votes].sort((a, b) => b[1] - a[1])[0] ?? [0, 0]
    const part = n > 2 && this.byId.get(id)
    return part ? idOf(part.name) : null
  }

  setGlaze(name) {
    const [hex, fleck] = GLAZES[name]
    shared.uGlaze.value.set(hex)
    shared.uFleck.value = fleck
  }

  // One frame at twice the screen size with every effect on, whatever the live picture has been trimmed to
  capture() {
    const { tier, scale, intro, trim } = this
    this.tier = { ...TIERS.high, lite: tier.lite }
    this.trim = 0
    this.forced = 2
    this.scale = this.intro = 1
    this.resize()
    this.render()
    const done = png(this.canvas)
    this.forced = 0
    Object.assign(this, { tier, scale, intro, trim })
    this.resize()
    this.render()
    return done
  }
}
