// What you hold: gun or knife, your hands (see hands.js), and all the movement that sells their weight.
// Everything hangs off the camera at a third of real size, so it never pokes through walls.
import * as THREE from 'three';
import { GUNS, ITEM_IDS, TIERS } from './data.js';
import { gun, keyOf, KNIVES, prop } from './guns.js';
import { hand, HOLDS } from './hands.js';
import { Kit } from './kit.js';
import { material, U } from './materials.js';
import { clamp, damp, easeInOut, easeOut, lerp, sat } from './util.js';

const S = 0.34;
// The streak a blade leaves in the air, from the back edge to the point.
const STREAK = { gilt: [[1.3, 0.52, 0.05], [1.6, 1.2, 0.5]], cutlass: [[0.5, 0.36, 0.62], [1.15, 1.05, 1.25]], icicle: [[0.04, 0.34, 0.95], [0.8, 1.3, 1.6]], branch: [[1.1, 0.14, 0.2], [1.7, 0.72, 0.42]], breaker: [[0.0, 0.5, 0.56], [0.95, 1.6, 1.3]], lure: [[0.42, 0.08, 1.2], [0.08, 1.2, 1.5]] }, FAINT = [[0.19, 0.26, 0.28], [0.19, 0.26, 0.28]];

class Spring { // damped spring; one number
  constructor(k = 170, c = 17) { this.k = k; this.c = c; this.x = 0; this.v = 0; }
  step(dt, to = 0) { const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; for (let i = 0; i < n; i++) { this.v += (-this.k * (this.x - to) - this.c * this.v) * h; this.x += this.v * h; } return this.x; }
}
const key = (t, ...pts) => { for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, b] = [pts[i - 1], pts[i]]; return lerp(a[1], b[1], easeInOut(sat((t - a[0]) / (b[0] - a[0] || 1)))); } return pts[pts.length - 1][1]; };

// Where each kind sits when held at the hip.
const HOLD = {
  minnow: { p: [0.115, -0.125, -0.36], r: [0.02, 0.05, 0] }, sprat: { p: [0.125, -0.150, -0.34], r: [0.01, 0.045, -0.02] }, marlin: { p: [0.128, -0.158, -0.31], r: [0.01, 0.04, 0] },
  grouper: { p: [0.128, -0.166, -0.29], r: [0.015, 0.045, 0] }, longfin: { p: [0.128, -0.176, -0.31], r: [0.01, 0.035, 0] }, mako: { p: [0.15, -0.205, -0.27], r: [0.015, 0.05, 0] }, knife: { p: [0.155, -0.125, -0.40], r: [0.12, 0.28, -0.12] },
};

// The same shape in another colour.
const tinted = (g, c) => { const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); o.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(c), 4, true)); o.boundingSphere = g.boundingSphere; return o; };

export class View {
  constructor(camera) {
    this.cam = camera; this.root = new THREE.Group(); camera.add(this.root); this.sway = new THREE.Group(); this.root.add(this.sway);
    const mat = material('view'); this.gunG = new THREE.Group(); this.sway.add(this.gunG); this.wardrobe = new Map(); this.dress('');
    this.models = new Map(); this.cur = null; this.id = null;
    this.item = new THREE.Group(); this.sway.add(this.item); this.items = {}; for (const k of ITEM_IDS) { const m = new THREE.Mesh(prop(k === 'wall' ? 'wallkit' : k), mat); m.receiveShadow = true; m.visible = false; this.item.add(m); this.items[k] = m; }
    this.kz = new Spring(210, 19); this.kr = new Spring(190, 16); this.ky = new Spring(160, 14); this.lx = new Spring(120, 15); this.ly = new Spring(120, 15); this.land = new Spring(130, 13); this.roll = new Spring(60, 11);
    this.bob = 0; this.sprint = 0; this.crouch = 0; this.slide = 0; this.air = 0; this.busy = 0; this.slash = 9; this.slashN = 0; this.insp = 9; this.shotT = 9; this.muzzle = new THREE.Vector3(); this.eject = new THREE.Vector3();
    this.#flash(); this.#trail();
  }

  // The hands of a skin, each made the first time it is wanted.
  #hand(skin, k) { let w = this.wardrobe.get(skin); if (!w) this.wardrobe.set(skin, (w = {})); if (!w[k]) { const m = (w[k] = new THREE.Mesh(hand(skin, k), material('view'))); m.receiveShadow = true; m.frustumCulled = false; m.visible = false; } return w[k]; }
  // Make one of them ahead of time, so that a dive does not have to wait for all four. Says whether there was one to make.
  sew(skin) { const w = this.wardrobe.get(skin), k = HOLDS.find((h) => !w?.[h]); if (k) this.#hand(skin, k); return !!k; }
  dress(skin) {
    if (this.skin === skin) return; this.skin = skin;
    for (const k of HOLDS) { const m = this.#hand(skin, k), old = this[k], on = old?.visible; old?.removeFromParent(); this[k] = m; m.visible = !!on; if (old) { m.position.copy(old.position); m.rotation.copy(old.rotation); } } this.gunG.add(this.right, this.rightK); this.sway.add(this.left, this.leftF);
    for (const [id, w] of this.wardrobe) if (this.wardrobe.size > 3 && id !== skin) { for (const m of Object.values(w)) m.geometry.dispose(); this.wardrobe.delete(id); }   // no need to keep everything anybody ever tried on
  }

  #flash() {
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, s: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 u; uniform float k,s; void main(){ float r=length(u), a=atan(u.y,u.x); float st=pow(abs(sin(a*2.5+s*17.)),6.)*(.6+.4*sin(a*3.-s*9.)); float c=exp(-r*(9.5-7.*st))*smoothstep(1.,.55,r); vec3 col=mix(vec3(1.,.34,.06),vec3(1.,.90,.62),smoothstep(.12,.6,c)); gl_FragColor=vec4(col*c*k*6.5,1.); }' });
    this.fl = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); this.fl.frustumCulled = false; this.fl.renderOrder = 9; this.sway.add(this.fl); this.fl.visible = false;
  }
  // Ribbon left by the blade. The winner's knife paints a rainbow, the others a streak of their own colours.
  #trail() {
    const N = (this.tn = 18), g = new THREE.BufferGeometry(); this.tp = new Float32Array(N * 6); this.ta = new Float32Array(N * 4); g.setAttribute('position', new THREE.BufferAttribute(this.tp, 3)); g.setAttribute('uv', new THREE.BufferAttribute(this.ta, 2)); const ix = []; for (let i = 0; i < N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix);
    this.trailM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { rb: { value: 0 }, k: { value: 0 }, ca: { value: new THREE.Vector3() }, cb: { value: new THREE.Vector3() }, uTime: U.uTime }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 u; uniform float rb,k,uTime; uniform vec3 ca,cb; void main(){ float a=(1.-u.x)*(1.-u.x)*smoothstep(0.,.25,u.y)*k; vec3 h=.5+.5*cos(6.28318*(u.y*.85+u.x*.4-uTime*.6+vec3(0.,.33,.67))); vec3 c=rb>.5?h*h*2.6:mix(ca,cb,u.y*u.y); gl_FragColor=vec4(c*a,1.); }' });
    this.trail = new THREE.Mesh(g, this.trailM); this.trail.frustumCulled = false; this.trail.renderOrder = 8; this.hist = [];
  }

  #model(id, finish, tier) {
    const k = keyOf(id, finish) + tier;
    if (!this.models.has(k)) {
      const o = gun(id, finish), G = new THREE.Group(), C = new THREE.Color(TIERS[tier].hex), like = this.models.get(keyOf(id, finish) + 0)?.userData.parts; G.userData = { info: o.info, parts: {}, base: {} };
      for (const [name, d] of o.parts) { // bake the grade colour into the tag band. All else is the same in every grade, so they share it
        const c = d.c.slice(); for (let i = 0; i < d.m.length; i += 4) if (d.m[i + 3] > 60) { c[i] = C.r * 255; c[i + 1] = C.g * 255; c[i + 2] = C.b * 255; }
        const m = new THREE.Mesh(like ? tinted(like[name].geometry, c) : Kit.toGeometry({ ...d, c }), material('view')); m.receiveShadow = true; m.frustumCulled = false; const b = (name === 'bolt' || name === 'pump') && o.info[name] ? o.info[name] : [0, 0, 0]; m.position.set(...b); G.userData.base[name] = b; G.userData.parts[name] = m; G.add(m);
      }
      this.models.set(k, G);
    }
    return this.models.get(k);
  }

  // Have a weapon ready in every grade, so that picking it up does not hold up the picture.
  warm(id, finish) { for (let i = 0; i < TIERS.length; i++) this.#model(id, finish, i); }
  // All of it at once, too small to see: put into one dark picture before a dive, it goes to the graphics chip then, and not when you first take it in hand.
  crate() {
    const G = new THREE.Group(), put = (o) => { const m = new THREE.Mesh(o.geometry, o.material); m.frustumCulled = false; m.receiveShadow = true; G.add(m); }; G.scale.setScalar(0);
    for (const M of this.models.values()) for (const m of Object.values(M.userData.parts)) put(m); for (const m of [this.left, this.leftF, this.right, this.rightK, ...Object.values(this.items), this.fl, this.trail]) put(m); return G;
  }
  // Swap to a weapon. id null = empty hands.
  set(id, finish = '', tier = 0) {
    if (this.cur) this.gunG.remove(this.cur);
    this.id = id; this.knife = KNIVES.includes(id); this.hist.length = 0; this.insp = 9; this.slash = 9;
    this.cur = this.#model(id, finish, tier); this.info = this.cur.userData.info; this.gunG.add(this.cur);
    this.cur.rotation.set(0, 0, 0); this.cur.position.set(0, 0, 0);
    if (this.knife) { this.cur.rotation.set(1.18, 0, 0); this.cur.position.set(0, -0.02, 0.004); }   // blade stands up out of the fist
    this.right.visible = !this.knife; this.rightK.visible = this.knife; this.left.visible = this.info.hold === 'long'; this.leftF.visible = this.info.hold === 'pistol';
  }
  fire(id) { const g = GUNS[id], k = g.kick; this.shotT = 0; this.kz.v += 0.55 + k * 0.42; this.kr.v += 0.7 + k * 0.75; this.ky.v += (Math.random() - 0.5) * k * 0.9; this.roll.v += (Math.random() - 0.5) * 2.2; this.fl.material.uniforms.s.value = Math.random() * 6; this.fl.rotation.z = Math.random() * 6; }
  swing() { this.slash = 0; this.slashN ^= 1; this.insp = 9; }
  inspect() { if (this.insp > 3.4) this.insp = 0; }
  thump(v) { this.land.v -= clamp(v, 0, 16) * 0.055; }

  // s: { ads, speed, ground, sprint, crouch, slide, vy, dx, dy, reload, equip, use, throwT, fov, hide }
  update(dt, s) {
    const { cam } = this, vm = 56, k = Math.tan((cam.fov * Math.PI) / 360) / Math.tan((lerp(vm, 48, s.ads) * Math.PI) / 360);
    this.root.scale.set(S * k, S * k, S); this.root.visible = !s.hide;
    if (!this.cur) return;
    const H = HOLD[this.knife ? 'knife' : this.id], ads = this.knife ? 0 : easeInOut(s.ads), sg = this.info.sight, inv = 1 - ads;
    this.sprint = damp(this.sprint, s.sprint && !s.reload && this.slash > 0.4 && s.ads < 0.1 ? 1 : 0, 9, dt); this.crouch = damp(this.crouch, s.crouch ? 1 : 0, 9, dt); this.slide = damp(this.slide, s.slide ? 1 : 0, 10, dt); this.air = damp(this.air, s.ground ? 0 : clamp(s.vy * 0.05, -0.5, 0.5), 7, dt);
    const moving = s.ground ? s.speed : 0; this.bob += dt * (3.4 + moving * 1.18); const amt = sat(moving / 6) * (1 - this.slide), b = this.bob;
    this.lx.v -= s.dx * 1.6; this.ly.v -= s.dy * 1.6;
    const lx = clamp(this.lx.step(dt), -0.06, 0.06), ly = clamp(this.ly.step(dt), -0.06, 0.06), kz = this.kz.step(dt), kr = this.kr.step(dt), ky = this.ky.step(dt), ld = this.land.step(dt), rl = this.roll.step(dt, -lx * 1.2);
    // Hip and aimed positions, blended.
    let x = lerp(H.p[0], -sg?.[0] || 0, ads), y = lerp(H.p[1], sg ? -sg[1] : 0, ads), z = lerp(H.p[2], sg ? -sg[2] - (GUNS[this.id]?.scope ? 0.02 : 0.16) : 0, ads), rx = H.r[0] * inv, ry = H.r[1] * inv, rz = H.r[2] * inv;
    const w = inv * 0.85 + 0.15, breathe = Math.sin(U.uTime.value * 1.25);
    x += Math.sin(b) * 0.0125 * amt * w + lx * 0.7 * w; y += -Math.abs(Math.cos(b)) * 0.0135 * amt * w + breathe * 0.0022 * w + ly * 0.6 * w + ld * 0.8 - this.air * 0.05 * inv; rz += Math.sin(b) * 0.022 * amt * inv + rl * 0.5 * w; ry += lx * 1.5 * w; rx += -ly * 1.3 * w - this.air * 0.16 * inv + ld * 0.7;
    // Sprint, crouch and slide carry.
    const sp = easeInOut(this.sprint); x += sp * (this.knife ? 0.02 : -0.03); y += sp * -0.028 + Math.abs(Math.sin(b)) * 0.02 * sp; z += sp * 0.03; if (!this.knife) { ry += sp * 0.62; rx += sp * -0.34; rz += sp * 0.1; } rz += Math.sin(b) * 0.05 * sp; x += Math.sin(b) * 0.018 * sp;
    rz += this.crouch * 0.10 * inv + this.slide * 0.24 * inv; x -= this.crouch * 0.012 * inv; y += this.slide * 0.012 * inv;
    // Recoil.
    z += kz * 0.07 * (0.55 + inv * 0.45); rx += kr * 0.085 * (0.35 + inv * 0.65); ry += ky * 0.03; y += kr * 0.006 * inv;
    // Bringing it up, reloading, patching up.
    const eq = 1 - easeOut(sat(s.equip)); y -= eq * 0.24; rx -= eq * 0.9; rz += eq * 0.25;
    const P = this.cur.userData.parts, B = this.cur.userData.base; for (const n in P) { P[n].position.set(...B[n]); P[n].rotation.set(0, 0, 0); P[n].visible = true; }
    let hx = 0, hy = 0, hz = 0, hold = 1, free = 0;   // left hand offset from its rest on the gun
    this.shotT += dt; const st = this.shotT;
    if (P.slide) P.slide.position.z += s.empty ? 0.034 : 0.036 * sat(1 - st / 0.09); if (P.bolt && this.id !== 'longfin') P.bolt.position.z += 0.045 * sat(1 - st / 0.07);
    if (P.pump && st > 0.16 && st < 0.62) { const q = Math.sin(sat((st - 0.16) / 0.46) * Math.PI); P.pump.position.z += q * 0.075; hz += q * 0.075; rx += q * 0.05; }
    if (this.id === 'longfin' && st > 0.3 && st < 1.15) { const q = sat((st - 0.3) / 0.85), up = key(q, [0, 0], [0.2, 1], [0.8, 1], [1, 0]), bk = key(q, [0, 0], [0.2, 0], [0.45, 1], [0.6, 1], [0.82, 0], [1, 0]); P.bolt.rotation.z = up * 1.1; P.bolt.position.z += bk * 0.075; rz += up * 0.16; rx += up * 0.05; x += up * 0.01; }
    if (s.reload > 0 && s.reload < 1) {
      const q = s.reload;
      if (GUNS[this.id].single) { const c = (q % 1), t = key(sat(q * 6), [0, 0], [1, 1]) * key(sat((1 - q) * 6), [0, 0], [1, 1]); rx += 0.16 * t; rz -= 0.5 * t; y -= 0.012 * t; const a = Math.sin(c * Math.PI); hx += -0.02 * t; hy += (-0.10 + a * 0.12) * t; hz += (0.2 + a * 0.02) * t; }
      else {
        const tilt = key(q, [0, 0], [0.18, 1], [0.72, 1], [0.92, 0]), mag = key(q, [0.12, 0], [0.34, 1], [0.42, 1], [0.66, 0]), side = this.id === 'sprat', mouth = this.info.mouth;
        rx += tilt * (mouth ? 0.08 : 0.26); rz += tilt * (side ? -0.5 : mouth ? 0.16 : 0.42); y += tilt * (mouth ? 0.045 : -0.012); x += tilt * (mouth ? 0.05 : -0.035); if (mouth) ry += tilt * 1.02;
        if (mouth) { // it goes in at the front, so the whole thing swings round, and the next one comes up in your hand
          const dip = key(q, [0.05, 0], [0.2, 1], [0.38, 0], [1, 0]), out = key(q, [0, 0.24], [0.44, 0.24], [0.66, 0], [1, 0]); free = key(q, [0.05, 0], [0.16, 1], [0.7, 1], [0.84, 0]); P.mag.position.z -= out; P.mag.position.y -= dip * 0.36; P.mag.visible = q > 0.2; hy -= dip * 0.36 - free * 0.012; hz -= free * (0.2 + out);
        } else if (P.mag) { if (side) P.mag.position.x -= mag * 0.26; else { P.mag.position.y -= mag * 0.24; P.mag.position.z += mag * 0.03; } P.mag.position.y -= side ? mag * 0.1 : 0; P.mag.visible = !(q > 0.34 && q < 0.42); }
        if (mouth) { /* the hand is already on its way */ } else if (this.info.hold === 'long') { const at = side ? [-0.17, 0.02, 0.14] : this.id === 'longfin' ? [0, -0.02, 0.2] : [0, -0.05, 0.19]; const g = key(q, [0.05, 0], [0.16, 1], [0.68, 1], [0.8, 0]); hx += at[0] * g - (side ? mag * 0.22 : 0); hy += at[1] * g - mag * (side ? 0.1 : 0.22); hz += at[2] * g; } else { const g = key(q, [0.05, 0], [0.18, 1], [0.62, 1], [0.74, 0]); hy -= g * 0.06 + mag * 0.2; hx -= g * 0.02; }
        const rk = key(q, [0.74, 0], [0.84, 1], [0.93, 0]); if (P.bolt) { if (this.id === 'longfin') P.bolt.rotation.z = rk * 1.1; P.bolt.position.z += rk * 0.06; } if (P.slide) P.slide.position.z = Math.max(q < 0.84 ? 0.034 : 0, rk * 0.036); rx += rk * 0.05;
      }
    }
    // Knife work.
    this.slash += dt; this.insp += dt; let show = 0;
    if (this.knife && this.slash < 0.46) { const q = this.slash / 0.46, d = this.slashN ? 1 : -1, a = key(q, [0, 0], [0.14, -0.5], [0.42, 1], [0.6, 1], [1, 0]); x += (d > 0 ? -0.20 * a : -0.10 * Math.abs(a)); y += d > 0 ? 0.07 * Math.abs(a) : 0.13 * (1 - q) * Math.sin(q * 6.2) + 0.03; z -= 0.10 * Math.sin(Math.PI * sat(q * 1.6)); rz += d * 1.15 * a; ry += d * 0.75 * a; rx -= 0.55 * Math.sin(Math.PI * sat(q * 1.5)); show = q < 0.62 ? 1 : 0; }
    if (this.insp < 3.4) { const q = this.insp / 3.4, i = key(q, [0, 0], [0.12, 1], [0.88, 1], [1, 0]); x -= i * (this.knife ? 0.13 : 0.10); y += i * (this.knife ? 0.045 : 0.06); z += i * 0.02; ry += i * (this.knife ? Math.sin(q * 9) * 0.9 : 0.95 + Math.sin(q * 7) * 0.35); rz += i * (this.knife ? 0.2 : -0.35 + Math.sin(q * 6) * 0.35); if (this.knife) rx += i * Math.sin(q * 7) * 0.25; hold = this.knife ? 1 : 1 - i; }
    // Using an item: gun drops away and the item comes up.
    const use = s.use || null; this.busy = damp(this.busy, use || s.throwT > 0 ? 1 : 0, 13, dt); y -= this.busy * 0.27; rx -= this.busy * 0.5;
    this.gunG.position.set(x, y, z); this.gunG.rotation.set(rx, ry, rz, 'YXZ');
    for (const n in this.items) this.items[n].visible = false;
    const L = this.info.hold === 'long' ? this.left : this.leftF, pt = this.info.fore; this.left.visible = this.leftF.visible = false;
    if (this.busy > 0.04 && (use || s.throwT > 0)) {
      const n = use ? use.id : s.throwId, m = this.items[n] || this.items.wrap, q = use ? use.t : 0, up = this.busy; m.visible = true; const th = use ? 0 : sat(1 - s.throwT / 0.34);
      this.item.position.set(-0.03 + (use ? Math.sin(q * 20) * 0.008 : 0.10), lerp(-0.42, -0.13, up) + th * 0.12, -0.44 - th * 0.22); this.item.rotation.set(0.35, use ? 0.4 + q * 1.2 : 0.3, 0.1); this.item.scale.setScalar(0.3 + 0.22 * Math.min(1, innerWidth / innerHeight));   // smaller on a phone held upright
      this.left.visible = true; this.left.position.set(this.item.position.x - 0.01, this.item.position.y + 0.016, this.item.position.z); this.left.rotation.set(0.1, 0, use ? Math.sin(q * 20) * 0.12 : 0);
    } else if (pt) {
      L.visible = true; this.gunG.updateMatrix(); const v = this.v || (this.v = new THREE.Vector3()), r = this.info.foreRot || [0, 0, 0];
      v.set(pt[0] + hx, pt[1] + hy, pt[2] + hz).applyMatrix4(this.gunG.matrix); if (hold < 1) v.lerp(new THREE.Vector3(-0.14, -0.34, -0.2), 1 - hold);
      const at = 1 - free; L.position.copy(v); L.rotation.set(rx * at + r[0] + free * 0.1, ry * at + r[1] - free * 0.3, rz * at + r[2], 'YXZ');
    }
    // Flash and world points.
    const f = this.fl, lit = sat(1 - st / 0.055); f.visible = lit > 0 && !this.knife && !s.scoped; this.gunG.updateMatrix(); const mz = this.info.muzzle; f.position.set(mz[0], mz[1], mz[2] - 0.03).applyMatrix4(this.gunG.matrix); f.scale.setScalar(({ grouper: 0.95, longfin: 0.85, minnow: 0.5, mako: 1.15 }[this.id] || 0.6) * (0.8 + 0.4 * lit)); f.material.uniforms.k.value = lit;
    this.sway.updateWorldMatrix(true, false); this.gunG.updateWorldMatrix(false, true); this.muzzle.set(...mz).applyMatrix4(this.gunG.matrixWorld); if (this.info.eject) this.eject.set(...this.info.eject).applyMatrix4(this.gunG.matrixWorld);
    this.#ribbon(show, dt, s.blade || this.cur.matrixWorld);
  }

  // m: where the blade is. In third person that is in your diver's hand.
  #ribbon(on, dt, m) {
    const h = this.hist; if (!this.knife) { this.trail.visible = false; return; }
    for (const p of h) p.t += dt; while (h.length && h[h.length - 1].t > 0.24) h.pop();
    if (m !== this.from) { this.from = m; h.length = 0; } if (on) { const len = this.id === 'shucker' ? 0.17 : 0.25; h.unshift({ a: new THREE.Vector3(0, 0, -0.06).applyMatrix4(m), b: new THREE.Vector3(0, 0.02, -len).applyMatrix4(m), t: 0 }); if (h.length > this.tn) h.pop(); }
    this.trail.visible = h.length > 1; if (h.length < 2) return;
    for (let i = 0; i < this.tn; i++) { const p = h[Math.min(i, h.length - 1)]; p.a.toArray(this.tp, i * 6); p.b.toArray(this.tp, i * 6 + 3); const u = sat(p.t / 0.24); this.ta[i * 4] = u; this.ta[i * 4 + 1] = 0; this.ta[i * 4 + 2] = u; this.ta[i * 4 + 3] = 1; }
    const g = this.trail.geometry; g.attributes.position.needsUpdate = g.attributes.uv.needsUpdate = true; const q = this.trailM.uniforms, [ca, cb] = STREAK[this.id] || FAINT; q.rb.value = this.id === 'rainbow' ? 1 : 0; q.ca.value.fromArray(ca); q.cb.value.fromArray(cb); q.k.value = 1;
  }
}
