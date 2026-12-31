// Everything brief: sparks, bubbles, tracers, bullet marks, spray, confetti, spent cases.
import * as THREE from 'three';
import { flagMaterial } from './growth.js';
import { cyl, Kit } from './kit.js';
import { material, SEA_GLSL, U } from './materials.js';
import { sat, TAU } from './util.js';

const CAP = 1100, TR = 56, DC = 180, CS = 40;
const P = { puff: 0, spark: 1, drop: 2, bubble: 3, flag: 4, glow: 5, chip: 6, star: 7, jet: 8, petal: 9, flake: 10, sprinkle: 11, gold: 12 };
const rnd = (a = 1, b) => (b === undefined ? (Math.random() * 2 - 1) * a : a + Math.random() * (b - a));
// What streams out behind a bell: which particle, how many a second, how big, how much of the bell's speed it keeps, and its colours.
export const WAKE = { frost: ['flake', 130, 0.1, 0.27, 0.62, [[1.7, 1.8, 1.9], [0.5, 1.05, 1.75], [1.2, 1.55, 1.8]]], bloom: ['petal', 130, 0.1, 0.22, 0.62, [[1.3, 0.22, 0.36], [1.45, 0.5, 0.3], [1.5, 0.95, 0.95]]], lagoon: ['bubble', 130, 0.06, 0.2, 0.66, [[0.25, 1.1, 1.05], [0.9, 1.4, 1.3], [1.5, 1.05, 0.4]]], lantern: ['glow', 110, 0.09, 0.26, 0.62, [[0.08, 0.7, 1], [0.55, 0.16, 1], [0.15, 1, 0.75]]],
  taffy: ['sprinkle', 140, 0.09, 0.17, 0.62, [[1.45, 0.24, 0.55], [0.25, 1.25, 0.9], [1.6, 1.35, 0.7]]], thunder: ['spark', 120, 0.10, 0.26, 0.40, [[1, 0.72, 0.2], [1, 0.95, 0.75], [0.5, 0.75, 1]]], starfall: ['gold', 120, 0.1, 0.24, 0.62, [[1.7, 1.05, 0.28], [1.7, 1.5, 1.05], [0.55, 0.8, 1.7]]],
  bunting: ['flag', 90, 0.13, 0.26, 0.62, [[1.1, 1.1, 1.1], [1.1, 1.1, 1.1], [1.1, 1.1, 1.1]]], ink: ['puff', 110, 0.2, 0.46, 0.6, [[0.010, 0.010, 0.050], [0.035, 0.016, 0.105], [0.008, 0.030, 0.060]]], popcorn: ['puff', 150, 0.07, 0.13, 0.62, [[1.5, 1.36, 1.0], [1.5, 1.2, 0.62], [1.55, 1.42, 1.15]]], ember: ['glow', 170, 0.05, 0.17, 0.66, [[1, 0.28, 0.03], [1, 0.55, 0.1], [0.9, 0.1, 0.02]]] };
// Dust and chip colours by surface: sand, rock, metal, wood, bone, coral, water, wall.
const DUST = [[0.62, 0.46, 0.33], [0.42, 0.40, 0.42], [0.30, 0.32, 0.33], [0.42, 0.27, 0.15], [0.72, 0.64, 0.5], [0.85, 0.4, 0.35], [0.55, 0.72, 0.74], [0.5, 0.3, 0.16]];

export class FX {
  constructor(scene) {
    this.scene = scene; this.hard = true; this.n = 0; this.p = Array.from({ length: CAP }, () => ({ on: false })); this.free = 0;
    const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); return g; };
    const attr = (g, name, n, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    // Particles.
    let g = quad(); this.aPos = attr(g, 'iPos', CAP, 4); this.aVel = attr(g, 'iVel', CAP, 4); this.aCol = attr(g, 'iCol', CAP, 4); g.instanceCount = 0;
    this.pm = new THREE.ShaderMaterial({ uniforms: { ...U, flags: { value: flagMaterial().map } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */`attribute vec4 iPos,iVel,iCol; varying vec2 u; varying vec4 vC; varying float vK; varying vec3 vW; varying float vR;
        void main(){ u=position.xy; vC=iCol; vK=floor(iVel.w); vR=fract(iVel.w)*8.; vec3 p=iPos.xyz; float s=iPos.w; vec4 v=viewMatrix*vec4(p,1.);
          if(vK<.5||vK>1.5&&vK<3.5||vK>4.5&&vK<7.5){  float a=vR*.7854; if(vK>1.5&&vK<3.5) a=0.; v.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*s; }
          else if(vK<1.5||vK>7.5&&vK<8.5){ float j=step(7.5,vK); vec3 d=(viewMatrix*vec4(iVel.xyz,0.)).xyz; float l=length(d); d/=max(l,1e-4); vec3 r=normalize(cross(d,normalize(v.xyz))); v.xyz+=d*position.y*(s+l*mix(.022,.05,j))+r*position.x*s*mix(.35,.6,j); }
          else { float a=uTimeV(iVel.y+iPos.x), b=vR*3.+iPos.y*2.4; vec3 r=vec3(cos(b),sin(a)*.6,sin(b)), q=normalize(cross(r,vec3(sin(a),cos(a),.4))); v.xyz+=(viewMatrix*vec4(normalize(r)*position.x*s+q*position.y*s,0.)).xyz; }
          vC.a*=smoothstep(.12,.12+s*5.+.25,-v.z); vW=p; gl_Position=projectionMatrix*v; }`.replace('void main(){ u=', 'uniform float uTime; float uTimeV(float o){ return uTime*5.+o*3.; }\n void main(){ u='),
      fragmentShader: /* glsl */`varying vec2 u; varying vec4 vC; varying float vK; varying vec3 vW; varying float vR; uniform sampler2D flags; ${SEA_GLSL}
        void main(){ float r=length(u), a=0., add=0.; vec3 c=vC.rgb; if(r>1.&&vK!=4.&&vK!=6.&&vK<8.5) discard;
          if(vK<.5){ float n=texture2D(uDetA,u*.16+vR*.37).b; a=smoothstep(1.,.15,r+(n-.5)*.9)*vC.a; c*=.55+.75*n+u.y*.18; }
          else if(vK<1.5){ a=smoothstep(1.,0.,abs(u.x))*smoothstep(1.,.2,abs(u.y))*vC.a; c*=6.; add=1.; }
          else if(vK<2.5){ float h=smoothstep(.5,.0,length(u-vec2(-.3,.4))); a=smoothstep(1.,.7,r)*vC.a; c=c*(.55+.45*u.y)+vec3(1.6)*h; }
          else if(vK<3.5){ float ri=smoothstep(.62,.95,r)*smoothstep(1.,.93,r), h=smoothstep(.22,.0,length(u-vec2(-.38,.42))); a=(ri*.75+h*.9+.05)*vC.a; c=mix(c,vec3(1.3),h)*1.25; }
          else if(vK<4.5){ float id=floor(vR*3.2); vec2 q=(vec2(mod(id,8.),3.-floor(id/8.))+(u*.47+.5))*vec2(.125,.25); c=texture2D(flags,q).rgb*vC.rgb*(gl_FrontFacing?1.15:.75); a=vC.a; }
          else if(vK<5.5){ a=pow(max(1.-r,0.),2.2)*vC.a; c*=3.2; add=1.; }
          else if(vK<6.5){ a=step(max(abs(u.x),abs(u.y)),.8)*vC.a; c*=.7+.5*u.y; }
          else if(vK>11.5){ float q=abs(mod(atan(u.x,u.y)+.6283,1.2566)-.6283); a=step(r*(cos(q)+2.3*sin(q)),1.)*vC.a; c*=(gl_FrontFacing?1.15:.75)*(1.25-.4*r); }
          else if(vK>10.5){ float d=length(vec2(u.x,max(abs(u.y)-.62,0.))); a=step(d,.34)*vC.a; c*=.62+.55*smoothstep(.34,.0,length(vec2(u.x+.10,max(abs(u.y)-.62,0.)))); }
          else if(vK>9.5){ float t=atan(u.y,u.x), m=abs(cos(t*3.)), k=abs(sin(t*3.)); a=max(step(abs(k)*r,.21)*step(r,.98),step(m*r,.62)*step(.44,m*r)*step(.5,m))*vC.a; c*=.85+.4*step(r,.4); }
          else if(vK>8.5){ float w=.62*sqrt(max(1.-u.y*u.y,0.))*(1.-.35*u.y); a=step(abs(u.x),w)*vC.a; c*=(.55+.45*smoothstep(-1.,.6,u.y))*(gl_FrontFacing?1.1:.8)*(1.-.25*smoothstep(.07,.0,abs(u.x))); }
          else if(vK>7.5){ float n=texture2D(uDetA,u*vec2(.21,.13)+vR*.37).b; a=smoothstep(1.,.35,abs(u.x)+(n-.5)*.9)*smoothstep(1.,.4,abs(u.y)+(n-.5)*.7)*vC.a; c*=.7+.6*n-u.x*.15; }
          else { float t=atan(u.y,u.x), st=pow(abs(sin(t*2.+vR)),10.); a=exp(-r*(8.-6.*st))*smoothstep(1.,.5,r)*vC.a; c*=7.; add=1.; }
          if(a<.004) discard; if(add<.5) c=applySea(c,vW); else { vec3 d=vW-cameraPosition; float D=length(d); a*=exp(-waterPath(cameraPosition,d/max(D,1e-3),D)*.12); } gl_FragColor=vec4(c*a,a*(1.-add)); }` });
    this.pMesh = new THREE.Mesh(g, this.pm); this.pMesh.frustumCulled = false; this.pMesh.renderOrder = 7; scene.add(this.pMesh);
    // Tracers.
    g = quad(); this.tA = attr(g, 'iA', TR, 4); this.tB = attr(g, 'iB', TR, 4); this.tC = attr(g, 'iC', TR, 4); g.instanceCount = 0; this.tr = [];
    this.tMesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'attribute vec4 iA,iB,iC; varying vec2 u; varying vec4 c; varying float L; void main(){ u=vec2(position.x,position.y*.5+.5); c=iC; vec3 a=(viewMatrix*vec4(iA.xyz,1.)).xyz,b=(viewMatrix*vec4(iB.xyz,1.)).xyz; if(a.z>-.05){ a=mix(a,b,clamp((-.05-a.z)/(b.z-a.z),0.,1.)); } if(b.z>-.05){ b=mix(b,a,clamp((-.05-b.z)/(a.z-b.z),0.,1.)); } vec3 p=mix(a,b,u.y), d=b-a, r=normalize(cross(normalize(d+vec3(1e-5)),normalize(p))); L=iB.w; float w=iA.w*(.6+.006*-p.z*60./60.)+.0011*-p.z; p+=r*position.x*w; gl_Position=projectionMatrix*vec4(p,1.); }',
      fragmentShader: 'varying vec2 u; varying vec4 c; varying float L; void main(){ float x=1.-u.x*u.x; gl_FragColor=vec4(c.rgb*c.a*x*x*mix(pow(u.y,2.2),1.,L),1.); }' })); this.tMesh.frustumCulled = false; this.tMesh.renderOrder = 7; scene.add(this.tMesh);
    // Bullet marks.
    g = quad(); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); this.dA = attr(g, 'iA', DC, 4); this.dN = attr(g, 'iN', DC, 4); g.instanceCount = 0; this.dn = 0;
    this.dMesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 iA,iN; varying vec2 u; varying float k; varying vec3 vW; void main(){ u=position.xy; k=iN.w; vec3 n=iN.xyz, t=normalize(abs(n.y)<.9?cross(n,vec3(0.,1.,0.)):cross(n,vec3(1.,0.,0.))), b=cross(n,t); vW=iA.xyz+n*.012+(t*position.x+b*position.y)*iA.w; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
      fragmentShader: `varying vec2 u; varying float k; varying vec3 vW; ${SEA_GLSL} void main(){ float n=texture2D(uDetA,u*.23+vW.xz*.7).b, r=length(u)+(n-.5)*.55; if(r>1.) discard; vec3 c; float a; if(k<.5){ a=smoothstep(1.,.35,r)*.6; c=mix(vec3(.10,.07,.05),vec3(.42,.32,.24),smoothstep(.25,.8,r)); } else if(k<1.5||k>3.5){ a=smoothstep(.95,.55,r)*.85; c=mix(vec3(.03),vec3(.45,.42,.40),smoothstep(.2,.6,r)); } else if(k<2.5){ a=smoothstep(.62,.5,r); c=mix(vec3(.01),vec3(.55,.56,.56),smoothstep(.22,.42,r)*smoothstep(.62,.5,r)); } else { a=smoothstep(.7,.5,r); c=mix(vec3(.01),vec3(.55,.36,.2),smoothstep(.25,.6,r)); } gl_FragColor=vec4(applySea(c,vW)*a,a); }` })); this.dMesh.frustumCulled = false; this.dMesh.renderOrder = 2; scene.add(this.dMesh);
    // Spent cases.
    const K = new Kit(); K.add(cyl(0.011, 0.011, 0.045, 8), null, { color: 0xffb84a, metal: 1, rough: 0.24 }); this.cases = new THREE.InstancedMesh(K.geometry(), material('prop'), CS); this.cases.frustumCulled = false; this.cases.count = 0; this.cs = []; scene.add(this.cases);
    this.light = new THREE.PointLight(0xffa850, 0, 16, 1.8); scene.add(this.light); this.lt = 0; this.lp = 0; this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(); this.S = new THREE.Vector3(1, 1, 1); this.V = new THREE.Vector3(); this.sprays = [];
  }
  clear() { for (const p of this.p) p.on = false; this.tr.length = this.cs.length = this.sprays.length = 0; this.dn = 0; this.dMesh.geometry.instanceCount = 0; }

  // o: size, grow, life, color [r,g,b], a, g (gravity), drag, rot, y0 (bounce floor), fadeIn
  add(kind, x, y, z, vx, vy, vz, o) { let k = this.free; for (let i = 0; i < 12 && this.p[k].on; i++) k = (k + 1) % CAP; this.free = (k + 1) % CAP; const p = this.p[k]; p.on = true; p.k = kind; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.t = 0; p.life = o.life; p.s = o.size; p.gr = o.grow || 0; p.g = o.g || 0; p.dr = o.drag || 0; p.c = o.color; p.a = o.a ?? 1; p.r = o.rot ?? Math.random(); p.fl = o.floor; p.fi = o.fadeIn || 0; p.wob = o.wob || 0; return p; }
  flash(x, y, z, power, life = 0.07, color = 0xffa850) { this.light.color.set(color); this.light.position.set(x, y, z); this.lp = power; this.lt = this.ll = life; }

  tracer(ax, ay, az, bx, by, bz, own, relic) { const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d < 1.2) return; if (this.tr.length >= TR / 2) this.tr.shift(); this.tr.push({ ax, ay, az, dx: dx / d, dy: dy / d, dz: dz / d, d, t: 0, own, relic }); }
  mark(x, y, z, nx, ny, nz, surf, size = 0.07) { if (surf === 6) return; const i = this.dn++ % DC; this.dA.setXYZW(i, x, y, z, size * rnd(0.8, 1.25)); this.dN.setXYZW(i, nx, ny, nz, surf === 0 ? 0 : surf === 1 ? 1 : surf === 2 || surf === 7 ? 2 : surf === 3 ? 3 : 4); this.dA.needsUpdate = this.dN.needsUpdate = true; this.dMesh.geometry.instanceCount = Math.min(DC, this.dn); }
  // A bullet meets something.
  impact(x, y, z, nx, ny, nz, surf, big = 1) {
    const c = DUST[surf] || DUST[0]; this.mark(x, y, z, nx, ny, nz, surf, surf === 0 ? 0.13 * big : 0.075 * big);
    if (surf === 6) { for (let i = 0; i < 7; i++) this.add(P.drop, x, y, z, rnd(1.1), rnd(2, 5), rnd(1.1), { size: rnd(0.012, 0.03), life: 0.6, color: [0.7, 0.85, 0.88], a: 0.8, g: 14 }); this.add(P.puff, x, y, z, 0, 1.6, 0, { size: 0.1, grow: 0.9, life: 0.35, color: [0.8, 0.9, 0.9], a: 0.5, drag: 3 }); return; }
    for (let i = 0; i < 3; i++) this.add(P.puff, x + nx * 0.04, y + ny * 0.04, z + nz * 0.04, nx * rnd(0.6, 2) + rnd(0.5), ny * rnd(0.6, 2) + rnd(0.4) + 0.3, nz * rnd(0.6, 2) + rnd(0.5), { size: 0.06 * big, grow: rnd(0.35, 0.8) * big, life: rnd(0.35, 0.8), color: c, a: surf === 0 ? 0.62 : 0.42, drag: 3.2 });
    for (let i = 0; i < 4; i++) this.add(P.chip, x, y, z, nx * rnd(1, 4) + rnd(1.4), ny * rnd(1, 4) + rnd(0.5, 2.4), nz * rnd(1, 4) + rnd(1.4), { size: rnd(0.008, 0.02), life: rnd(0.4, 0.9), color: c.map((v) => v * 0.7), g: 15 });
    if (surf === 2 || surf === 1) for (let i = 0; i < (surf === 2 ? 6 : 2); i++) this.add(P.spark, x, y, z, nx * rnd(1, 6) + rnd(3), ny * rnd(1, 6) + rnd(3), nz * rnd(1, 6) + rnd(3), { size: 0.012, life: rnd(0.12, 0.35), color: [1, 0.6, 0.22], g: 9 });
  }
  // A hit on a diver: air escaping, never blood.
  puncture(x, y, z, dx, dz, suit, head, d = 0) {
    if (this.hard) { const n = Math.min(12, 2 + d / 7), c = suit ? [0.45, 0.75, 1] : [1, 0.68, 0.3]; for (let i = 0; i < n; i++) this.add(P.spark, x, y, z, -dx * rnd(1, 7) + rnd(3.4), rnd(-0.6, 4.4), -dz * rnd(1, 7) + rnd(3.4), { size: rnd(0.011, 0.02), life: rnd(0.12, 0.34), color: c, g: 10 }); if (d > 45) this.add(P.star, x, y, z, 0, 0, 0, { size: 0.75, life: 0.1, color: c }); }
    const c = suit ? [0.55, 0.8, 1] : [0.85, 0.95, 1]; for (let i = 0; i < (head ? 9 : 5); i++) this.add(P.bubble, x, y, z, -dx * rnd(0.4, 2) + rnd(0.9), rnd(0.4, 2.4), -dz * rnd(0.4, 2) + rnd(0.9), { size: rnd(0.02, 0.06), grow: 0.05, life: rnd(0.4, 0.95), color: c, a: 0.95, g: -1.5, drag: 2, wob: 1 }); if (head) this.add(P.star, x, y, z, 0, 0, 0, { size: 0.42, life: 0.1, color: [1, 0.8, 0.35] }); if (suit) this.add(P.glow, x, y, z, 0, 0, 0, { size: 0.28, life: 0.12, color: [0.25, 0.6, 1], a: 0.6 }); }
  // The end of a shield. It goes to pieces, and the pieces go everywhere.
  suitBreak(x, y, z) {
    if (this.hard) { this.flash(x, y, z, 46, 0.14, 0x62b4ff); for (let i = 0; i < 22; i++) { const a = rnd(0, TAU), s = rnd(1.5, 6); this.add(P.chip, x + Math.cos(a) * 0.3, y + rnd(0.7), z + Math.sin(a) * 0.3, Math.cos(a) * s, rnd(0.5, 5), Math.sin(a) * s, { size: rnd(0.02, 0.06), life: rnd(0.4, 1), color: i % 3 ? [0.4, 0.95, 1.9] : [1.4, 1.8, 2], g: 12 }); } for (let i = 0; i < 14; i++) { const a = rnd(0, TAU), s = rnd(3, 9); this.add(P.spark, x, y, z, Math.cos(a) * s, rnd(-1, 5), Math.sin(a) * s, { size: 0.016, life: rnd(0.15, 0.4), color: [0.35, 0.7, 1], g: 8 }); } }
    for (let i = 0; i < 16; i++) { const a = rnd(0, TAU); this.add(P.bubble, x, y, z, Math.cos(a) * rnd(1, 3), rnd(0.2, 3), Math.sin(a) * rnd(1, 3), { size: rnd(0.03, 0.09), grow: 0.05, life: rnd(0.5, 1.2), color: [0.5, 0.8, 1], a: 1, g: -1.4, drag: 2.4, wob: 1 }); } this.add(P.glow, x, y, z, 0, 0, 0, { size: 1.1, life: 0.2, color: [0.2, 0.55, 1], a: 0.9 }); }
  muzzle(x, y, z, dx, dy, dz, big) { this.add(P.star, x + dx * 0.12, y + dy * 0.12, z + dz * 0.12, dx * 2, dy * 2, dz * 2, { size: big ? 0.62 : 0.4, life: 0.055, color: [1, 0.62, 0.25] }); this.smoke(x, y, z, dx, dy, dz, big ? 1.6 : 0.8); }
  smoke(x, y, z, dx, dy, dz, k = 1) { for (let i = 0; i < 2; i++) this.add(P.puff, x, y, z, dx * rnd(0.8, 2.4) + rnd(0.2), dy * 2 + rnd(0.1, 0.5), dz * rnd(0.8, 2.4) + rnd(0.2), { size: 0.035 * k, grow: 0.5 * k, life: rnd(0.3, 0.7), color: [0.62, 0.66, 0.68], a: 0.22, drag: 3.6 }); }
  casing(x, y, z, rx, rz, vx, vz, floor, big) { if (this.cs.length >= CS) this.cs.shift(); this.cs.push({ x, y, z, vx: rx * rnd(1.4, 2.4) + vx, vy: rnd(1.6, 2.8), vz: rz * rnd(1.4, 2.4) + vz, a: rnd(0, 6), b: rnd(0, 6), w: rnd(8, 22), t: 0, fl: floor, s: big ? 1.7 : 1 }); }
  dust(x, y, z, surf, k = 1) { const c = DUST[surf] || DUST[0]; if (surf === 6) { for (let i = 0; i < 6 * k; i++) { const a = rnd(0, TAU); this.add(P.drop, x, y + 0.05, z, Math.cos(a) * rnd(0.4, 1.8) * k, rnd(1, 3) * k, Math.sin(a) * rnd(0.4, 1.8) * k, { size: rnd(0.01, 0.028), life: 0.6, color: [0.7, 0.85, 0.88], a: 0.75, g: 13 }); } return; } for (let i = 0; i < 3 * k; i++) this.add(P.puff, x + rnd(0.15), y + 0.06, z + rnd(0.15), rnd(0.7) * k, rnd(0.15, 0.6), rnd(0.7) * k, { size: 0.07, grow: 0.5 * k, life: rnd(0.4, 0.9), color: c, a: 0.26, drag: 2.5 }); }
  // A depth charge: a white column straight up, a crown of jets arching out of it, and sand racing away along the floor.
  boom(x, y, z) {
    const W = [1.7, 1.84, 1.86], M = [1.15, 1.36, 1.38];
    this.flash(x, y + 1.2, z, 320, 0.34, 0xbfeaff); this.add(P.glow, x, y + 0.9, z, 0, 0, 0, { size: 4.6, life: 0.12, color: [0.8, 0.96, 1], a: 1 });
    for (let i = 0; i < 34; i++) { const h = i / 34, a = rnd(0, TAU), s = (1 - h) * rnd(0.4, 3); this.add(P.puff, x + Math.cos(a) * 0.35, y + 0.2 + h, z + Math.sin(a) * 0.35, Math.cos(a) * s, 3 + h * 27, Math.sin(a) * s, { size: 0.75 - h * 0.35, grow: 1.7 - h * 0.8, life: rnd(0.9, 1.5), color: i % 3 ? W : M, a: 0.9, drag: 2.4, g: 9 }); }
    for (let j = 0; j < 15; j++) { const a = (j + rnd(0.35)) / 15 * TAU, e = rnd(0.6, 1.3), v = rnd(9, 16), cx = Math.cos(a) * Math.cos(e), cy = Math.sin(e) * 1.1, cz = Math.sin(a) * Math.cos(e); for (let i = 0; i < 6; i++) { const k = v * (1 - i * 0.12); this.add(P.jet, x, y + 0.3, z, cx * k + rnd(0.3), cy * k, cz * k + rnd(0.3), { size: 0.06 + i * 0.024, grow: 0.1, life: rnd(0.7, 1.3), color: W, a: 0.95, g: 15, drag: 0.45 }); } }
    for (let i = 0; i < 40; i++) { const a = rnd(0, TAU), s = rnd(1, 7); this.add(P.jet, x, y + 0.5, z, Math.cos(a) * s, rnd(5, 17), Math.sin(a) * s, { size: rnd(0.03, 0.07), life: rnd(1, 1.9), color: W, a: 0.95, g: 16 }); }
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; this.add(P.puff, x + Math.cos(a) * 0.6, y + 0.2, z + Math.sin(a) * 0.6, Math.cos(a) * rnd(13, 17), rnd(0.2, 1), Math.sin(a) * rnd(13, 17), { size: 0.35, grow: 1.5, life: rnd(0.7, 1.1), color: i % 2 ? [0.86, 0.72, 0.56] : [1, 0.98, 0.92], a: 0.6, drag: 3.8 }); }
    for (let i = 0; i < 24; i++) { const a = rnd(0, TAU), s = rnd(2, 9); this.add(P.chip, x, y + 0.2, z, Math.cos(a) * s, rnd(4, 12), Math.sin(a) * s, { size: rnd(0.02, 0.07), life: rnd(0.8, 1.6), color: [0.36, 0.26, 0.18], g: 16 }); }
    this.mark(x, y - 0.1, z, 0, 1, 0, 0, 2.6);
  }
  // A torpedo: a ball of fire, black smoke rolling out of it, sparks, and whatever it hit flying about. n: which way that was facing.
  blast(x, y, z, n) {
    const [nx, ny, nz] = n || [0, 1, 0], S = [[0.16, 0.15, 0.16], [0.24, 0.22, 0.22], [0.36, 0.31, 0.28]], F = [[1, 0.36, 0.05], [1, 0.6, 0.16], [1, 0.24, 0.03]]; x += nx * 0.2; y += ny * 0.2; z += nz * 0.2;
    this.flash(x, y + 0.6, z, 290, 0.4, 0xff9a45); this.add(P.glow, x, y + 0.4, z, 0, 0, 0, { size: 6.4, life: 0.16, color: [1, 0.74, 0.36], a: 1 }); this.add(P.star, x, y + 0.4, z, 0, 0, 0, { size: 3.6, life: 0.11, color: [1, 0.72, 0.3] });
    for (let i = 0; i < 26; i++) { const a = rnd(0, TAU), e = rnd(-0.2, 1.3), s = rnd(1.5, 7.5), c = Math.cos(e); this.add(P.puff, x, y + 0.2, z, Math.cos(a) * c * s + nx * 2, Math.sin(e) * s * 1.1 + 0.8, Math.sin(a) * c * s + nz * 2, { size: rnd(0.35, 0.6), grow: rnd(1.3, 2.3), life: rnd(1, 2.1), color: S[i % 3], a: 0.86, drag: 3.1, g: -0.9, fadeIn: 0.05 }); }
    for (let i = 0; i < 20; i++) { const a = rnd(0, TAU), e = rnd(-0.3, 1.4), s = rnd(1, 8), c = Math.cos(e); this.add(P.glow, x, y + 0.25, z, Math.cos(a) * c * s + nx * 2, Math.sin(e) * s + 0.6, Math.sin(a) * c * s + nz * 2, { size: rnd(0.8, 1.6), grow: 1.4, life: rnd(0.22, 0.52), color: F[i % 3], a: 0.8, drag: 4 }); }
    for (let i = 0; i < 38; i++) { const a = rnd(0, TAU), e = rnd(-0.1, 1.4), s = rnd(6, 21), c = Math.cos(e); this.add(P.spark, x, y + 0.2, z, Math.cos(a) * c * s + nx * 3, Math.sin(e) * s, Math.sin(a) * c * s + nz * 3, { size: rnd(0.014, 0.03), life: rnd(0.3, 0.95), color: i % 3 ? [1, 0.55, 0.16] : [1, 0.85, 0.5], g: 13, drag: 0.8 }); }
    for (let i = 0; i < 26; i++) { const a = rnd(0, TAU), s = rnd(2, 10); this.add(P.chip, x, y + 0.2, z, Math.cos(a) * s + nx * 3, rnd(3, 11), Math.sin(a) * s + nz * 3, { size: rnd(0.02, 0.08), life: rnd(0.8, 1.7), color: i % 2 ? [0.36, 0.26, 0.18] : [0.1, 0.09, 0.09], g: 16 }); }
    if (ny > 0.4) for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; this.add(P.puff, x + Math.cos(a) * 0.5, y, z + Math.sin(a) * 0.5, Math.cos(a) * rnd(11, 15), rnd(0.2, 0.9), Math.sin(a) * rnd(11, 15), { size: 0.32, grow: 1.4, life: rnd(0.6, 1), color: [0.82, 0.68, 0.52], a: 0.5, drag: 4 }); }
    this.mark(x - nx * 0.18, y - ny * 0.18, z - nz * 0.18, nx, ny, nz, 0, 2.3);
  }
  // What a torpedo leaves behind it on the way.
  churn(p, dt) { p.wake = (p.wake || 0) + dt * 95; while (p.wake > 1) { p.wake--; const k = rnd(0, dt) * p.blast.swim, x = p.x - p.dx * (0.35 + k), y = p.y - p.dy * (0.35 + k), z = p.z - p.dz * (0.35 + k); this.add(P.puff, x, y, z, rnd(0.35), rnd(0.35) + 0.2, rnd(0.35), { size: 0.06, grow: rnd(0.25, 0.5), life: rnd(0.5, 1), color: [0.72, 0.76, 0.78], a: 0.36, drag: 2 }); if (Math.random() < 0.5) this.add(P.glow, x, y, z, p.dx * 9, p.dy * 9, p.dz * 9, { size: rnd(0.1, 0.2), life: rnd(0.08, 0.2), color: [1, 0.5, 0.12], a: 0.9 }); } }
  spray(x, y, z, life = 1, power = 1) { this.sprays.push({ x, y, z, t: 0, life, power, a: 0 }); }
  chest(x, y, z) { this.flash(x, y + 0.7, z, 30, 0.7, 0xffc050); for (let i = 0; i < 34; i++) { const a = rnd(0, TAU), s = rnd(0.2, 1.8); this.add(P.glow, x, y + 0.45, z, Math.cos(a) * s, rnd(1.2, 4), Math.sin(a) * s, { size: rnd(0.02, 0.06), life: rnd(0.6, 1.5), color: [1, 0.72, 0.25], a: 0.9, g: 3, drag: 1 }); } }
  pop(x, y, z, c) { for (let i = 0; i < 9; i++) { const a = rnd(0, TAU), b = rnd(1); this.add(P.drop, x + Math.cos(a) * 0.3, y + b * 0.3, z + Math.sin(a) * 0.3, Math.cos(a) * 1.6, b * 1.6 + 0.6, Math.sin(a) * 1.6, { size: rnd(0.008, 0.02), life: 0.4, color: c, a: 0.95, g: 6 }); } }
  splinters(x, y, z, n = 16) { for (let i = 0; i < n; i++) this.add(P.chip, x + rnd(1.2), y + rnd(0.2, 1.8), z + rnd(1.2), rnd(3), rnd(0.5, 4), rnd(3), { size: rnd(0.02, 0.07), life: rnd(0.6, 1.3), color: [0.38, 0.22, 0.1], g: 14 }); for (let i = 0; i < 8; i++) this.add(P.puff, x + rnd(1.2), y + rnd(0.2, 1.4), z + rnd(1.2), rnd(1), rnd(0.3, 1), rnd(1), { size: 0.3, grow: 0.9, life: 1, color: [0.55, 0.42, 0.3], a: 0.35, drag: 2 }); }
  reel(x, y, z) { for (let i = 0; i < 24; i++) { const a = rnd(0, TAU), s = rnd(0.2, 1.8); this.add(P.bubble, x + rnd(0.3), y + rnd(0, 1.7), z + rnd(0.3), Math.cos(a) * s, rnd(0.8, 4), Math.sin(a) * s, { size: rnd(0.03, 0.12), grow: 0.05, life: rnd(0.8, 2), color: [0.85, 0.96, 1], a: 1, g: -1.6, drag: 1.4, wob: 1 }); } }
  // b: the bell, falling.
  wake(kind, b, dt) {
    const [p, rate, s0, s1, keep, hues] = WAKE[kind]; this.wk = (this.wk || 0) + rate * Math.min(dt, 0.05);
    while (this.wk > 1) { this.wk--; const a = rnd(0, TAU), r = rnd(0.5, 1.45), c = Math.cos(a), s = Math.sin(a), up = r < 1 ? rnd(2, 2.7) : rnd(0, 1.8); this.add(P[p], b.x + c * r, b.y + up, b.z + s * r, b.vx * keep + c * rnd(0.2, 1.7), -b.vy * keep * rnd(0.7, 1), b.vz * keep + s * rnd(0.2, 1.7), { size: rnd(s0, s1), life: rnd(0.9, 1.9), color: hues[(Math.random() * 3) | 0], a: 1, drag: 0.7, wob: 1.4 }); }
  }
  confetti(x, y, z, n = 60) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), s = rnd(1, 5); this.add(P.flag, x + rnd(0.5), y, z + rnd(0.5), Math.cos(a) * s, rnd(5, 11), Math.sin(a) * s, { size: rnd(0.06, 0.13), life: rnd(3, 5.5), color: [1, 1, 1], a: 1, g: 5, drag: 1.5, wob: 1.5 }); } }

  update(dt) {
    let n = 0; const A = this.aPos.array, V = this.aVel.array, C = this.aCol.array; if (dt > 0.05) dt = 0.05;
    for (let i = this.sprays.length - 1; i >= 0; i--) { const s = this.sprays[i]; s.t += dt; s.a += dt * 90 * s.power; while (s.a > 1) { s.a--; const a = rnd(0, TAU), r = rnd(0, 0.5); this.add(P.jet, s.x + Math.cos(a) * r, s.y, s.z + Math.sin(a) * r, Math.cos(a) * rnd(0.2, 1.6), rnd(9, 21) * s.power, Math.sin(a) * rnd(0.2, 1.6), { size: rnd(0.03, 0.1), life: 1.4, color: [1.1, 1.25, 1.28], a: 0.85, g: 16 }); if (Math.random() < 0.5) this.add(P.puff, s.x + Math.cos(a) * r, s.y, s.z + Math.sin(a) * r, rnd(0.5), rnd(6, 16) * s.power, rnd(0.5), { size: 0.3, grow: 1.5, life: 0.8, color: [0.85, 0.94, 0.95], a: 0.4, drag: 1.6, g: 6 }); } if (s.t > s.life) this.sprays.splice(i, 1); }
    for (const p of this.p) {
      if (!p.on) continue; p.t += dt; const q = p.t / p.life; if (q >= 1) { p.on = false; continue; } const f = Math.exp(-p.dr * dt); p.vx *= f; p.vy = p.vy * f - p.g * dt; p.vz *= f; if (p.wob) { p.vx += Math.sin(p.t * 9 + p.r * 40) * p.wob * dt * 3; p.vz += Math.cos(p.t * 8 + p.r * 30) * p.wob * dt * 3; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (n >= CAP) continue; const o = n * 4, fade = p.k === P.flag || p.k === P.chip || p.k > 8 ? sat((1 - q) * 5) : p.k === P.star ? 1 : 1 - q * q; A[o] = p.x; A[o + 1] = p.y; A[o + 2] = p.z; A[o + 3] = p.s + p.gr * (1 - Math.exp(-p.t * 2.2)) * 0.9; V[o] = p.vx; V[o + 1] = p.vy; V[o + 2] = p.vz; V[o + 3] = p.k + p.r * 0.98; C[o] = p.c[0]; C[o + 1] = p.c[1]; C[o + 2] = p.c[2]; C[o + 3] = p.a * fade * (p.fi ? sat(q / p.fi) : 1); n++;
    }
    const upd = (a, c) => { a.clearUpdateRanges(); a.addUpdateRange(0, c * 4); a.needsUpdate = true; }; if (n) { upd(this.aPos, n); upd(this.aVel, n); upd(this.aCol, n); } this.pMesh.geometry.instanceCount = n; this.pMesh.visible = n > 0; this.n = n;
    // Tracers: a bright bead racing ahead of a fading thread.
    let k = 0; const TA = this.tA.array, TB = this.tB.array, TC = this.tC.array, put = (r, s, e, w, c, a, flat) => { const o = k * 4; TA[o] = r.ax + r.dx * s; TA[o + 1] = r.ay + r.dy * s; TA[o + 2] = r.az + r.dz * s; TA[o + 3] = w; TB[o] = r.ax + r.dx * e; TB[o + 1] = r.ay + r.dy * e; TB[o + 2] = r.az + r.dz * e; TB[o + 3] = flat; TC[o] = c[0]; TC[o + 1] = c[1]; TC[o + 2] = c[2]; TC[o + 3] = a; k++; };
    for (let i = this.tr.length - 1; i >= 0; i--) { const r = this.tr[i]; r.t += dt; const h = r.t * 300, L = 11, col = r.relic ? [1.6, 1.15, 0.2] : r.own ? [1.5, 1.0, 0.42] : [1.6, 0.72, 0.3]; if (h - L > r.d && r.t > 0.22) { this.tr.splice(i, 1); continue; } if (h - L < r.d) put(r, Math.max(0, h - L), Math.min(r.d, h), 0.016, col, 2.6, 0); if (k < TR) put(r, r.own ? Math.min(1.5, r.d * 0.5) : 0, Math.min(r.d, h), 0.007, [0.6, 0.8, 0.85], 0.13 * sat(1 - r.t / 0.22), 1); }
    if (k) { upd(this.tA, k); upd(this.tB, k); upd(this.tC, k); } this.tMesh.geometry.instanceCount = k; this.tMesh.visible = k > 0;
    for (let i = this.cs.length - 1; i >= 0; i--) { const c = this.cs[i]; c.t += dt; if (c.t > 4) { this.cs.splice(i, 1); continue; } if (c.w) { c.vy -= 14 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.a += c.w * dt; if (c.y < c.fl + 0.012) { c.y = c.fl + 0.012; if (Math.abs(c.vy) < 1) { c.w = 0; c.b = 1.57; } c.vy *= -0.35; c.vx *= 0.5; c.vz *= 0.5; c.w *= 0.5; } } }
    this.cs.forEach((c, i) => { this.M.compose(this.V.set(c.x, c.y, c.z), this.Q.setFromEuler(this.E.set(c.w ? c.a : 0, c.a, c.w ? c.b + c.a : 1.57)), this.S.setScalar(c.s * (0.3 + 0.7 * sat(c.t / 0.4)))); this.cases.setMatrixAt(i, this.M); }); this.cases.count = this.cs.length; this.cases.visible = this.cs.length > 0; this.cases.instanceMatrix.needsUpdate = true;
    this.lt = Math.max(0, this.lt - dt); this.light.intensity = this.lt > 0 ? this.lp * (this.lt / this.ll) : 0;
  }
}
export { P as KIND };
