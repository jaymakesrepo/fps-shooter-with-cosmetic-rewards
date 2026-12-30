// Loot, chests, sea walls and thrown charges. Every pick-up floats in its own air bubble,
// tinted with the colour of its grade so you can read it from across the sand.
import * as THREE from 'three';
import { ARMS, GUNS, ITEM_IDS, TIERS, WALL } from './data.js';
import { gunGeometry, prop } from './guns.js';
import { material, SEA_GLSL, U } from './materials.js';
import { crowd, Layout, round, seen } from './sight.js';
import { easeOut, sat } from './util.js';

const MAX = 190, V3 = THREE.Vector3, WHITE = [1, 1, 1];
export const AMMO_TINT = { light: [0.95, 0.72, 0.18], heavy: [0.10, 0.45, 0.20], shells: [0.75, 0.10, 0.06], bolts: [0.10, 0.25, 0.75], torps: [1.0, 0.30, 0.05] };
export const TINT = { small: [0.35, 0.72, 1], big: [0.2, 0.5, 1], wrap: [0.35, 0.95, 0.45], med: [0.95, 1, 0.95], charge: [1, 0.35, 0.25], wall: [0.95, 0.8, 0.55], ammo: [0.8, 0.85, 0.85] };
const SIZE = { minnow: 1.5, longfin: 0.86, mako: 0.8 }, lin = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255].map((c) => c * c), GRADE = TIERS.map((t) => lin(t.hex));

export class Things {
  constructor(scene) {
    this.scene = scene; this.m = {}; this.all = []; this.lay = new Layout(); this.M = new THREE.Matrix4(); this.P = new V3(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(); this.S = new V3();
    const mk = (g, n, kind, shadow = true) => { g = g.clone(); if (kind === 'diver') { g.setAttribute('iTintA', new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setAttribute('iTintB', new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3)); } const m = crowd(new THREE.InstancedMesh(g, material(kind), n)); g.computeBoundingSphere(); m.size = g.boundingSphere.center.length() + g.boundingSphere.radius; m.castShadow = shadow; m.receiveShadow = true; m.count = 0; scene.add(m); this.all.push(m); return m; };
    for (const id of ARMS) this.m[id] = mk(gunGeometry(id).geometry, GUNS[id].swim ? 24 : 60, 'diver'); this.torp = mk(prop('torp'), 16, 'prop'); this.m.ammo = mk(prop('tin'), 110, 'diver'); for (const id of ITEM_IDS) this.m[id] = mk(prop(id === 'wall' ? 'wallkit' : id), 60, 'prop');
    this.base = mk(prop('chest'), 42, 'prop'); this.lid = mk(prop('lid'), 42, 'prop'); this.walls = mk(prop('breakwater'), 40, 'prop');
    const g = new THREE.InstancedBufferGeometry().copy(new THREE.SphereGeometry(1, 20, 14)); this.bA = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.bC = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); g.setAttribute('iA', this.bA); g.setAttribute('iC', this.bC); g.instanceCount = 0;
    this.bub = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 iA,iC; uniform float uTime; varying vec3 n,v,w; varying vec4 c; void main(){ vec3 p=position; float q=uTime*2.3+iA.x*3.; p*=1.+.045*sin(q+p.y*3.)+.03*sin(q*1.7+p.x*4.); w=iA.xyz+p*iA.w; n=normal; v=cameraPosition-w; c=iC; c.a*=smoothstep(iA.w*.9,iA.w*2.6+.3,distance(cameraPosition,iA.xyz)); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
      fragmentShader: `varying vec3 n,v,w; varying vec4 c; ${SEA_GLSL} void main(){ vec3 N=normalize(n),V=normalize(v); float f=pow(1.-max(dot(N,V),0.),2.4); vec3 R=reflect(-V,N); vec3 sh=.5+.5*cos(6.283*(N.y*.6+f*.9+uTime*.12+vec3(0.,.33,.67))); vec3 col=c.rgb*(f*1.9+.10)+sh*f*.32+skyCol(vec3(R.x,abs(R.y),R.z))*f*.45+vec3(3.)*pow(max(dot(R,uSun),0.),90.); float a=clamp(f*.75+.05,0.,.9); vec3 d=w-cameraPosition; float D=length(d), k=exp(-waterPath(cameraPosition,d/D,D)*.10); gl_FragColor=vec4(col*k*c.a,a*k*c.a); }` })); this.bub.frustumCulled = false; this.bub.renderOrder = 6; scene.add(this.bub);
  }
  #put(m, x, y, z, rx, ry, rz, s, sy = s, tint = null) { this.M.compose(this.P.set(x, y, z), this.Q.setFromEuler(this.E.set(rx, ry, rz, 'YXZ')), this.S.set(s, sy, s)); this.lay.add(m, this.M, round(x, y, z, m.size * s), tint, WHITE); }

  update(g, cam, look) {
    const t = g.t; let b = 0;
    for (const l of g.loot) {
      const dx = l.x - cam.x, dz = l.z - cam.z, d2 = dx * dx + dz * dz; if (d2 > 11000) continue; const age = t - l.born, q = l.from ? sat(age / 0.45) : 1; let x = l.x, y = l.y, z = l.z; if (q < 1) { x = l.from.x + (l.x - l.from.x) * q; z = l.from.z + (l.z - l.from.z) * q; y = l.from.y + (l.y - l.from.y) * q + Math.sin(q * Math.PI) * 0.9; }
      const isGun = l.kind === 'gun', bob = Math.sin(t * 1.8 + l.id) * 0.04, r = isGun ? 0.5 : 0.33, yy = y + r + 0.1 + bob, hot = look === l ? 1 : 0, spin = t * 0.7 + l.id;
      if (isGun) this.#put(this.m[l.gun], x, yy - 0.02, z, 0.12, spin, 0.05, (SIZE[l.gun] || 1.02) * (1 + hot * 0.08), undefined, GRADE[l.tier]); else this.#put(this.m[l.kind], x, yy - 0.16, z, 0, spin, 0, l.kind === 'wrap' ? 1.15 : l.kind === 'wall' ? 0.85 : 1, undefined, l.kind === 'ammo' ? AMMO_TINT[l.ammo] : null);
      if (b < MAX && seen(x, yy, z, r + 0.2)) { const c = isGun ? GRADE[l.tier] : l.kind === 'ammo' ? AMMO_TINT[l.ammo] : TINT[l.kind], k = isGun ? 1.25 : 0.7; this.bA.setXYZW(b, x, yy, z, (r + hot * 0.04) * (l.from ? easeOut(sat(age / 0.6)) : 1)); this.bC.setXYZW(b, c[0] * k * (1 + hot), c[1] * k * (1 + hot), c[2] * k * (1 + hot), 1); b++; }
    }
    for (const c of g.chests) { if (c.open && c.t > 14) continue; const s = c.open ? sat((14 - c.t) / 1.2) : 1; this.#put(this.base, c.x, c.y - (1 - s) * 0.6, c.z, 0, c.yaw, 0, 1); const o = c.open ? easeOut(sat(c.t / 0.4)) * 1.9 : (Math.sin(t * 9 + c.id) > 0.985 ? 0.05 : 0), sn = Math.sin(c.yaw), cs = Math.cos(c.yaw); this.#put(this.lid, c.x - sn * 0.31, c.y + 0.49 - (1 - s) * 0.6, c.z - cs * 0.31, -o, c.yaw, 0, 1); }
    for (const s of g.solids) if (s.kind === 'wall') { const j = s.hitT < 0.15 ? Math.sin(s.hitT * 90) * 0.02 : 0, hurt = 1 - s.hp / WALL.hp; this.#put(this.walls, s.x + j, s.y - (1 - s.up) * 0.3, s.z, hurt * 0.07, s.yaw, hurt * 0.05, 1, Math.max(0.03, s.up)); }
    for (const p of g.throws) if (p.blast.swim) this.#put(this.torp, p.x, p.y, p.z, Math.asin(p.dy), Math.atan2(-p.dx, -p.dz), g.t * 14, 2.1); else this.#put(this.m.charge, p.x, p.y - 0.1, p.z, p.spin, p.spin * 0.6, 0, 0.9);
    this.lay.settle(this.all); this.bub.geometry.instanceCount = b; this.bub.visible = b > 0; this.bA.needsUpdate = this.bC.needsUpdate = true;
  }
}
