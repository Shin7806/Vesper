// A thin sheet of still water over dark stone. Only the beam disturbs it.
import * as T from 'three'
import { NOISE, PASS, SKY, passUniforms, skyUniforms } from './sky.js'
import { EXTENT, ORIGIN } from './field.js'

export const LEVEL = .0016

export function createWater() {
  const uniforms = {
    ...skyUniforms, ...passUniforms, uVenusOn: { value: 0 }, uStars: { value: 0 },
    uMirror: { value: null }, uMirrorVP: { value: new T.Matrix4() }, uField: { value: null }, uFieldOn: { value: 0 }, uPulse: { value: new T.Vector4(0, 0, 0, 0) }, uWaves: { value: Array.from({ length: 4 }, () => new T.Vector2()) },
    uClock: { value: 0 }, uShadow: { value: new T.Vector4(.012, 0, .119, .052) }, uShadowOn: { value: 1 }, uAmber: { value: 0 }, uCam: { value: new T.Vector3() },
    uPlain: { value: new T.Color('#1b232b') }, uListener: { value: new T.Vector3() }
  }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
    fragmentShader: `layout(location = 1) out highp vec4 gInfo;
    varying vec3 vW;
    uniform sampler2D uMirror,uField;uniform mat4 uMirrorVP;uniform float uFieldOn,uClock,uShadowOn,uAmber;uniform vec4 uPulse,uShadow;uniform vec2 uWaves[4];uniform vec3 uCam,uPlain,uListener;
    ${NOISE}${PASS}${SKY}
    vec2 noiseSlope(vec2 p){float a=n2(p);return vec2(n2(p+vec2(.25,0))-a,n2(p+vec2(0,.25))-a)*4.;}
    void main(){
      float pass=passAt(gl_FragCoord.xy);
      gInfo=vec4(0.,1.,0.,.5);
      vec3 toCam=uCam-vW;float dist=length(toCam);vec3 V=toCam/dist;
      vec2 p=vW.xz;
      if(pass>.5){float g=exp(-dot(p,p)*1.6);gl_FragColor=vec4(uPlain*(.75+.6*g),1.);return;}
      // Slopes: a slow breath everywhere, then the field, then rings thrown off by the hinges
      float px=length(fwidth(p));
      // Two slow swells crossing at an angle, a finer shiver riding on them, and a long roll far out
      vec2 s=noiseSlope(p*2.6+uClock*vec2(.21,.13))*.0062+noiseSlope(p*4.7-uClock*vec2(.12,.27))*.0040;
      s+=noiseSlope(p*12.+uClock*vec2(-.34,.22))*.0024*(1.-smoothstep(.004,.03,px));
      s+=noiseSlope(p*vec2(.6,1.3)+uClock*vec2(.05,.16))*.014*smoothstep(1.2,9.,dist);
      vec2 b=abs(p-uShadow.xy)-uShadow.zw+.042;float sd=length(max(b,0.))+min(max(b.x,b.y),0.)-.042;
      float ring=0.;
      for(int i=0;i<4;i++){
        if(uWaves[i].y<.003)continue;
        float x=(sd-uWaves[i].x)/(.007+uWaves[i].x*.022),e=exp(-x*x)*uWaves[i].y;
        ring+=e;s+=normalize(p-uShadow.xy+1e-5)*x*e*.055;
      }
      float power=0.,crest=.4;
      vec2 fuv=(p-vec2(${ORIGIN.x.toFixed(3)},${ORIGIN.y.toFixed(3)}))/${EXTENT.toFixed(3)};
      if(uFieldOn>.001&&all(greaterThan(fuv,vec2(0.)))&&all(lessThan(fuv,vec2(1.)))){
        vec2 edge=smoothstep(vec2(0.),vec2(.07),fuv)*smoothstep(vec2(1.),vec2(.93),fuv);
        const float e=1./1024.;
        vec4 a=texture2D(uField,fuv),b=texture2D(uField,fuv+vec2(e,0.)),c=texture2D(uField,fuv+vec2(0.,e));
        float w=uClock*9.;vec2 cs=vec2(cos(w),sin(w));
        float h0=dot(a.xy,cs);vec2 g=vec2(dot(b.xy,cs)-h0,dot(c.xy,cs)-h0);
        float k=edge.x*edge.y*uFieldOn*(1.-smoothstep(.0016,.0062,px));
        power=a.z*edge.x*edge.y*uFieldOn;crest=(.5+.5*h0/max(sqrt(a.z),.02))*(1.-smoothstep(.0022,.0072,px));
        s+=g*.42*k*smoothstep(.0,.14,a.z);
      }
      if(uPulse.w>.001){
        for(int i=0;i<2;i++){vec2 o=vec2(i==0?-.066:.066,0.);float r=length(p-o);float x=(r-uPulse.x)*150.;
          s+=normalize(p-o+1e-5)*sin(x)*exp(-x*x*.012)*uPulse.w*.05/(1.+r*5.);}
      }
      vec3 N=normalize(vec3(-s.x,1.,-s.y));
      vec3 Rr=reflect(-V,N);Rr.y=abs(Rr.y);
      vec3 refl=sky(normalize(Rr));
      vec4 clip=uMirrorVP*vec4(vW,1.);vec2 uv=clip.xy/clip.w*.5+.5;
      uv+=s*vec2(1.6,-2.6)/(1.+dist*.9);
      vec4 m=texture2D(uMirror,uv);
      m+=texture2D(uMirror,uv+vec2(0.,.0035));m+=texture2D(uMirror,uv-vec2(0.,.0035));m/=3.;
      refl=mix(refl,m.rgb/max(m.a,.001),clamp(m.a,0.,1.));
      float F=.025+.975*pow(1.-clamp(dot(V,N),0.,1.),5.);
      F=mix(F,1.,.10);
      // Bed: wet slate, darker where the foot stands on it
      vec2 q=p*vec2(9.,9.)+s*2.;float bed=fbm(q)*.65+fbm(q*4.3)*.35;
      float crack=smoothstep(.035,.0,abs(fbm(q*.55+3.)-.5));
      vec3 up=mix(uMid,uZenith,.4);
      vec3 stone=mix(vec3(.035,.042,.05),vec3(.17,.18,.19),bed)*(up*3.4+.035)*(1.-crack*.35);
      float shade=mix(1.,smoothstep(-.012,.11,sd)*.62+.38*smoothstep(0.,.32,sd),uShadowOn);
      stone*=shade;
      vec3 col=mix(stone,refl,F);
      col*=mix(1.,.55+.45*smoothstep(-.004,.03,sd),uShadowOn);
      // Where the array adds up, the water glints amber
      float glint=pow(max(dot(N,normalize(V+vec3(0.,.55,-.8))),0.),140.);
      col+=vec3(1.,.47,.16)*((smoothstep(.04,.8,power)*(.07+.46*pow(crest,3.))+.08*smoothstep(.012,.08,power)*pow(crest,4.))+glint*power*.9);
      col+=mix(vec3(1.,.62,.34),vec3(1.,.50,.18),uAmber)*ring*.13;
      float ld=length(p-uListener.xz);
      col+=vec3(1.,.5,.2)*uFieldOn*exp(-ld*ld*1400.)*.22;
      vec3 far=sky(normalize(vec3(-V.x,.004,-V.z)));
      col=mix(col,far,smoothstep(2.5,26.,dist));
      gl_FragColor=vec4(col,1.);
    }`
  })
  const mesh = new T.Mesh(new T.CircleGeometry(60, 96).rotateX(-Math.PI / 2), material)
  mesh.position.y = LEVEL
  mesh.renderOrder = -5
  return { mesh, uniforms }
}

// Planar mirror: the instrument alone, seen from below the surface, with transparency around it.
export function createMirror(renderer) {
  const target = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 2 })
  const camera = new T.PerspectiveCamera()
  const plane = new T.Plane(), clip = new T.Vector4(), q = new T.Vector4(), look = new T.Vector3(), up = new T.Vector3()
  const flip = new T.Matrix4().makeScale(1, -1, 1)
  return {
    target, matrix: new T.Matrix4(),
    resize(w, h) { target.setSize(Math.max(2, w | 0), Math.max(2, h | 0)) },
    render(scene, main) {
      const y = LEVEL
      // Mirror position, forward and up about y = LEVEL. Right stays right-handed, so the image is flipped back in the matrix.
      camera.position.copy(main.position)
      camera.position.y = 2 * y - main.position.y
      look.set(0, 0, -1).transformDirection(main.matrixWorld)
      up.set(0, 1, 0).transformDirection(main.matrixWorld)
      look.y *= -1
      up.y *= -1
      camera.up.copy(up)
      camera.lookAt(look.add(camera.position))
      camera.updateMatrixWorld()
      camera.projectionMatrix.copy(main.projectionMatrix)
      // the mirrored view swaps left and right, so mirror the off-centre part of the projection too
      camera.projectionMatrix.elements[8] *= -1
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
      this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      // Oblique near plane so nothing under the water is reflected
      plane.setFromNormalAndCoplanarPoint(up.set(0, 1, 0), look.set(0, y, 0)).applyMatrix4(camera.matrixWorldInverse)
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
      const p = camera.projectionMatrix.elements
      q.set((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14])
      clip.multiplyScalar(2 / clip.dot(q))
      p[2] = clip.x; p[6] = clip.y; p[10] = clip.z + 1; p[14] = clip.w
      renderer.setRenderTarget(target)
      renderer.setClearColor(0, 0)
      renderer.clear()
      renderer.render(scene, camera)
    }, flip
  }
}
