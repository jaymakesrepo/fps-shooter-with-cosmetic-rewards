// HDR frame, ambient occlusion, bloom, and one final pass for tone, grade and hurt effects.
import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));

export class Post {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene(); this.mesh = new THREE.Mesh(tri); this.mesh.frustumCulled = false; this.scene.add(this.mesh);
    this.fx = { hurt: 0, low: 0, wet: 0, flash: 0, fade: 0, focus: 0, gold: 0 };
    this.ao = true; this.bloom = true; this.levels = [];
    const mk = (fs, uniforms, extra) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, ...extra });
    this.mAO = mk(/* glsl */`varying vec2 vUv; uniform sampler2D tD; uniform vec2 px,uT; uniform float nr,fr;
      float lin(float d){ float z=d*2.-1.; return 2.*nr*fr/(fr+nr-z*(fr-nr)); }
      vec3 vp(vec2 u){ float z=lin(texture2D(tD,u).r); return vec3((u*2.-1.)*uT*z,-z); }
      void main(){ vec3 p=vp(vUv); float z=-p.z; if(z>95.||z<.75){ gl_FragColor=vec4(1.,min(z,200.)/200.,0.,1.); return; }
        vec3 r=vp(vUv+vec2(px.x,0.))-p,l=p-vp(vUv-vec2(px.x,0.)),u=vp(vUv+vec2(0.,px.y))-p,d=p-vp(vUv-vec2(0.,px.y));
        vec3 dx=abs(r.z)<abs(l.z)?r:l, dy=abs(u.z)<abs(d.z)?u:d, n=normalize(cross(dx,dy));
        float a0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832, rad=mix(.75,1.9,smoothstep(4.,45.,z)), sr=min(rad/z/uT.y*.5,.16), o=0.;
        for(int i=0;i<10;i++){ float a=a0+float(i)*2.399963, q=sqrt((float(i)+.6)/10.); vec2 s=vUv+vec2(cos(a)*uT.y/uT.x,sin(a))*q*sr; vec3 v=vp(s)-p; float v2=dot(v,v); o+=max(dot(v,n)-.012*z*.5-.01,0.)/(v2+.03)*(1.-smoothstep(rad*rad*.7,rad*rad*2.,v2)); }
        float ao=clamp(1.-o*rad*.19,0.,1.); gl_FragColor=vec4(mix(ao*ao*.35+ao*.65,1.,smoothstep(55.,95.,z)),min(z,200.)/200.,0.,1.); }`,
      { tD: { value: null }, px: { value: new THREE.Vector2() }, uT: { value: new THREE.Vector2() }, nr: { value: 0.1 }, fr: { value: 1000 } });
    this.mBlur = mk(/* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 d;
      void main(){ vec4 q=texture2D(t,vUv); float a=q.r,w=1.; for(int i=-3;i<=3;i++){ if(i==0) continue; vec4 s=texture2D(t,vUv+d*float(i)); float k=max(0.,1.-abs(s.g-q.g)*200./(.10+q.g*12.)); a+=s.r*k; w+=k; } gl_FragColor=vec4(a/w,q.g,0.,1.); }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.mDown = mk(/* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 s(vec2 o){ vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(40.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.95,2.1,l)/(1.+l*.12); } return c; }
      void main(){ vec3 c=s(vec2(0.))*.25+(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.125+(s(vec2(2.,0.))+s(vec2(-2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.0625; gl_FragColor=vec4(c,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.mUp = mk(/* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float k;
      void main(){ vec3 c=texture2D(t,vUv).rgb*.25; for(int i=0;i<4;i++){ float a=float(i)*1.5708; c+=texture2D(t,vUv+vec2(cos(a),sin(a))*px).rgb*.125+texture2D(t,vUv+vec2(cos(a+.785),sin(a+.785))*px*1.4142).rgb*.0625; } gl_FragColor=vec4(c*k,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.mEnd = mk(/* glsl */`varying vec2 vUv; uniform sampler2D t,tB,tA; uniform vec2 px,apx; uniform float time,aoK,blK,exposure,hurt,low,wetK,flash,fade,sharp,gold,aspect;
      vec3 aces(vec3 v){ v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081; v=a/b; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec2 c=vUv-.5; float r2=dot(c*vec2(aspect,1.)*vec2(.82,1.),c*vec2(aspect,1.)*vec2(.82,1.)); vec2 uv=vUv;
        if(wetK>.001) uv+=wetK*vec2(sin(vUv.y*22.+time*2.6),cos(vUv.x*19.+time*2.2))*.0035;
        float ca=(.0004+hurt*.005+wetK*.0012)*r2*4.; vec3 col; col.r=texture2D(t,uv+c*ca).r; vec4 m=texture2D(t,uv); col.g=m.g; col.b=texture2D(t,uv-c*ca).b;
        if(sharp>.01){ vec3 n=texture2D(t,uv+vec2(px.x,0.)).rgb+texture2D(t,uv-vec2(px.x,0.)).rgb+texture2D(t,uv+vec2(0.,px.y)).rgb+texture2D(t,uv-vec2(0.,px.y)).rgb; vec3 lo=min(col,n*.25)*.7, hi=max(col,n*.25)*1.35; col=clamp(col+(col-n*.25)*sharp,lo,hi); }
        if(aoK>.01){ vec4 q=texture2D(tA,uv); float a=q.r,w=1.; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*apx*1.1; vec4 s=texture2D(tA,uv+o); float k=max(0.,1.-abs(s.g-q.g)*200./(.12+q.g*14.)); a+=s.r*k; w+=k; } a/=w; col*=mix(vec3(1.),mix(vec3(.10,.09,.13),vec3(1.),a),aoK); }
        col+=texture2D(tB,uv).rgb*blK; col*=exposure*(1.+flash*1.4);
        col=aces(col*1.12);
        float l=dot(col,vec3(.2126,.7152,.0722)); col=mix(vec3(l),col,1.20-low*.6); col=mix(col,col*vec3(.96,1.,1.03)+vec3(0.,.006,.012),1.-l); col+=gold*vec3(.20,.13,.02)*(1.-l);
        // Seen through a helmet: soft dark rim, pressed in further when hurt.
        float v=smoothstep(.16,.62,r2); col*=1.-v*(.46+.3*low); col=mix(col,vec3(.55,.03,.02)*(.4+l),clamp(hurt*smoothstep(.02,.42,r2)*.85+low*smoothstep(.12,.5,r2)*(.22+.10*sin(time*5.)),0.,.85));
        col=pow(max(col,0.),vec3(1./2.2)); col+=(h(gl_FragCoord.xy+fract(time)*61.)-.5)/160.; gl_FragColor=vec4(mix(col,vec3(.012,.05,.06),fade),1.); }`,
      { t: { value: null }, tB: { value: null }, tA: { value: null }, px: { value: new THREE.Vector2() }, apx: { value: new THREE.Vector2() }, time: { value: 0 }, aoK: { value: 1 }, blK: { value: 0.5 }, exposure: { value: 1 }, hurt: { value: 0 }, low: { value: 0 }, wetK: { value: 0 }, flash: { value: 0 }, fade: { value: 0 }, sharp: { value: 0.25 }, gold: { value: 0 }, aspect: { value: 1.7 } });
    this.exposure = 0.86; this.light = 1;   // light: how bright you like it
  }

  size(w, h, samples) {
    w = Math.max(2, w | 0); h = Math.max(2, h | 0);
    if (this.w === w && this.h === h && this.samples === samples) return;
    this.w = w; this.h = h;
    if (!this.main || this.samples !== samples) {
      this.main?.depthTexture?.dispose(); this.main?.dispose();
      this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
      this.samples = samples;
    } else this.main.setSize(w, h);
    const o = { type: THREE.HalfFloatType, depthBuffer: false };
    for (const k of ['half', 'half2']) this[k] ? this[k].setSize(w >> 1, h >> 1) : (this[k] = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { depthBuffer: false }));
    for (let i = 0; i < 6; i++) { const a = Math.max(2, w >> (i + 1)), b = Math.max(2, h >> (i + 1)); this.levels[i] ? this.levels[i].setSize(a, b) : (this.levels[i] = new THREE.WebGLRenderTarget(a, b, o)); }
  }

  #pass(m, target, clear = true) {
    this.mesh.material = m; this.r.setRenderTarget(target); this.r.autoClear = clear; this.r.render(this.scene, this.cam);
  }

  render(scene, camera, time) {
    const { r, main, fx } = this, auto = r.autoClear;
    r.autoClear = true; r.setRenderTarget(main); r.render(scene, camera);
    r.shadowMap.autoUpdate = false;
    if (this.ao) { const u = this.mAO.uniforms; u.tD.value = main.depthTexture; u.px.value.set(1 / this.w, 1 / this.h); const t = Math.tan((camera.fov * Math.PI) / 360); u.uT.value.set(t * camera.aspect, t); u.nr.value = camera.near; u.fr.value = camera.far; this.#pass(this.mAO, this.half); const b = this.mBlur.uniforms; b.t.value = this.half.texture; b.d.value.set(1 / this.half.width, 0); this.#pass(this.mBlur, this.half2); b.t.value = this.half2.texture; b.d.value.set(0, 1 / this.half.height); this.#pass(this.mBlur, this.half); }
    if (this.bloom) {
      const L = this.levels; let src = main;
      for (let i = 0; i < L.length; i++) { const u = this.mDown.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = i ? 0 : 1; this.#pass(this.mDown, L[i]); src = L[i]; }
      for (let i = L.length - 1; i > 0; i--) { const u = this.mUp.uniforms; u.t.value = L[i].texture; u.px.value.set(1 / L[i].width, 1 / L[i].height); u.k.value = 0.86; this.#pass(this.mUp, L[i - 1], false); }
    }
    const e = this.mEnd.uniforms; e.t.value = main.texture; e.tB.value = this.levels[0].texture; e.tA.value = this.half.texture; e.px.value.set(1 / this.w, 1 / this.h); e.apx.value.set(2 / this.w, 2 / this.h); e.time.value = time % 1000; e.aoK.value = this.ao ? 0.92 : 0; e.blK.value = this.bloom ? 0.17 : 0; e.exposure.value = this.exposure * this.light; e.aspect.value = this.w / this.h;
    e.hurt.value = fx.hurt; e.low.value = fx.low; e.wetK.value = fx.wet; e.flash.value = fx.flash; e.fade.value = fx.fade; e.gold.value = fx.gold;
    this.#pass(this.mEnd, null); r.autoClear = auto; r.shadowMap.autoUpdate = true;
  }
}
