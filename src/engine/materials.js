// Surfaces. Detail is computed in millimetres in the space of each part, so it holds up at any zoom.
import * as T from 'three'
import { NOISE, PASS, passUniforms, skyUniforms } from './sky.js'

export const shared = {
  uEnvB: { value: null }, uEnvMix: { value: 0 }, uGlow: { value: 1 }, uClock: { value: 0 },
  uCut: { value: new T.Vector4(1, 0, 0, 10) }, uCutOn: { value: 0 }, uGlaze: { value: new T.Color('#ece7dc') }, uFleck: { value: 1 },
  uRingBoard: { value: null }, uMainBoard: { value: null }
}

const KIND = { porcelain: 1, bisque: 2, graphite: 3, gunmetal: 4, steel: 4, nickel: 4, brass: 4, titanium: 5, titaniumback: 5, copper: 6, gold: 4, elastomer: 7, spider: 8, felt: 9, pcb: 10, foil: 11, kapton: 12, amber: 13, led: 13, chip: 14 }
// Evening light is low, so the darkest finishes are lifted a step from the Blender source
const LIFT = { graphite: '#454a51', gunmetal: '#85878a', elastomer: '#26292e', chip: '#1d1f22', steel: '#c6c8ca' }
const RING = /^(Bezel|Diaphragm|Surround|Coil|Spider|Magnets|Emitters|Flex|Housing|Logic|Spreader|RearPlate)/
// Modelled as single surfaces, so both sides have to be drawn
const SHEET = new Set(['titanium', 'titaniumback', 'kapton', 'chip'])
const TURNED = /^(Dial|DialCore)$/

const DETAIL = /* glsl */`
uniform int uKind,uAxis,uBoard; uniform vec3 uGlaze; uniform float uFleck; uniform sampler2D uRingBoard, uMainBoard;
// Lathe marks: a 1D height profile along u, faded out before it can alias.
float groove(float u,float freq){
  float x=u*freq,w=fwidth(x);
  float k=1.-smoothstep(.25,.9,w);
  return k<=0.?0.:(n1(x+.5)-n1(x-.5))*k;
}
struct Detail{vec3 tint;float rough;vec3 bump;float metal;};
Detail detail(vec3 P,vec3 N,vec3 V){
  Detail o=Detail(vec3(1.),1.,vec3(0.),0.);
  float px=length(fwidth(P));            // millimetres per pixel
  float close=1.-smoothstep(.10,.45,px); // fine grain only when the camera is near
  float r=P.z,face=abs(N.y);vec3 out3=vec3(0,0,1),run=vec3(0,1,0);
  if(uAxis==1){r=length(P.xy);out3=vec3(P.xy/max(r,.001),0.);face=abs(N.z);run=vec3(0,0,1);}
  else if(uAxis==2){r=length(P.xz);out3=vec3(P.x,0.,P.z)/max(r,.001);}
  if(uKind==1){
    // Fired porcelain: cloudy glaze, iron flecks, slight orange peel
    float cloud=n3(P*.09);
    o.tint=mix(vec3(.965,.96,.95),vec3(1.02,1.015,1.),cloud);
    vec3 c=P*.62;vec3 i=floor(c);float s=h31(i);
    float d=length(fract(c)-.5+(vec3(h31(i+1.),h31(i+2.),h31(i+3.))-.5)*.5);
    float spot=step(.955,s)*smoothstep(.10+.16*fract(s*71.),.02,d);
    c=P*1.9;i=floor(c);s=h31(i+9.);d=length(fract(c)-.5);
    spot=max(spot,step(.975,s)*smoothstep(.34,.10,d)*.7);
    o.tint*=mix(vec3(1.),vec3(.40,.28,.20),spot*uFleck);
    o.rough=.8+.45*n3(P*.35);
    o.bump=g3(P*.42)*.010+g3(P*3.1)*.012*close;
  }else if(uKind==2){
    o.tint=vec3(.92+.14*n3(P*2.4));o.bump=g3(P*5.)*.10*close;
  }else if(uKind==3){
    // Bead-blasted, dyed anodising
    o.tint=vec3(.90+.16*n3(P*.22));
    o.rough=.86+.26*n3(P*1.4);
    o.bump=g3(P*6.5)*.075*close+out3*groove(r,2.2)*face*.05;
  }else if(uKind==4){
    // Turned metal
    o.bump=out3*(groove(r,5.5)*.10+groove(r,1.7)*.05)*face+run*groove(dot(P,run),5.)*.07*(1.-face);
    o.rough=.82+.4*n3(P*vec3(.35));
  }else if(uKind==5){
    // Heat-treated titanium: straw at the throat, violet and blue towards the rim
    float t=clamp((length(P.xy)-47.5)/32.,0.,1.);
    if(uAxis!=1)t=.35;
    vec3 straw=vec3(1.12,.92,.62),plum=vec3(.86,.66,.86),blue=vec3(.56,.74,1.08),raw=vec3(1.);
    vec3 heat=mix(straw,raw,smoothstep(.0,.30,t));
    heat=mix(heat,plum,smoothstep(.52,.80,t));heat=mix(heat,blue,smoothstep(.76,1.,t));
    float fres=pow(1.-abs(dot(N,V)),2.);
    o.tint=mix(vec3(1.),heat,.72)*(1.+fres*.15);
    o.rough=.78+.5*n3(vec3(P.xy*.5,P.z*2.));
    o.bump=out3*groove(r+n3(P*.6)*.4,7.)*.09;
  }else if(uKind==6){
    o.tint=mix(vec3(.86,.80,.78),vec3(1.08,1.,.95),n3(P*.7));o.rough=.75+.6*n3(P*1.1);o.bump=g3(P*4.)*.05*close;
  }else if(uKind==7){
    o.bump=g3(P*7.)*.12*close;o.rough=.9+.2*n3(P*3.);
  }else if(uKind==8){
    // Resin-dipped weave
    float a=atan(P.y,P.x)*150.,b=length(P.xy)*2.6;
    float keep=1.-smoothstep(.35,1.1,max(fwidth(b),length(P.xy)*2.4*fwidth(P.x+P.y)/2.));
    float wv=sin(a)*sin(b*6.283);
    o.tint=vec3(1.+.28*wv*keep);o.bump=vec3(cos(a)*sin(b*6.283),sin(a)*cos(b*6.283),0.)*.18*keep;
  }else if(uKind==9){
    o.tint=vec3(.7+.7*n3(P*3.5));
  }else if(uKind==11){
    o.bump=g3(P*.42)*.16+g3(P*1.3)*.09;o.rough=.8+.5*n3(P*.8);
  }else if(uKind==12){
    o.tint=vec3(.9+.25*n3(P*.5));o.rough=.7+.6*n3(P*.9);
  }
  return o;
}
`

const HEAD = /* glsl */`
layout(location = 1) out highp vec4 gInfo;
varying vec3 vP; varying vec3 vPN; varying vec3 vW;
uniform mat4 modelViewMatrix;
uniform samplerCube uEnvB; uniform float uEnvMix, uGlow, uClock, uCutOn, uId, uHi, uGhost; uniform vec4 uCut;
${NOISE}${PASS}${DETAIL}
vec3 capTint(float id){return .5+.5*cos(6.283*(id*.381966+vec3(.02,.35,.62)));}
`

// Two versions of every surface. `solid` draws front faces only and never discards, so hidden pixels are
// skipped early. `open` can be cut or dissolved, and is swapped in only while that is happening.
function patch(m, own, open) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, passUniforms, own)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uToPart; varying vec3 vP; varying vec3 vPN; varying vec3 vW;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vP=(uToPart*vec4(position,1.)).xyz*1000.; vPN=normalize(mat3(uToPart)*normal); vW=(modelMatrix*vec4(position,1.)).xyz;`)
    const env = T.ShaderChunk.envmap_physical_pars_fragment
      .replace(/textureLod\( envMap, ([^;]+) \);/g, 'mix( textureLod( envMap, $1 ), textureLod( uEnvB, $1 ), uEnvMix );')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + HEAD)
      .replace('#include <envmap_physical_pars_fragment>', env)
      .replace('#include <clipping_planes_fragment>', `
        float pass=passAt(gl_FragCoord.xy);
        vec3 pv=normalize(vViewPosition);
        ${open ? `if(uCutOn>.5&&dot(vW,uCut.xyz)>uCut.w)discard;
        if(uGhost>.001){
          float f=pow(1.-abs(dot(normalize(vNormal),pv)),2.2);
          float d=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
          if(d>mix(1.,f*.42+.015,min(uGhost,1.))*(1.-clamp(uGhost-1.,0.,1.)))discard;
        }` : ''}`)
      .replace('#include <color_fragment>', `
        float bakedAO=vColor.r;
        vec3 PN=normalize(vPN);
        Detail dt=detail(vP,PN,normalize(transpose(mat3(modelViewMatrix))*pv));
        diffuseColor.rgb*=dt.tint;
        if(uKind==1)diffuseColor.rgb*=uGlaze;
        float gold=0.,silk=0.,trace=0.;
        if(uBoard>0){
          vec3 bt=uBoard==1?textureGrad(uRingBoard,vec2(vP.x/160.+.5,.5-vP.y/160.),dFdx(vP.xy)/160.,dFdy(vP.xy)/160.).rgb:textureGrad(uMainBoard,vec2(vP.x/100.+.5,.5+vP.z/78.),dFdx(vP.xz)/90.,dFdy(vP.xz)/90.).rgb;
          if((uBoard==1?abs(PN.z):abs(PN.y))>.6){trace=bt.r;gold=smoothstep(.35,.65,bt.g);silk=smoothstep(.35,.7,bt.b);}
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.085,.075),trace*.85);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.58,.24),gold);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.70,.62),silk*(1.-gold));
        }
        if(pass>.5){diffuseColor.rgb=pass>1.5&&pass<2.5?vec3(.05,.065,.08):vec3(.42,.415,.40);}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor*dt.rough,.06,1.);
        roughnessFactor=mix(roughnessFactor,.28,gold);roughnessFactor=mix(roughnessFactor,.36,trace*.5);
        if(pass>.5)roughnessFactor=.72;`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor=max(metalnessFactor,gold);
        if(pass>.5)metalnessFactor=0.;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if(pass<.5||pass>3.5){vec3 b=dt.bump-PN*dot(dt.bump,PN);normal=normalize(normal-normalize(mat3(modelViewMatrix)*vec3(1.,0.,0.))*b.x-normalize(mat3(modelViewMatrix)*vec3(0.,1.,0.))*b.y-normalize(mat3(modelViewMatrix)*vec3(0.,0.,1.))*b.z);}`)
      .replace('#include <emissivemap_fragment>', `
        totalEmissiveRadiance*=uGlow*step(pass,.5);`)
      .replace('#include <aomap_fragment>', `
        float vis=bakedAO;
        reflectedLight.indirectDiffuse*=vis;
        reflectedLight.indirectSpecular*=mix(vis,1.,.25);
        reflectedLight.directDiffuse*=mix(1.,vis,.35);
        reflectedLight.directSpecular*=mix(1.,vis,.6);
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect*=vis;
        #endif`)
      .replace('#include <opaque_fragment>', `
          // A little light travels through thin glaze
          if(uKind==1)outgoingLight+=diffuseColor.rgb*vec3(.022,.012,.007)*uGlow*step(pass,.5);
        float rimF=pow(1.-abs(dot(normal,pv)),2.);
        outgoingLight+=uHi*vec3(1.,.52,.22)*(.10+rimF*1.1);
        if(pass>2.5&&pass<3.5)outgoingLight=vec3(mix(.16,.94,pow(bakedAO,1.5)));
        if(pass>3.5&&pass<4.5)outgoingLight=pow(normal*.5+.5,vec3(2.));
        if(pass>4.5)outgoingLight=pow(capTint(uId),vec3(1.7))*(.35+.75*abs(dot(normal,pv)));
        ${open ? `if(uCutOn>.5&&!gl_FrontFacing&&uKind!=5&&uKind!=12&&uKind!=14&&dot(cameraPosition,uCut.xyz)>uCut.w){
          // Section face: flat tone with a drafting hatch, its angle and pitch set by the part
          float a=mod(uId,2.)<.5?.785:2.356,pitch=5.+mod(uId,3.)*1.6;
          vec2 fc=gl_FragCoord.xy;float hx=abs(fract((fc.x*cos(a)+fc.y*sin(a))/pitch)-.5);
          outgoingLight=mix(vec3(.83,.24,.10),vec3(.30,.055,.02),smoothstep(.34,.42,hx))*(.8+.2*capTint(uId).r);
          normal=vec3(0.,0.,1.);
        }` : ''}
        #include <opaque_fragment>
        gInfo=vec4(normal,uId);`)
  }
  m.customProgramCacheKey = () => open ? 'vesper-open' : 'vesper'
  return m
}

// Until the real surfaces have compiled, the instrument stands as a silhouette against the sunset
const silhouette = new T.ShaderMaterial({
  uniforms: { ...skyUniforms, ...passUniforms }, side: T.DoubleSide,
  vertexShader: 'varying vec3 vN;varying vec3 vV;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-p.xyz;gl_Position=projectionMatrix*p;}',
  fragmentShader: `layout(location = 1) out highp vec4 gInfo;varying vec3 vN;varying vec3 vV;uniform vec3 uMid,uWest;
    void main(){vec3 n=normalize(vN),v=normalize(vV);n*=gl_FrontFacing?1.:-1.;float f=pow(1.-clamp(dot(n,v),0.,1.),4.);
    gl_FragColor=vec4(uMid*.045+uWest*f*.16,1.);gInfo=vec4(n,.9);}`
})

// Stand-ins that need exactly the shader programs the model will need
export function rehearsal() {
  const g = new T.PlaneGeometry(.001, .001)
  g.setAttribute('color', new T.BufferAttribute(new Uint8Array(16).fill(255), 4, true))
  const own = { uId: { value: 0 }, uHi: { value: 0 }, uGhost: { value: 0 }, uKind: { value: 0 }, uAxis: { value: 0 }, uBoard: { value: 0 }, uToPart: { value: new T.Matrix4() } }
  const group = new T.Group()
  for (const Type of [T.MeshStandardMaterial, T.MeshPhysicalMaterial]) for (const open of [false, true]) {
    const m = new Type({ vertexColors: true, side: open ? T.DoubleSide : T.FrontSide })
    if (Type === T.MeshPhysicalMaterial) m.clearcoat = 1
    const x = new T.Mesh(g, patch(m, own, open))
    x.receiveShadow = true
    group.add(x)
  }
  group.add(new T.Mesh(g, silhouette))
  return group
}

export function dress(root) {
  const parts = new Map()
  const tmp = new T.Matrix4()
  root.updateMatrixWorld(true)
  let id = 0
  for (const node of [...root.children]) {
    const name = node.name
    const part = { name, node, id: ++id, meshes: [], home: node.position.clone(), uniforms: { uId: { value: id }, uHi: { value: 0 }, uGhost: { value: 0 } } }
    const inverse = node.matrixWorld.clone().invert()
    node.traverse(o => {
      if (!o.isMesh) return
      const src = o.material, mat = src.name
      const metal = src.metalness, rough = src.roughness
      const kind = KIND[mat] ?? 0
      const axis = RING.test(name) ? 1 : TURNED.test(name) ? 2 : 0
      const glazed = kind === 1 || mat === 'kapton'
      const m = new (glazed ? T.MeshPhysicalMaterial : T.MeshStandardMaterial)({ color: kind === 1 ? 0xffffff : src.color, metalness: metal, roughness: rough, vertexColors: true, side: T.DoubleSide })
      m.name = mat
      if (kind === 1) Object.assign(m, { clearcoat: 1, clearcoatRoughness: .045, roughness: .42, ior: 1.5 })
      if (mat === 'kapton') Object.assign(m, { clearcoat: .6, clearcoatRoughness: .2 })
      if (LIFT[mat]) m.color.set(LIFT[mat])
      if (mat === 'amber') { m.color.set('#6b3006'); m.emissive.set('#ffa136'); m.emissiveIntensity = 1.7 }
      if (mat === 'led') { m.emissive.set('#ffc98a'); m.emissiveIntensity = 2.4 }
      const board = mat !== 'pcb' ? 0 : name === 'Logic' ? 1 : name === 'Board' ? 2 : 0
      tmp.multiplyMatrices(inverse, o.matrixWorld)
      const own = { ...part.uniforms, uKind: { value: kind }, uAxis: { value: axis }, uBoard: { value: board }, uToPart: { value: tmp.clone() } }
      const open = patch(m.clone(), own, true)
      m.shadowSide = open.shadowSide = T.DoubleSide
      if (!SHEET.has(mat)) m.side = T.FrontSide
      o.userData.open = open
      o.userData.solid = SHEET.has(mat) ? open : patch(m, own, false)
      o.material = silhouette
      o.castShadow = kind !== 13
      o.receiveShadow = true
      part.meshes.push(o)
    })
    node.updateMatrixWorld(true)
    const box = new T.Box3().setFromObject(node)
    part.center = box.getCenter(new T.Vector3()).sub(node.position)
    part.size = box.getSize(new T.Vector3())
    parts.set(name, part)
  }
  return parts
}

export const wireMaterial = new T.ShaderMaterial({
  wireframe: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  uniforms: { ...passUniforms, uCut: shared.uCut, uCutOn: shared.uCutOn },
  vertexShader: 'varying vec3 vN;varying vec3 vW;void main(){vN=normalize(normalMatrix*normal);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z-=.00002*gl_Position.w;}',
  fragmentShader: `layout(location = 1) out highp vec4 gInfo;varying vec3 vN;varying vec3 vW;uniform vec4 uCut;uniform float uCutOn;${PASS}
    void main(){float p=passAt(gl_FragCoord.xy);if(p<1.5||p>2.5||(uCutOn>.5&&dot(vW,uCut.xyz)>uCut.w))discard;
    gl_FragColor=vec4(vec3(.60,.80,.92)*(.4+.6*abs(vN.z)),.34);gInfo=vec4(vN,0.)*0.;}`
})
