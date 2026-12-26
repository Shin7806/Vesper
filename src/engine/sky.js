// The evening. Colour is keyed to the altitude of the sun, from sunset (0) to full night (-18).
import * as T from 'three'

// One small tiling volume holds smooth noise and its gradient. Sampling it keeps the shaders short,
// which matters more than anything else for start-up time on Windows.
function noiseVolume() {
  const N = 64, C = 16, S = N / C
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const lattice = Float32Array.from({ length: C * C * C }, rnd)
  const L = (x, y, z) => lattice[((z & 15) * C + (y & 15)) * C + (x & 15)]
  const v = new Float32Array(N * N * N), out = new Uint8Array(N * N * N * 4)
  const q = Array.from({ length: S }, (_, i) => { const t = i / S; return t * t * t * (t * (t * 6 - 15) + 10) })
  for (let z = 0, n = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, n++) {
    const i = x / S | 0, j = y / S | 0, k = z / S | 0, u = q[x % S], w = q[y % S], t = q[z % S]
    const m = (a, b, f) => a + (b - a) * f
    v[n] = m(m(m(L(i, j, k), L(i + 1, j, k), u), m(L(i, j + 1, k), L(i + 1, j + 1, k), u), w), m(m(L(i, j, k + 1), L(i + 1, j, k + 1), u), m(L(i, j + 1, k + 1), L(i + 1, j + 1, k + 1), u), w), t)
  }
  const at = (x, y, z) => v[(((z + N) % N) * N + (y + N) % N) * N + (x + N) % N]
  for (let z = 0, n = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, n += 4) {
    const e = g => Math.max(0, Math.min(255, (g * S / 2 / 4 + .5) * 255))
    out[n] = e(at(x + 1, y, z) - at(x - 1, y, z))
    out[n + 1] = e(at(x, y + 1, z) - at(x, y - 1, z))
    out[n + 2] = e(at(x, y, z + 1) - at(x, y, z - 1))
    out[n + 3] = at(x, y, z) * 255
  }
  // One slice on its own for flat noise: a 2D read is far cheaper on integrated graphics
  const slice = new T.DataTexture(Uint8Array.from({ length: N * N }, (_, i) => out[(23 * N * N + i) * 4 + 3]), N, N, T.RedFormat)
  slice.minFilter = slice.magFilter = T.LinearFilter
  slice.wrapS = slice.wrapT = T.RepeatWrapping
  slice.unpackAlignment = 1
  slice.needsUpdate = true
  const t = new T.Data3DTexture(out, N, N, N)
  t.minFilter = t.magFilter = T.LinearFilter
  t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping
  t.unpackAlignment = 1
  t.needsUpdate = true
  return [t, slice]
}
const [volume, slice] = noiseVolume()

export const NOISE = /* glsl */`
uniform highp sampler3D uNoise;uniform sampler2D uNoise2;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h31(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float n1(float x){float i=floor(x),f=fract(x);return mix(h11(i),h11(i+1.),f*f*(3.-2.*f));}
float n2(vec2 x){return textureLod(uNoise2,x/16.,0.).r;}
float n3(vec3 x){return textureLod(uNoise,x/16.,0.).a;}
vec3 g3(vec3 x){return (textureLod(uNoise,x/16.,0.).rgb-.502)*4.;}
float fbm(vec2 p){return n2(p)*.5+n2(p*2.03+17.1)*.25+n2(p*4.12+51.8)*.125+n2(p*8.37+122.)*.0625;}
`

// Which render pass a pixel belongs to. 0 lit, 1 clay, 2 wireframe, 3 occlusion, 4 normals, 5 parts
export const PASS = /* glsl */`
uniform float uPass; uniform vec4 uBands; uniform float uBandOn; uniform vec2 uRes;
float passAt(vec2 fc){
  if(uBandOn<.5) return uPass;
  float x=fc.x/uRes.x+(fc.y/uRes.y-.5)*.16;
  return x<uBands.x?2.:x<uBands.y?1.:x<uBands.z?3.:x<uBands.w?4.:0.;
}
`
export const passUniforms = {
  uNoise: { value: volume }, uNoise2: { value: slice },
  uPass: { value: 0 }, uBands: { value: new T.Vector4(-1, -1, -1, -1) }, uBandOn: { value: 0 }, uRes: { value: new T.Vector2(1, 1) }
}

const KEYS = [
  { sun: 0, zenith: '#33506a', mid: '#5d7487', west: '#cb9f94', glow: '#ff9660', east: '#8b8793', belt: '#c1938f', shade: '#56667c', stars: 0, venus: .7, key: 2.5, keyCol: '#ffd9b8', rim: 1.2, studio: 1.15, exposure: 1.04 },
  { sun: -6, zenith: '#1a3149', mid: '#3b566c', west: '#a87a78', glow: '#ff7f45', east: '#565c73', belt: '#836778', shade: '#32455a', stars: .25, venus: 1, key: 1.9, keyCol: '#ffd6bd', rim: 1.6, studio: 1.05, exposure: 1.06 },
  { sun: -12, zenith: '#0b1a2a', mid: '#182d40', west: '#454357', glow: '#a5553a', east: '#1f2d41', belt: '#2c344a', shade: '#142232', stars: .8, venus: 1, key: 1.7, keyCol: '#e3e6ee', rim: 1.7, studio: .95, exposure: 1.1 },
  { sun: -18, zenith: '#050a14', mid: '#0a1524', west: '#1b2b40', glow: '#2b3d55', east: '#0c1626', belt: '#0b1620', shade: '#070e15', stars: 1, venus: .8, key: .95, keyCol: '#d3def2', rim: 1.5, studio: .55, exposure: 1.12 }
]
const COLORS = ['zenith', 'mid', 'west', 'glow', 'east', 'belt', 'shade', 'keyCol']
for (const k of KEYS) for (const c of COLORS) k[c] = new T.Color(k[c])

export function evening(sun, out = {}) {
  const x = T.MathUtils.clamp(-sun / 6, 0, 2.9999), i = Math.floor(x), t = x - i
  const a = KEYS[i], b = KEYS[i + 1]
  for (const k in a) {
    if (a[k].isColor) (out[k] ??= new T.Color()).copy(a[k]).lerp(b[k], t)
    else out[k] = T.MathUtils.lerp(a[k], b[k], t)
  }
  out.index = i
  out.mix = t
  return out
}

export const sunAzimuth = new T.Vector3(-.42, 0, -.907).normalize()

export const skyUniforms = {
  uZenith: { value: new T.Color() }, uMid: { value: new T.Color() }, uWest: { value: new T.Color() }, uGlow: { value: new T.Color() },
  uEast: { value: new T.Color() }, uBelt: { value: new T.Color() }, uShade: { value: new T.Color() },
  uSunAz: { value: sunAzimuth }, uSunAlt: { value: 0 }, uVenus: { value: new T.Vector3(0, .2, -1) }, uVenusOn: { value: 0 }, uStars: { value: 0 }, uTime: { value: 0 }, uSkyMap: { value: null }
}

export function setSky(u, state, sun) {
  for (const [k, v] of [['uZenith', 'zenith'], ['uMid', 'mid'], ['uWest', 'west'], ['uGlow', 'glow'], ['uEast', 'east'], ['uBelt', 'belt'], ['uShade', 'shade']]) u[k].value.copy(state[v])
  u.uSunAlt.value = sun
  u.uStars.value = state.stars
  u.uVenusOn.value = state.venus
  // Venus follows the sun down
  const alt = T.MathUtils.degToRad(6.7 + sun * .19), az = .05 + sun * .0008
  u.uVenus.value.set(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt))
}

// The slow part of the sky. It is painted into a panorama and only repainted when the evening moves on.
const PAINT = /* glsl */`
uniform vec3 uZenith,uMid,uWest,uGlow,uEast,uBelt,uShade,uSunAz;
uniform float uSunAlt,uTime;
vec3 skyBase(vec3 d){
  float h=max(d.y,0.);
  float w=clamp(dot(normalize(d.xz+vec2(1e-5)),uSunAz.xz)*.5+.5,0.,1.);
  vec3 hor=mix(uEast,uWest,smoothstep(.42,1.,w));
  vec3 c=mix(hor,uMid,smoothstep(0.,mix(.34,.19,w),h));
  c=mix(c,uZenith,smoothstep(.12,.85,h));
  // Anti-twilight arch: the Belt of Venus above the shadow of the Earth
  float e=smoothstep(.62,.05,w);
  c=mix(c,uBelt,e*smoothstep(.04,.13,h)*smoothstep(.40,.15,h)*.85);
  c=mix(c,uShade,e*smoothstep(.12,.015,h)*.85);
  // Afterglow hugging the western horizon
  c+=uGlow*pow(w,18.)*exp(-h*(24.-uSunAlt*.8))*.42;
  c+=uGlow*pow(w,110.)*exp(-h*19.)*.55;
  return c;
}
vec3 skyPaint(vec3 d){
  vec3 c=skyBase(d);
  float h=max(d.y,0.);
  float az=atan(d.x,-d.z);
  // Long, thin stratus lit from below
  float cl=fbm(vec2(az*2.2+uTime*.0012,h*34.));
  cl=smoothstep(.50,.80,cl)*smoothstep(.0,.05,h)*smoothstep(.42,.12,h);
  float w=clamp(dot(normalize(d.xz+vec2(1e-5)),uSunAz.xz)*.5+.5,0.,1.);
  c=mix(c,mix(uShade,uWest*1.08,smoothstep(.45,.95,w)),cl*.42);
  return c;
}
`

export const SKY = /* glsl */`
uniform vec3 uMid,uZenith,uVenus;uniform float uVenusOn,uStars,uTime;uniform sampler2D uSkyMap;
vec3 sky(vec3 d){
  float h=max(d.y,0.);
  // Rows are spaced by the square root of height, so most of them sit near the horizon
  vec3 c=textureLod(uSkyMap,vec2(atan(d.x,-d.z)*.15915494+.5,sqrt(h)),0.).rgb;
  if(uStars>.01){
    vec3 p=d*170.,i=floor(p),f=fract(p)-.5;
    float r=h31(i+vec3(211.,157.,131.));
    float s=smoothstep(mix(.9955,.989,smoothstep(.55,1.,uStars)),1.,r)*smoothstep(.42,.0,length(f+(vec3(h31(i+7.),h31(i+3.),h31(i+5.))-.5)*.35));
    s*=.65+.35*sin(uTime*(1.+r*3.)+r*900.);
    c+=vec3(.86,.92,1.)*s*uStars*1.5*smoothstep(.02,.3,h);
  }
  if(uVenusOn>.001){float a=acos(clamp(dot(d,uVenus),-1.,1.));
  c+=vec3(1.,.95,.84)*uVenusOn*(exp(-a*a*90000.)*3.6+.000007/(a*a+.00003)+exp(-a*22.)*.03);}
  return c;
}
`

export function createSkyMap(renderer) {
  const target = new T.WebGLRenderTarget(1024, 512, { type: T.HalfFloatType, depthBuffer: false, wrapS: T.RepeatWrapping })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { ...skyUniforms, ...passUniforms },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 vUv;${NOISE}${PAINT}
      void main(){float a=(vUv.x-.5)*6.2831853,h=vUv.y*vUv.y,r=sqrt(max(0.,1.-h*h));gl_FragColor=vec4(skyPaint(vec3(sin(a)*r,h,-cos(a)*r)),1.);}`
  }))
  quad.frustumCulled = false
  const scene = new T.Scene().add(quad), camera = new T.Camera()
  let sunWas = 99, timeWas = -99
  skyUniforms.uSkyMap.value = target.texture
  return {
    scene, camera,
    update(sun, time) {
      if (Math.abs(sun - sunWas) < .02 && Math.abs(time - timeWas) < .25) return
      sunWas = sun
      timeWas = time
      const before = renderer.getRenderTarget()
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      renderer.setRenderTarget(before)
    }
  }
}

export function createSkyDome() {
  const m = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, depthTest: false,
    // Venus itself is drawn after focus and bloom, so it stays a point
    uniforms: { ...skyUniforms, ...passUniforms, uVenusOn: { value: 0 }, uPlain: { value: new T.Color('#1b232b').multiplyScalar(.75) } },
    vertexShader: `varying vec3 vD;void main(){vD=(modelMatrix*vec4(position,0.)).xyz;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*vD,1.);gl_Position=vec4(p.xy,p.w*.99999,p.w);}`,
    fragmentShader: `layout(location = 1) out highp vec4 gInfo;
      varying vec3 vD;uniform vec3 uPlain;${NOISE}${PASS}${SKY}
      void main(){vec3 d=normalize(vD);float p=passAt(gl_FragCoord.xy);
        gl_FragColor=vec4(p<.5?sky(vec3(d.x,abs(d.y),d.z)):uPlain,1.);gInfo=vec4(0.,0.,0.,0.);}`
  })
  const mesh = new T.Mesh(new T.SphereGeometry(1, 48, 32), m)
  mesh.renderOrder = -10
  mesh.frustumCulled = false
  return mesh
}

// Reflections for the instrument: the same sky plus soft studio panels, filtered once per key.
export function createEnvironments(renderer) {
  const u = {}
  for (const k in skyUniforms) u[k] = { value: skyUniforms[k].value?.clone?.() ?? skyUniforms[k].value }
  u.uStudio = { value: 1 }
  u.uNoise = passUniforms.uNoise
  u.uNoise2 = passUniforms.uNoise2
  const m = new T.ShaderMaterial({
    side: T.BackSide, uniforms: u, depthWrite: false,
    vertexShader: `varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 vD;uniform float uStudio;${NOISE}${PAINT}
      // Soft rectangular panel facing the origin
      float panel(vec3 d,vec3 n,vec3 up,vec2 s,float e){
        float k=dot(d,n);if(k<.02)return 0.;
        vec3 r=normalize(cross(up,n)),q=cross(n,r);vec2 p=abs(vec2(dot(d,r),dot(d,q))/k)-s;
        return smoothstep(e,-e,p.x)*smoothstep(e,-e,p.y);}
      void main(){vec3 d=normalize(vD);
        vec3 c=skyBase(vec3(d.x,abs(d.y),d.z));
        if(d.y<0.)c*=mix(.62,.16,smoothstep(0.,-.55,d.y));
        vec3 cool=vec3(.86,.93,1.),warm=vec3(1.,.90,.80);
        float s=0.;vec3 l=vec3(0.);
        l+=cool*panel(d,normalize(vec3(-.55,.62,.62)),vec3(0,1,0),vec2(.30,.62),.10)*3.0;   // key panel, front left
        l+=warm*panel(d,normalize(vec3(.95,.22,.30)),vec3(0,1,0),vec2(.085,1.1),.03)*4.2;    // tall strip, right
        l+=cool*panel(d,normalize(vec3(-.98,.18,-.12)),vec3(0,1,0),vec2(.07,1.0),.03)*3.6;   // tall strip, left
        l+=cool*panel(d,normalize(vec3(.10,1.,-.10)),vec3(0,0,1),vec2(.85,.17),.07)*2.6;     // overhead bank
        l+=warm*panel(d,normalize(vec3(.35,.20,1.)),vec3(0,1,0),vec2(1.15,.05),.03)*2.2;     // low front line
        l+=cool*panel(d,normalize(vec3(.42,.52,1.)),vec3(0,1,0),vec2(.66,.27),.22)*2.1;    // broad front fill
        gl_FragColor=vec4(c*1.15+l*uStudio,1.);}`
  })
  const scene = new T.Scene()
  scene.add(new T.Mesh(new T.SphereGeometry(10, 48, 32), m))
  const pmrem = new T.PMREMGenerator(renderer)
  const maps = KEYS.map(k => {
    setSky(u, k, k.sun)
    u.uStudio.value = k.studio
    return pmrem.fromScene(scene, .012, .1, 30).texture
  })
  pmrem.dispose()
  m.dispose()
  return maps
}
