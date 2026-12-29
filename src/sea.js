// Sky, the standing wall of sea, the ocean behind it, and what swims inside.
import * as THREE from 'three';
import { Kit, tube, xf } from './kit.js';
import { SEA_GLSL, U, wet } from './materials.js';
import { SEA } from './terrain.js';
import { lerp, rng, TAU } from './util.js';
import { LIGHT, SKY, TONE } from './weather.js';

const CLOUDS = /* glsl */`
float cloudN(vec2 p){ return texture2D(uDetA,p*.11).b*.55+texture2D(uDetA,p*.27+.3).b*.28+texture2D(uDetA,p*.71+.7).b*.17; }
vec3 clouds(vec3 rd, vec3 c){
  if(rd.y<.004) return c;
  vec2 p=rd.xz/(rd.y+.14)*.62+vec2(uTime*.0016,0.);
  float n=cloudN(p), n2=cloudN(p+uSun.xz*.09), d=smoothstep(${LIGHT.cover},n), lit=clamp((n-n2)*3.4+.72,0.,1.25), s=max(dot(rd,uSun),0.);
  vec3 cc=mix(vec3(${LIGHT.shade}), vec3(${LIGHT.cloud}), lit)+vec3(1.,.8,.55)*pow(s,10.)*(1.-d)*.8;
  return mix(c,cc,d*smoothstep(.004,.13,rd.y)*.9);
}`;

export class Sea {
  constructor(scene, renderer) {
    this.scene = scene;
    this.#sky(); this.#wall(); this.#ocean(); this.#swimmers(); this.#gulls();
    this.env = this.#environment(renderer);
    scene.environment = this.env;
  }

  #sky() {
    const m = new THREE.ShaderMaterial({
      uniforms: { ...U }, side: THREE.BackSide, depthWrite: false, depthTest: false,
      vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 vD; ${SEA_GLSL} ${CLOUDS}
        void main(){ vec3 rd=normalize(vD), c=skyCol(rd); ${SKY.behind} c=clouds(rd,c); ${SKY.inside} c+=vec3(${LIGHT.disc})*smoothstep(.99955,.99985,dot(rd,uSun));
          float w=waterPath(cameraPosition,rd,1500.);
          if(w>0.){ vec3 en=cameraPosition+rd*ringExit(cameraPosition,rd); c=c*exp(-w*vec3(.20,.050,.045)); c=mix(c,seaCol(rd,clamp(en.y,0.,uSea))*(.55+.75*shafts(en)),1.-exp(-w*.085)); }
          gl_FragColor=vec4(c,1.); }`,
    });
    const s = new THREE.Mesh(new THREE.SphereGeometry(100, 40, 24), m);
    s.frustumCulled = false; s.renderOrder = -10;
    this.scene.add(s);
  }

  // Soft reflections come from the same sky, with sunlit sand below.
  #environment(renderer) {
    const sc = new THREE.Scene();
    const m = new THREE.ShaderMaterial({
      uniforms: { ...U }, side: THREE.BackSide,
      vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vD; ${SEA_GLSL} ${CLOUDS} void main(){ vec3 rd=normalize(vD); vec3 c=clouds(rd,skyCol(rd)); vec3 g=vec3(${LIGHT.ground}); c=mix(g,c,smoothstep(-.06,.05,rd.y)); gl_FragColor=vec4(c,1.); }`,
    });
    sc.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), m));
    const g = new THREE.PMREMGenerator(renderer), rt = g.fromScene(sc, 0.03, 0.1, 50);
    g.dispose();
    return rt.texture;
  }

  #wall() {
    const NA = 224, NV = 30, p = [], ix = [];
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NA; i++) p.push(i / NA, Math.pow(j / NV, 0.85), 0);
    for (let j = 0; j < NV; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    const m = new THREE.ShaderMaterial({
      uniforms: { ...U }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */`
        uniform vec3 uTide; uniform float uSea,uTime; varying vec3 vW; varying float vU; varying float vV; varying vec2 vIn;
        void main(){ float a=position.x*6.2831853; vec2 d=vec2(cos(a),sin(a)); float v=position.y, y=mix(-9.,uSea,v);
          vec3 p=vec3(uTide.x+d.x*uTide.z,y,uTide.y+d.y*uTide.z);
          float w=sin(p.x*.16+uTime*.55)*cos(p.z*.14-uTime*.43)*.6+sin(p.x*.41-y*.22+uTime*1.1)*.24+sin(p.z*.37+y*.27-uTime*.9)*.24;
          float r=uTide.z-w*(.3+.7*v)-pow(v,10.)*(2.5+sin(p.x*.31+p.z*.23+uTime*.8)*.9);
          p.xz=uTide.xy+d*max(r,.02); p.y+=pow(v,12.)*(sin(p.x*.33+uTime*1.3)*.45+sin(p.z*.47-uTime*1.1)*.4+sin((p.x-p.z)*.93+uTime*2.1)*.16);
          vW=p; vU=position.x; vV=v; vIn=-d; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: /* glsl */`
        varying vec3 vW; varying float vU; varying float vV; varying vec2 vIn; uniform sampler2D uHgt; ${SEA_GLSL}
        void main(){
          vec3 toC=cameraPosition-vW; float D=length(toC); vec3 V=toC/D; bool dry=gl_FrontFacing;
          float l=log2(max(uTide.z,2.)), f=fract(l), n0=exp2(floor(l))*.5, n1=n0*2., t=uTime;
          float s0=texture2D(uDetB,vec2(vU*n0,vW.y*.026+t*.21)).a*texture2D(uDetB,vec2(vU*n0*.5+.31,vW.y*.017+t*.13)).a;
          float s1=texture2D(uDetB,vec2(vU*n1,vW.y*.026+t*.21)).a*texture2D(uDetB,vec2(vU*n1*.5+.31,vW.y*.017+t*.13)).a;
          float st=mix(s0,s1,f);
          vec2 wt=vIn*vIn; wt/=wt.x+wt.y; vec2 A=vec2(vW.z,vW.y), B=vec2(vW.x,vW.y);
          vec4 k0=texture2D(uDetA,A*.031+vec2(0.,t*.035))*wt.x+texture2D(uDetA,B*.031+vec2(0.,t*.035))*wt.y;
          vec4 k1=texture2D(uDetA,A*.10+vec2(.4,t*.10))*wt.x+texture2D(uDetA,B*.10+vec2(.4,t*.10))*wt.y;
          vec4 k2=texture2D(uDetA,A*.31+vec2(.1,t*.26))*wt.x+texture2D(uDetA,B*.31+vec2(.1,t*.26))*wt.y;
          vec2 nr=(k0.rg+k1.rg*.9+k2.rg*.5-1.2)*1.15;
          vec3 Ni=normalize(vec3(vIn.x,.10,vIn.y)+vec3(-vIn.y*nr.x,nr.y,vIn.x*nr.x)*.9);
          vec3 N=dry?Ni:-Ni;
          float fr=.02+.98*pow(1.-max(dot(N,V),0.),5.);
          vec3 R=reflect(-V,N); vec3 refl=skyCol(vec3(R.x,abs(R.y),R.z))*(.30+.70*smoothstep(-.2,.5,R.y));
          float hg=vW.y-texture2D(uHgt,vW.xz/400.+.5).r;
          // Water spills off the lip in broken falls, longer where the lip is low.
          float col0=texture2D(uDetA,vec2(vU*n0*.5,t*.0035)).b, col1=texture2D(uDetA,vec2(vU*n1*.5,t*.0035)).b, fall=smoothstep(.40,.72,mix(col0,col1,f));
          float reach=mix(.92,.30,fall), top=smoothstep(reach,1.02,vV), foot=smoothstep(4.6,.0,hg+(k1.b-.5)*5.);
          float foam=smoothstep(.36,.66,st*.95+top*.40+foot*.36)*mix(.22,.92,max(top,foot))*(.78+.32*k2.a);
          float lip=smoothstep(.90,.985,vV+(k1.b-.5)*.10+(k2.b-.5)*.05); foam=clamp(max(foam,lip*(.75+.35*k2.a)),0.,1.);
          float lit=max(dot(Ni,uSun),0.), thru=pow(max(dot(-V,uSun),0.),3.);
          const vec3 tone=${TONE}; vec3 fcol=mix(vec3(.50,.68,.70),vec3(${LIGHT.haze}),.5)*${LIGHT.foam.toFixed(2)}*(.55+1.7*lit)+vec3(.45,.95,.70)*thru;
          vec3 body=seaCol(-V,vW.y)*(.9+1.1*k0.b)+vec3(.0,.05,.045)*tone*k1.b; float ab=clamp(.10+.42*k0.b*k1.b,0.,.5);
          vec3 c=body*ab; float a=ab;
          fr*=.42; c=c*(1.-fr)+refl*fr*(.75+.55*lit); a=1.-(1.-a)*(1.-fr);
          c+=vec3(.10,.36,.30)*tone*lit*smoothstep(.50,.78,k1.b)*.32;
          if(dry) c+=vec3(.02,.21,.18)*tone*pow(clamp(vV,0.,1.),1.7)*(.45+.9*k0.b);   // daylight coming down through the top of it
          c=c*(1.-foam)+fcol*foam; a=1.-(1.-a)*(1.-foam);
          float hz=1.-exp(-(dry?D:0.)*uHaze); c=mix(c,hazeCol(-V)*a,hz);
          if(!dry){ // from inside: a clear doorway straight ahead, a mirror of the deep at a slant
            float win=smoothstep(.34,.80,max(dot(normalize(vec3(-vIn.x,0.,-vIn.y)-vec3(-vIn.y*nr.x,nr.y,vIn.x*nr.x)*.42),V),0.)), fl=clamp(st*1.5+lip*.8,0.,1.);
            c=mix(seaCol(reflect(-V,-Ni),vW.y)*1.5+vec3(.03,.13,.12)*tone*k0.b, vec3(.16,.46,.42)*tone*(.30+.5*k1.b), win); a=mix(.88,.26,win);
            c+=vec3(.42,.86,.74)*tone*fl*(.22+.30*win); a=clamp(a+fl*.22,0.,1.); c*=exp(-D*vec3(.05,.016,.016)); a*=exp(-D*.018); }
          gl_FragColor=vec4(c,a);
        }`,
    });
    this.wall = new THREE.Mesh(g, m); this.wall.frustumCulled = false; this.wall.renderOrder = 5;
    this.scene.add(this.wall);
  }

  #ocean() {
    const NA = 160, NR = 26, p = [], ix = [];
    for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) p.push(i / NA, Math.pow(j / NR, 3), 0);
    for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    const m = new THREE.ShaderMaterial({
      uniforms: { ...U }, side: THREE.DoubleSide,
      vertexShader: /* glsl */`uniform vec3 uTide; uniform float uSea,uTime; varying vec3 vW; varying float vE;
        void main(){ float a=position.x*6.2831853; vec2 d=vec2(cos(a),sin(a)); float e=position.y*1500.; vec2 xz=uTide.xy+d*(max(uTide.z-2.6,0.)+e);
          float k=smoothstep(0.,14.,e); float y=uSea+(sin(xz.x*.07+uTime*.8)*cos(xz.y*.06-uTime*.6)*1.1+sin(xz.x*.19-uTime*1.3+xz.y*.13)*.35)*k-(1.-smoothstep(0.,7.,e))*.8;
          vW=vec3(xz.x,y,xz.y); vE=e; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      fragmentShader: /* glsl */`varying vec3 vW; varying float vE; ${SEA_GLSL}
        void main(){ vec3 toC=cameraPosition-vW; float D=length(toC); vec3 V=toC/D; vec2 p=vW.xz; float t=uTime;
          vec2 nr=(texture2D(uDetA,p*.017+t*.006).rg+texture2D(uDetA,p*.043-t*.011).rg-1.)*.8+(texture2D(uDetA,p*.19+t*.03).rg-.5)*.5; vec3 N=normalize(vec3(nr.x,1.,nr.y));
          if(cameraPosition.y<uSea){ // seen from under water: a bright shaking ceiling
            vec3 c=${TONE}*mix(vec3(.05,.34,.36),vec3(.55,.95,.85),smoothstep(.25,.95,V.y*-1.+nr.x*.5)); c=mix(c,seaCol(-V,uSea),1.-exp(-D*.05)); gl_FragColor=vec4(c,1.); return; }
          float fr=.02+.98*pow(1.-max(dot(N,V),0.),5.); vec3 R=reflect(-V,N); R.y=abs(R.y);
          vec3 c=${TONE}*mix(vec3(.010,.120,.140),vec3(.03,.27,.27),texture2D(uDetA,p*.006).b); c=mix(c,skyCol(R),fr); c+=vec3(9.,7.,4.8)*pow(max(dot(R,uSun),0.),240.);
          float n=texture2D(uDetA,p*.05+t*.01).a, fo=smoothstep(26.,0.,vE)*smoothstep(.5,.15,n)*.9+smoothstep(5.,0.,vE)*.8+smoothstep(.72,.86,texture2D(uDetA,p*.012-t*.004).b)*smoothstep(.45,.1,n)*.5;
          c=mix(c,vec3(.80,.88,.87),clamp(fo,0.,.95)); c=mix(c,hazeCol(-V),1.-exp(-D*uHaze*1.1)); gl_FragColor=vec4(c,1.); }`,
    });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; this.scene.add(o); this.ocean = o;
  }

  // Big slow shapes behind the glass.
  #swimmers() {
    const swim = (axis, amp, k, sp) => `{ float q=position.x; transformed.${axis}+=sin(q*${k}+uTime*${sp}+instanceMatrix[3].x*.1)*${amp}*smoothstep(2.,-6.,q); }`;
    const make = (build, begin, key) => {
      const K = new Kit(); build(K);
      const m = wet(new THREE.MeshStandardMaterial({ color: 0x0b3a44, roughness: 0.8 }), { begin, key });
      return [K.geometry(), m];
    };
    const o = {};
    const whale = make((K) => {
      K.add(tube([[7, 0.2, 0], [4, 0.1, 0], [0, 0, 0], [-4, 0.1, 0], [-8, 0.3, 0]], (t) => 0.15 + 1.9 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.09 + t * 0.9)), 0.72) * (1 - t * 0.62), 20, 12), null, o);
      for (const s of [1, -1]) { K.add(tube([[2.6, -0.8, s * 1.1], [1.4, -1.5, s * 3], [-0.2, -1.8, s * 4.6]], (t) => 0.55 * (1 - t * 0.85), 8, 6), null, o); K.add(tube([[-7.4, 0.3, 0], [-8.8, 0.35, s * 1.5], [-9.9, 0.4, s * 2.9]], (t) => 0.42 * (1 - t * 0.85), 7, 6), null, o); }
    }, swim('y', '.75', '.38', '1.1'), 'whale');
    const shark = make((K) => {
      K.add(tube([[2.6, 0, 0], [1, 0.05, 0], [-1, 0, 0], [-3.2, 0.1, 0]], (t) => 0.06 + 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.07 + t * 0.92)), 0.8) * (1 - t * 0.5), 14, 9), null, o);
      K.add(tube([[0.7, 0.3, 0], [0.2, 0.9, 0], [-0.2, 1.3, 0]], (t) => 0.28 * (1 - t * 0.9), 5, 5), null, o); for (const s of [1, -1]) { K.add(tube([[0.9, -0.1, s * 0.3], [0.2, -0.3, s * 1.1], [-0.4, -0.4, s * 1.6]], (t) => 0.22 * (1 - t * 0.85), 5, 5), null, o); K.add(tube([[-3, 0.1, 0], [-3.6, 0.1 + s * 0.6, 0], [-4, 0.1 + s * 1.1, 0]], (t) => 0.17 * (1 - t * 0.85), 5, 5), null, o); }
    }, swim('z', '.42', '1.1', '4.'), 'shark');
    const ray = make((K) => {
      const g = new THREE.SphereGeometry(1, 20, 10); K.add(g, xf(0, 0, 0, 0, 0, 0, 1.6, 0.26, 2.9), o); K.add(tube([[-1.2, 0, 0], [-3, 0.05, 0], [-5.2, 0, 0]], (t) => 0.1 * (1 - t * 0.8), 8, 5), null, o);
    }, '{ transformed.y+=sin(uTime*1.7+abs(position.z)*.7+instanceMatrix[3].x*.2)*position.z*position.z*.085; }', 'ray');
    const fish = make((K) => { K.add(new THREE.SphereGeometry(1, 8, 6), xf(0, 0, 0, 0, 0, 0, 0.42, 0.17, 0.08), o); K.add(new THREE.SphereGeometry(1, 5, 4), xf(-0.45, 0, 0, 0, 0, 0, 0.14, 0.15, 0.03), o); }, '{ transformed.z+=sin(position.x*4.+uTime*11.+instanceMatrix[3].x)*.07; }', 'fish');
    const r = rng(5), list = [];
    const add = (kind, n, f) => { const im = new THREE.InstancedMesh(kind[0], kind[1], n); im.frustumCulled = false; this.scene.add(im); const items = []; for (let i = 0; i < n; i++) items.push(f(i)); list.push({ im, items }); };
    add(whale, 2, (i) => ({ a: i * 3 + 0.8, d: 13 + i * 4, y: 17 + i * 5, sp: 2.4, s: i ? 0.8 : 1.15, bob: 2 }));
    add(shark, 7, (i) => ({ a: r() * TAU, d: r.range(4, 11), y: r.range(3, 20), sp: r.range(3, 4.8) * (i % 2 ? 1 : -1), s: r.range(0.8, 1.3), bob: 1.4 }));
    add(ray, 5, (i) => ({ a: r() * TAU, d: r.range(4, 9), y: r.range(7, 26), sp: r.range(1.8, 2.6) * (i % 2 ? 1 : -1), s: r.range(0.9, 1.7), bob: 2.4 }));
    const sh = []; for (let i = 0; i < 7; i++) sh.push({ a: r() * TAU, y: r.range(5, 25), sp: r.range(2, 3.2) * (i % 2 ? 1 : -1) });
    add(fish, 210, (i) => { const c = sh[i % 7]; return { a: c.a, da: r.range(-3.4, 3.4), d: r.range(1.6, 6), y: c.y + r.range(-1.7, 1.7), sp: c.sp, s: r.range(0.8, 1.7), bob: 0.5, ph: r() * TAU }; });
    this.swim = list;
  }

  #gulls() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0.3, 0, 0, -0.35, 0, 0, 0, 0.02, 0.62, -0.12, 0, 1.35, 0.3, 0, 0, 0, 0.02, -0.62, -0.35, 0, 0, -0.12, 0, -1.35, -0.3, 0.02, 0.62, -0.3, 0.02, -0.62], 3));
    g.setIndex([0, 1, 2, 1, 8, 2, 2, 8, 3, 4, 5, 6, 6, 5, 9, 5, 7, 9]); g.computeVertexNormals();
    const m = wet(new THREE.MeshStandardMaterial({ color: 0xf4f1ea, side: THREE.DoubleSide, roughness: 0.9 }), { key: 'gull', begin: '{ float f=sin(uTime*6.5+instanceMatrix[3].y*3.)*(.4+.6*sin(uTime*.5+instanceMatrix[3].y)); transformed.y+=abs(position.z)*f*.55-pow(abs(position.z),2.)*f*.12; }' });
    this.gulls = new THREE.InstancedMesh(g, m, 18); this.gulls.frustumCulled = false; this.scene.add(this.gulls);
    const r = rng(9); this.birds = Array.from({ length: 18 }, () => ({ a: r() * TAU, R: r.range(12, 60), y: r.range(26, 46), sp: r.range(5, 8), cx: r.range(-30, 40), cz: r.range(-40, 40) }));
  }

  // The lamp in The Lantern sweeps two pale beams round the ring.
  lamp(p) {
    const g = new THREE.CylinderGeometry(4.6, 0.5, 74, 18, 1, true); g.translate(0, 37, 0); g.rotateZ(-Math.PI / 2);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float vT; varying vec3 vN2; varying vec3 vV2; void main(){ vT=position.x/74.; vec4 mv=modelViewMatrix*vec4(position,1.); vN2=normalMatrix*normal; vV2=-mv.xyz; gl_Position=projectionMatrix*mv; }', fragmentShader: 'varying float vT; varying vec3 vN2; varying vec3 vV2; void main(){ float e=pow(abs(dot(normalize(vN2),normalize(vV2))),1.6); gl_FragColor=vec4(vec3(1.,.93,.72)*.20*(1.-vT)*(1.-vT)*e,1.); }' });
    this.beam = new THREE.Group(); this.beam.position.set(p.x, p.y, p.z);
    const a = new THREE.Mesh(g, m), b = new THREE.Mesh(g, m); b.rotation.y = Math.PI; this.beam.add(a, b); a.renderOrder = b.renderOrder = 6;
    this.scene.add(this.beam);
  }

  update(t, dt, tide, cam) {
    // From dry ground the far surface is hidden behind the wall, so skip it.
    if (cam) this.ocean.visible = cam.y > SEA - 1 || Math.hypot(cam.x - tide.x, cam.z - tide.z) > tide.r - 1;
    U.uTime.value = t; U.uTide.value.set(tide.x, tide.z, Math.max(tide.r, 0.05));
    // Less open sky as the ring tightens: cooler, dimmer fill light.
    const k = Math.min(1, Math.max(0, (tide.r - 8) / 95)); U.uAmb.value.set(lerp(0.34, 1, k), lerp(0.66, 1, k), lerp(0.68, 1, k)).multiplyScalar(LIGHT.amb);
    if (this.beam) this.beam.rotation.y = t * 0.42;
    const M = this.M || (this.M = new THREE.Matrix4()), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
    for (const { im, items } of this.swim) {
      items.forEach((s, i) => {
        const R = tide.r + s.d; s.a += (s.sp * dt) / Math.max(R, 12);
        const a = s.a + (s.da || 0) / R, y = s.y + Math.sin(t * 0.4 + (s.ph || s.d)) * s.bob;
        E.set(0, -a - (s.sp > 0 ? Math.PI / 2 : -Math.PI / 2), Math.cos(t * 0.4 + (s.ph || s.d)) * 0.12, 'YXZ');
        M.compose(P.set(tide.x + Math.cos(a) * R, Math.min(y, SEA - 4), tide.z + Math.sin(a) * R), Q.setFromEuler(E), S.setScalar(s.s)); im.setMatrixAt(i, M);
      });
      im.instanceMatrix.needsUpdate = true;
    }
    this.birds.forEach((b, i) => { b.a += (b.sp * dt) / b.R; E.set(0.35, -b.a - Math.PI / 2, 0, 'YXZ'); M.compose(P.set(b.cx + Math.cos(b.a) * b.R, b.y + Math.sin(t * 0.3 + i) * 2, b.cz + Math.sin(b.a) * b.R), Q.setFromEuler(E), S.setScalar(1)); this.gulls.setMatrixAt(i, M); });
    this.gulls.instanceMatrix.needsUpdate = true;
  }
}
