// Image pipeline: ambient occlusion, depth of field, bloom, grade, and the live technical drawing.
import * as T from 'three'
import { NOISE, PASS, passUniforms } from './sky.js'

const VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'
const VIEW = /* glsl */`
uniform sampler2D tDepth;uniform vec4 uProj;uniform vec2 uClip;
float lin(vec2 uv){float d=texture2D(tDepth,uv).x;return uClip.x*uClip.y/(uClip.y-d*(uClip.y-uClip.x));}
vec3 view(vec2 uv){float z=lin(uv);return vec3((uv*2.-1.+uProj.zw)*z/uProj.xy,-z);}
`

export class Post {
  constructor(renderer) {
    this.renderer = renderer
    this.scene = new T.Scene()
    this.camera = new T.Camera()
    this.quad = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)).setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)))
    this.quad.frustumCulled = false
    this.scene.add(this.quad)
    this.view = { tDepth: { value: null }, uProj: { value: new T.Vector4() }, uClip: { value: new T.Vector2() } }
    const mat = (uniforms, fragmentShader) => new T.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false })
    this.ao = mat({ ...this.view, tInfo: { value: null }, uPx: { value: new T.Vector2() }, uRadius: { value: .017 } }, `varying vec2 vUv;uniform sampler2D tInfo;uniform vec2 uPx;uniform float uRadius;${VIEW}
      void main(){vec4 g=texture2D(tInfo,vUv);if(g.w<.25){gl_FragColor=vec4(1.);return;}
        vec3 p=view(vUv),n=normalize(g.xyz);if(g.w<.75){gl_FragColor=vec4(1.);return;}
        float spin=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.2831;
        float rad=clamp(uRadius*uProj.y*.5/-p.z,.002,.12);float o=0.;
        for(int i=0;i<12;i++){float f=(float(i)+.5)/12.;float a=spin+float(i)*2.39996;
          vec2 uv=vUv+vec2(cos(a)*uPx.x/uPx.y,sin(a))*rad*f;vec3 v=view(uv)-p;float d=dot(v,v);
          o+=max(dot(v,n)-.00035,0.)/(d+.00002)*smoothstep(uRadius*uRadius*2.2,0.,d);}
        gl_FragColor=vec4(vec3(clamp(1.-o*uRadius*.34,0.,1.)),1.);}`)
    this.blur = mat({ ...this.view, tMap: { value: null }, uPx: { value: new T.Vector2() } }, `varying vec2 vUv;uniform sampler2D tMap;uniform vec2 uPx;${VIEW}
      void main(){float z=lin(vUv),s=0.,w=0.;for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){vec2 uv=vUv+(vec2(x,y)+.5)*uPx;float k=exp(-abs(lin(uv)-z)*160.)+.001;s+=texture2D(tMap,uv).r*k;w+=k;}gl_FragColor=vec4(vec3(s/w),1.);}`)
    this.dof = mat({ ...this.view, tMap: { value: null }, tInfo: { value: null }, uFocus: { value: 1 }, uAperture: { value: 0 }, uAspect: { value: 1 }, uTaps: { value: 44 } }, `varying vec2 vUv;uniform sampler2D tMap;uniform float uFocus,uAperture,uAspect,uTaps;${VIEW}
      float coc(vec2 uv){float z=lin(uv);return clamp(abs(z-uFocus)/z*uAperture,0.,1.)*.021;}
      void main(){float c=coc(vUv),z=lin(vUv);vec4 s=vec4(min(texture2D(tMap,vUv).rgb,vec3(9.)),1.);
        for(int i=1;i<44;i++){if(float(i)>=uTaps)break;float r=sqrt(float(i)/uTaps)*.021,a=float(i)*2.39996;vec2 uv=vUv+vec2(cos(a)/uAspect,sin(a))*r;
          float cs=coc(uv),zs=lin(uv);if(zs>z)cs=min(cs,c*1.4);float w=smoothstep(r-.0022,r+.0006,cs);
          vec3 t=min(texture2D(tMap,uv).rgb,vec3(9.));w*=1.+dot(t,vec3(.33))*.5;s+=vec4(t*w,w);}
        gl_FragColor=vec4(s.rgb/s.w,c/.021);}`)
    this.pre = mat({ tMap: { value: null }, uPx: { value: new T.Vector2() } }, `varying vec2 vUv;uniform sampler2D tMap;uniform vec2 uPx;
      vec3 f(vec2 o){vec3 c=min(texture2D(tMap,vUv+o*uPx).rgb,vec3(14.));float l=max(c.r,max(c.g,c.b));return c*max(l-1.02,0.)/max(l,.001);}
      void main(){gl_FragColor=vec4((f(vec2(-.5))+f(vec2(.5,-.5))+f(vec2(-.5,.5))+f(vec2(.5)))*.25,1.);}`)
    this.down = mat({ tMap: { value: null }, uPx: { value: new T.Vector2() } }, `varying vec2 vUv;uniform sampler2D tMap;uniform vec2 uPx;
      void main(){vec3 c=texture2D(tMap,vUv).rgb*4.;c+=texture2D(tMap,vUv+uPx).rgb+texture2D(tMap,vUv-uPx).rgb+texture2D(tMap,vUv+uPx*vec2(1,-1)).rgb+texture2D(tMap,vUv+uPx*vec2(-1,1)).rgb;gl_FragColor=vec4(c/8.,1.);}`)
    this.up = mat({ tMap: { value: null }, uPx: { value: new T.Vector2() }, uGain: { value: 1 } }, `varying vec2 vUv;uniform sampler2D tMap;uniform vec2 uPx;uniform float uGain;
      void main(){vec3 c=vec3(0.);c+=texture2D(tMap,vUv+uPx*vec2(-1,-1)).rgb+texture2D(tMap,vUv+uPx*vec2(1,-1)).rgb+texture2D(tMap,vUv+uPx*vec2(-1,1)).rgb+texture2D(tMap,vUv+uPx).rgb;
        c+=2.*(texture2D(tMap,vUv+uPx*vec2(-1,0)).rgb+texture2D(tMap,vUv+uPx*vec2(1,0)).rgb+texture2D(tMap,vUv+uPx*vec2(0,-1)).rgb+texture2D(tMap,vUv+uPx*vec2(0,1)).rgb)+4.*texture2D(tMap,vUv).rgb;gl_FragColor=vec4(c/16.*uGain,1.);}`)
    this.up.blending = T.AdditiveBlending
    this.up.transparent = true
    this.uniforms = {
      ...this.view, ...passUniforms, tMap: { value: null }, tInfo: { value: null }, tAO: { value: null }, tDof: { value: null }, tBloom: { value: null }, uAOOn: { value: 1 }, uDofOn: { value: 0 },
      uExposure: { value: 1 }, uDraw: { value: 0 }, uPaper: { value: new T.Color('#dfe5e6').convertLinearToSRGB() }, uInk: { value: new T.Color('#182634').convertLinearToSRGB() }, uSeed: { value: 0 }, uDpr: { value: 1 }, uFade: { value: 0 }, uStar: { value: new T.Vector3() }, uEye: { value: new T.Vector2(.5, .5) }
    }
    this.final = mat(this.uniforms, `varying vec2 vUv;uniform sampler2D tMap,tInfo,tAO,tDof,tBloom;uniform float uAOOn,uDofOn,uExposure,uDraw,uSeed,uDpr,uFade;uniform vec3 uPaper,uInk,uStar;uniform vec2 uEye;${VIEW}${NOISE}${PASS}
      vec3 neutral(vec3 c){float s=.76,d=.15;float x=min(c.r,min(c.g,c.b));float o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<s)return c;float k=1.-s;float np=1.-k*k/(p+k-s);c*=np/p;float g=1.-1./(d*(p-np)+1.);return mix(c,vec3(np),g);}
      void main(){
        vec2 px=1./uRes;float pass=passAt(gl_FragCoord.xy);
        vec3 c=texture2D(tMap,vUv).rgb;
        if(pass<.5){
          if(uAOOn>.5)c*=mix(1.,texture2D(tAO,vUv).r,.85);
          if(uDofOn>.5){vec4 d=texture2D(tDof,vUv);c=mix(c,d.rgb,smoothstep(.04,.22,d.a));}
          c+=texture2D(tBloom,vUv).rgb*.34;
          if(uStar.z>.001){
            float r=length((vUv-uStar.xy)*uRes)/uDpr,open=(1.-step(.25,texture2D(tInfo,uStar.xy).w));
            c+=vec3(1.,.96,.88)*uStar.z*open*((1.-step(.25,texture2D(tInfo,vUv).w))*(exp(-r*r*.34)*5.+.55/(1.+r*r*.7))+exp(-r*.10)*.05);
          }
        }
        // The evening closes in around whatever the camera is looking at: deep blue, never plain black
        vec2 off=(vUv-mix(vec2(.5),uEye,.7))*vec2(1.12,1.);float edge=smoothstep(.20,.80,length(off));
        c*=uExposure;
        c=neutral(c);
        if(pass<.5){
          // Grade: cool the toe, lift the shoulder, then the vignette
          c=mix(c,c*c*(3.-2.*c),.10);
          float l=dot(c,vec3(.2126,.7152,.0722));
          c=mix(c,c*vec3(.90,.98,1.08),(1.-smoothstep(0.,.35,l))*.5);
          c=mix(c,c*vec3(.20,.27,.42)+vec3(.0004,.0012,.0028),edge*.92);
        }
        c=mix(12.92*c,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));
        if(uDraw>.001){
          float gate=smoothstep(0.,.035,uDraw*1.12-(vUv.x*.8+(1.-vUv.y)*.2)-.0);
          if(gate>.001){
            vec2 o=px*max(1.,uDpr*.85);
            vec4 g=texture2D(tInfo,vUv);float z=lin(vUv);
            vec4 a=texture2D(tInfo,vUv+vec2(o.x,0.)),b=texture2D(tInfo,vUv-vec2(o.x,0.)),e=texture2D(tInfo,vUv+vec2(0.,o.y)),f=texture2D(tInfo,vUv-vec2(0.,o.y));
            float body=step(.75,max(g.w,max(max(a.w,b.w),max(e.w,f.w))));
            float ids=max(max(abs(a.w-g.w),abs(b.w-g.w)),max(abs(e.w-g.w),abs(f.w-g.w)));
            float nd=max(1.-dot(a.xyz,b.xyz),1.-dot(e.xyz,f.xyz));
            float zd=abs(lin(vUv+vec2(o.x,0.))+lin(vUv-vec2(o.x,0.))+lin(vUv+vec2(0.,o.y))+lin(vUv-vec2(0.,o.y))-4.*z)/z;
            float outline=smoothstep(.2,.7,ids)*body;
            float crease=smoothstep(.10,.55,nd)*body*.62;
            float step_=smoothstep(.0012,.005,zd)*body*.8;
            float line=clamp(max(outline,max(crease,step_)),0.,1.);
            float inside=step(.75,g.w);
            float lum=dot(c,vec3(.3,.6,.1));
            vec2 fc=gl_FragCoord.xy/uDpr;
            float h1=smoothstep(.40,.47,abs(fract((fc.x+fc.y)/6.)-.5)),h2=smoothstep(.40,.47,abs(fract((fc.x-fc.y)/6.)-.5));
            float tone=inside*(h1*smoothstep(.40,.10,lum)*.34+h2*smoothstep(.16,.02,lum)*.26);
            vec3 paper=uPaper*(1.-.03*n2(gl_FragCoord.xy*.35)-.03*fbm(vUv*vec2(9.,6.)));
            paper=mix(paper,paper*vec3(.955,.965,.975),inside*.7);
            paper*=1.-edge*vec3(.13,.11,.09);
            vec3 d=mix(paper,uInk,clamp(max(line,tone),0.,1.));
            c=mix(c,d,gate);
            c=mix(c,uInk,smoothstep(.0,.3,gate)*(1.-smoothstep(.7,1.,gate))*.55);
          }
        }
        c+=(h21(gl_FragCoord.xy+uSeed)-.5)*(.022*(1.-uDraw*.6));
        gl_FragColor=vec4(mix(c,vec3(.012,.024,.036),uFade),1.);}`)
    // Edge smoothing for the lighter tiers, which draw without multisampling
    this.smooth = mat({ tMap: { value: null }, uPx: { value: new T.Vector2() } }, `varying vec2 vUv;uniform sampler2D tMap;uniform vec2 uPx;
      void main(){const vec3 L=vec3(.299,.587,.114);vec3 m=texture2D(tMap,vUv).rgb;
        float a=dot(texture2D(tMap,vUv+vec2(-.5,-.5)*uPx).rgb,L),b=dot(texture2D(tMap,vUv+vec2(.5,-.5)*uPx).rgb,L),c=dot(texture2D(tMap,vUv+vec2(-.5,.5)*uPx).rgb,L),d=dot(texture2D(tMap,vUv+vec2(.5,.5)*uPx).rgb,L),l=dot(m,L);
        float lo=min(l,min(min(a,b),min(c,d))),hi=max(l,max(max(a,b),max(c,d)));
        if(hi-lo<max(.03,hi*.09)){gl_FragColor=vec4(m,1.);return;}
        vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float k=max((a+b+c+d)*.03,.008);
        g=clamp(g/(min(abs(g.x),abs(g.y))+k),-6.,6.)*uPx;
        vec3 x=.5*(texture2D(tMap,vUv-g*.1667).rgb+texture2D(tMap,vUv+g*.1667).rgb);
        vec3 y=x*.5+.25*(texture2D(tMap,vUv-g*.5).rgb+texture2D(tMap,vUv+g*.5).rgb);
        float q=dot(y,L);gl_FragColor=vec4(q<lo||q>hi?x:y,1.);}`)
    const rt = (o = {}) => new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, depthBuffer: false, ...o })
    this.rt = { flat: rt({ type: T.UnsignedByteType }), ao: rt({ type: T.UnsignedByteType }), ao2: rt({ type: T.UnsignedByteType }), dof: rt(), bloom: Array.from({ length: 6 }, () => rt()) }
    this.main = null
  }

  // Stand-ins for compiling ahead: the passes that draw to the screen, or all the others
  group(screen = false) {
    const last = this.fxaa ? [this.smooth] : [this.final]
    const rest = [this.ao, this.blur, this.dof, this.pre, this.down, this.up, this.final, this.smooth].filter(m => !last.includes(m) && !(m === this.smooth))
    return new T.Group().add(...(screen ? last : rest).map(m => new T.Mesh(this.quad.geometry, m)))
  }

  resize(w, h, samples) {
    if (this.main && this.main.samples !== samples) { this.main.dispose(); this.main = null }
    if (!this.main) {
      this.main = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, count: 2, samples, depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType) })
      this.main.textures[1].minFilter = this.main.textures[1].magFilter = T.NearestFilter
    }
    this.w = w; this.h = h
    this.main.setSize(w, h)
    this.fxaa = samples < 4
    if (this.fxaa) this.rt.flat.setSize(w, h)
    const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1)
    this.rt.ao.setSize(hw, hh)
    this.rt.ao2.setSize(hw, hh)
    this.rt.dof.setSize(hw, hh)
    let a = hw, b = hh
    for (const r of this.rt.bloom) { r.setSize(Math.max(1, a), Math.max(1, b)); a >>= 1; b >>= 1 }
  }

  draw(material, target) {
    this.quad.material = material
    this.renderer.setRenderTarget(target)
    this.renderer.render(this.scene, this.camera)
  }

  render(camera, o) {
    const { main, rt, uniforms: u, renderer } = this
    const auto = renderer.autoClear
    renderer.autoClear = false
    const p = camera.projectionMatrix.elements
    this.view.uProj.value.set(p[0], p[5], p[8], p[9])
    this.view.uClip.value.set(camera.near, camera.far)
    this.view.tDepth.value = main.depthTexture
    const [color, info] = main.textures
    const inked = o.draw > .999
    if (o.ao && !inked) {
      this.ao.uniforms.tInfo.value = info
      this.ao.uniforms.uPx.value.set(this.h, this.w)
      this.draw(this.ao, rt.ao)
      this.blur.uniforms.tMap.value = rt.ao.texture
      this.blur.uniforms.uPx.value.set(1 / rt.ao.width, 1 / rt.ao.height)
      this.draw(this.blur, rt.ao2)
    }
    const dof = o.aperture > .01
    if (dof) {
      const d = this.dof.uniforms
      d.tMap.value = color
      d.uFocus.value = o.focus
      d.uAperture.value = o.aperture
      d.uTaps.value = o.taps
      d.uAspect.value = this.w / this.h
      this.draw(this.dof, rt.dof)
    }
    if (!inked) {
    this.pre.uniforms.tMap.value = color
    this.pre.uniforms.uPx.value.set(1 / this.w, 1 / this.h)
    this.draw(this.pre, rt.bloom[0])
    for (let i = 1; i < rt.bloom.length; i++) {
      this.down.uniforms.tMap.value = rt.bloom[i - 1].texture
      this.down.uniforms.uPx.value.set(1 / rt.bloom[i - 1].width, 1 / rt.bloom[i - 1].height)
      this.draw(this.down, rt.bloom[i])
    }
    for (let i = rt.bloom.length - 1; i > 0; i--) {
      this.up.uniforms.tMap.value = rt.bloom[i].texture
      this.up.uniforms.uPx.value.set(1 / rt.bloom[i].width, 1 / rt.bloom[i].height)
      this.up.uniforms.uGain.value = .82
      this.draw(this.up, rt.bloom[i - 1])
    }
    }
    u.tMap.value = color
    u.tInfo.value = info
    u.tAO.value = rt.ao2.texture
    u.tDof.value = rt.dof.texture
    u.tBloom.value = rt.bloom[0].texture
    u.uAOOn.value = o.ao && !inked ? 1 : 0
    u.uDofOn.value = dof ? 1 : 0
    u.uExposure.value = o.exposure
    u.uDraw.value = o.draw
    u.uDpr.value = o.dpr
    u.uFade.value = o.fade
    u.uStar.value.copy(o.star)
    u.uEye.value.set(o.eye.sx, 1 - o.eye.sy)
    if (!o.still) u.uSeed.value = (u.uSeed.value + 17.31) % 997     // film grain
    this.draw(this.final, this.fxaa ? rt.flat : null)
    if (this.fxaa) {
      this.smooth.uniforms.tMap.value = rt.flat.texture
      this.smooth.uniforms.uPx.value.set(1 / this.w, 1 / this.h)
      this.draw(this.smooth, null)
    }
    renderer.autoClear = auto
  }
}
