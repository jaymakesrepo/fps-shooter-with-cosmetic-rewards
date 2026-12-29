// What you hold: gun or knife, gloved hands, and all the movement that sells their weight.
// Everything hangs off the camera at a third of real size, so it never pokes through walls.
import * as THREE from 'three';
import { GUNS, ITEM_IDS, SUIT, suitOf, TIERS } from './data.js';
import { coat, gun, keyOf, KNIVES, prop } from './guns.js';
import { ball, Kit, lathe, LOOK, rbox, ring, tube, xf } from './kit.js';
import { material, U } from './materials.js';
import { coil, gloves } from './octo.js';
import { clamp, damp, easeInOut, easeOut, lerp, sat } from './util.js';

const S = 0.34;
const PLAIN = { glove: { color: 0x9c2003, rough: 0.46, look: LOOK.rubber }, seam: { color: 0x5a1002, rough: 0.55, look: LOOK.rubber }, cloth: { color: 0x7a4206, rough: 0.85, look: LOOK.rubber } };
const KNIT = { color: 0xcfc4a4, rough: 0.95, look: LOOK.rubber }, BRASS = { color: 0xd9a548, metal: 1, rough: 0.24 };
let GLOVE = PLAIN.glove, SEAM = PLAIN.seam, CLOTH = PLAIN.cloth, SEAL = BRASS, CUFF = KNIT, SKIN = '';   // what the hands being built are wearing
// The hands of a suit: gloves and sleeves in its colours, with the finish itself round the wrist.
const suited = (finish) => { const dim = (hex, m) => { const f = (v) => Math.round(255 * Math.min(1, (((hex >> v) & 255) / 255) ** 2.2 * m)); return (f(16) << 16) | (f(8) << 8) | f(0); }, [cloth, hand] = SUIT[finish], { shell, trim } = coat(finish); return { glove: { color: dim(hand, 1), rough: 0.46, look: LOOK.rubber }, seam: { ...trim }, cloth: { color: dim(cloth, 0.95), rough: 0.85, look: LOOK.rubber }, seal: shell, cuff: shell }; };
// The streak a blade leaves in the air, from the back edge to the point.
const STREAK = { gilt: [[1.3, 0.52, 0.05], [1.6, 1.2, 0.5]], cutlass: [[0.5, 0.36, 0.62], [1.15, 1.05, 1.25]], icicle: [[0.04, 0.34, 0.95], [0.8, 1.3, 1.6]], branch: [[1.1, 0.14, 0.2], [1.7, 0.72, 0.42]], breaker: [[0.0, 0.5, 0.56], [0.95, 1.6, 1.3]], lure: [[0.42, 0.08, 1.2], [0.08, 1.2, 1.5]] }, FAINT = [[0.19, 0.26, 0.28], [0.19, 0.26, 0.28]];

const finger = (K, pts, r) => { const o = GLOVE; K.add(tube(pts, (t) => r * (1.04 - 0.16 * t), 14, 9), null, o); K.add(ball(r * 0.88, 9, 7), xf(...pts[pts.length - 1]), o); K.add(ball(r * 1.05, 9, 7), xf(...pts[0]), o); };
// Gauntlet, wrist seal and sleeve running from the wrist back to the elbow.
function arm(K, wrist, elbow, left = false) {
  const a = new THREE.Vector3(...wrist), b = new THREE.Vector3(...elbow), d = b.clone().sub(a), L = d.length(), m = new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1));
  K.push(m);
  K.add(lathe([[0.024, -0.035], [0.029, -0.01], [0.0315, 0.02], [0.036, 0.055], [0.0415, 0.088], [0.044, 0.094], [0.0415, 0.099], [0.036, 0.097]], 20), null, GLOVE);
  for (const y of [0.062, 0.073]) K.add(ring(0.0385 + (y - 0.062) * 0.35, 0.0022, 22, 6), xf(0, y, 0, Math.PI / 2, 0, 0), SEAM);
  K.add(lathe([[0.035, 0.09], [0.038, 0.098], [0.0375, 0.125], [0.039, 0.133]], 18), null, CUFF); K.add(ring(0.0415, 0.0062, 26, 9), xf(0, 0.138, 0, Math.PI / 2, 0, 0), SEAL); for (let i = 0; i < 6; i++) K.add(ball(0.0042, 7, 5), xf(Math.cos(i * 1.047) * 0.0475, 0.138, Math.sin(i * 1.047) * 0.0475), SEAL);
  K.add(lathe([[0.039, 0.142], [0.047, 0.152], [0.0455, 0.175], [0.051, 0.2], [0.0495, 0.23], [0.057, 0.26], [0.056, L]], 18), null, CLOTH);
  if (SKIN) coil(K, SKIN, (y) => (y < 0.09 ? lerp(0.031, 0.044, sat(y / 0.09)) : lerp(0.046, 0.057, sat((y - 0.12) / 0.14))), L - 0.01, 0.022, left ? -2.6 : 2.6, left ? 0.9 : 2.2);
  K.pop();
}
// Right hand closed round an upright grip, first finger on the trigger.
function fist(K, trig) {
  const lean = (y) => -y * 0.3;
  K.add(rbox(0.026, 0.078, 0.062, 0.0125, 3), xf(0.0245, -0.026, 0.021, 0.3, -0.22, 0.03), GLOVE); K.add(rbox(0.05, 0.05, 0.03, 0.0135, 3), xf(0.004, -0.006, 0.043, 0.3, 0, 0), GLOVE); K.add(rbox(0.045, 0.07, 0.03, 0.0135, 3), xf(0.009, -0.04, 0.052, 0.35, -0.12, 0), GLOVE);
  [-0.017, -0.0405, -0.063].forEach((y, i) => { const z = lean(y), r = [0.0128, 0.0126, 0.0114][i]; finger(K, [[0.033, y + 0.004, 0.008 + z], [0.036, y, -0.02 + z], [0.026, y - 0.002, -0.043 + z], [0.004, y - 0.003, -0.05 + z], [-0.018, y - 0.003, -0.043 + z], [-0.0275, y - 0.002, -0.022 + z], [-0.0245, y - 0.001, -0.004 + z]], r); });
  if (trig) finger(K, [[0.032, 0.006, 0.006], [0.036, 0.011, -0.022], [0.031, 0.011, -0.044], [0.016, 0.008, -0.056], [0.002, 0.006, -0.055]], 0.0118); else finger(K, [[0.032, 0.006, 0.002], [0.035, 0.005, -0.024], [0.024, 0.003, -0.047], [0.002, 0.002, -0.053], [-0.018, 0.002, -0.046], [-0.0265, 0.003, -0.026], [-0.024, 0.003, -0.006]], 0.0124);
  finger(K, trig ? [[0.01, 0.018, 0.04], [-0.012, 0.024, 0.028], [-0.027, 0.02, 0.004], [-0.0295, 0.015, -0.024], [-0.027, 0.012, -0.043]] : [[0.008, 0.016, 0.04], [-0.014, 0.022, 0.024], [-0.028, 0.012, 0.0], [-0.03, -0.004, -0.024], [-0.022, -0.012, -0.044]], 0.0132);
}
// Left hand cupped under a fore-end lying along the barrel.
function cup(K) {
  K.add(rbox(0.05, 0.024, 0.086, 0.0115, 3), xf(-0.008, -0.036, 0.004, 0, 0, -0.34), GLOVE); K.add(rbox(0.04, 0.036, 0.05, 0.015, 3), xf(-0.022, -0.045, 0.04, 0.3, 0.25, -0.4), GLOVE);
  [-0.036, -0.0125, 0.0115, 0.034].forEach((z, i) => finger(K, [[0.004, -0.036, z], [0.024, -0.034, z - 0.002], [0.0375, -0.016, z - 0.003], [0.0365, 0.006, z - 0.003], [0.026, 0.021, z - 0.002]], [0.0116, 0.0122, 0.0122, 0.011][i]));
  finger(K, [[-0.03, -0.036, 0.036], [-0.04, -0.018, 0.016], [-0.0385, 0.004, -0.008], [-0.03, 0.016, -0.03]], 0.0126);
}

class Spring { // damped spring; one number
  constructor(k = 170, c = 17) { this.k = k; this.c = c; this.x = 0; this.v = 0; }
  step(dt, to = 0) { const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; for (let i = 0; i < n; i++) { this.v += (-this.k * (this.x - to) - this.c * this.v) * h; this.x += this.v * h; } return this.x; }
}
const key = (t, ...pts) => { for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, b] = [pts[i - 1], pts[i]]; return lerp(a[1], b[1], easeInOut(sat((t - a[0]) / (b[0] - a[0] || 1)))); } return pts[pts.length - 1][1]; };

// Where each kind sits when held at the hip.
const HOLD = {
  minnow: { p: [0.115, -0.125, -0.36], r: [0.02, 0.05, 0] }, sprat: { p: [0.125, -0.150, -0.34], r: [0.01, 0.045, -0.02] }, marlin: { p: [0.128, -0.158, -0.31], r: [0.01, 0.04, 0] },
  grouper: { p: [0.128, -0.166, -0.29], r: [0.015, 0.045, 0] }, longfin: { p: [0.128, -0.176, -0.31], r: [0.01, 0.035, 0] }, knife: { p: [0.155, -0.125, -0.40], r: [0.12, 0.28, -0.12] },
};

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

  // Gloves and sleeves for a skin: right hand on a grip, right round a knife, left under a fore-end, left round a pistol.
  dress(skin) {
    if (this.skin === skin) return; this.skin = skin; if (!this.wardrobe.has(skin)) {
      const s = suitOf(skin), c = s ? suited(s) : skin ? gloves(skin) : PLAIN; GLOVE = c.glove; SEAM = c.seam; CLOTH = c.cloth; SEAL = c.seal || BRASS; CUFF = c.cuff || KNIT; SKIN = s ? '' : skin; const mk = (f) => { const K = new Kit(); f(K); const m = new THREE.Mesh(K.geometry(), material('view')); m.receiveShadow = true; m.frustumCulled = false; m.visible = false; return m; };
      this.wardrobe.set(skin, { right: mk((K) => { fist(K, true); arm(K, [0.018, -0.028, 0.07], [0.06, -0.17, 0.44]); }), rightK: mk((K) => { fist(K, false); arm(K, [0.018, -0.028, 0.07], [0.05, -0.12, 0.46]); }), left: mk((K) => { cup(K); arm(K, [-0.032, -0.056, 0.058], [-0.17, -0.25, 0.36], true); }), leftF: mk((K) => { K.push(xf(0, 0, 0, 0, 0, 0, -1.09, 1.09, 1.09)); fist(K, false); K.pop(); arm(K, [-0.02, -0.03, 0.076], [-0.11, -0.2, 0.42], true); }) });
    }
    const w = this.wardrobe.get(skin); for (const k of ['right', 'rightK', 'left', 'leftF']) { const old = this[k], on = old?.visible; old?.removeFromParent(); this[k] = w[k]; w[k].visible = !!on; if (old) { w[k].position.copy(old.position); w[k].rotation.copy(old.rotation); } } this.gunG.add(this.right, this.rightK); this.sway.add(this.left, this.leftF);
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
      const o = gun(id, finish), G = new THREE.Group(), C = new THREE.Color(TIERS[tier].hex); G.userData = { info: o.info, parts: {}, base: {} };
      for (const [name, d] of o.parts) { // bake the grade colour into the tag band
        const c = d.c.slice(); for (let i = 0; i < d.m.length; i += 4) if (d.m[i + 3] > 60) { c[i] = C.r * 255; c[i + 1] = C.g * 255; c[i + 2] = C.b * 255; }
        const m = new THREE.Mesh(Kit.toGeometry({ ...d, c }), material('view')); m.receiveShadow = true; m.frustumCulled = false; const b = (name === 'bolt' || name === 'pump') && o.info[name] ? o.info[name] : [0, 0, 0]; m.position.set(...b); G.userData.base[name] = b; G.userData.parts[name] = m; G.add(m);
      }
      this.models.set(k, G);
    }
    return this.models.get(k);
  }

  // Have a weapon ready in every grade, so that picking it up does not hold up the picture.
  warm(id, finish) { for (let i = 0; i < TIERS.length; i++) this.#model(id, finish, i); }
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
    let hx = 0, hy = 0, hz = 0, hold = 1;   // left hand offset from its rest on the gun
    this.shotT += dt; const st = this.shotT;
    if (P.slide) P.slide.position.z += s.empty ? 0.034 : 0.036 * sat(1 - st / 0.09); if (P.bolt && this.id !== 'longfin') P.bolt.position.z += 0.045 * sat(1 - st / 0.07);
    if (P.pump && st > 0.16 && st < 0.62) { const q = Math.sin(sat((st - 0.16) / 0.46) * Math.PI); P.pump.position.z += q * 0.075; hz += q * 0.075; rx += q * 0.05; }
    if (this.id === 'longfin' && st > 0.3 && st < 1.15) { const q = sat((st - 0.3) / 0.85), up = key(q, [0, 0], [0.2, 1], [0.8, 1], [1, 0]), bk = key(q, [0, 0], [0.2, 0], [0.45, 1], [0.6, 1], [0.82, 0], [1, 0]); P.bolt.rotation.z = up * 1.1; P.bolt.position.z += bk * 0.075; rz += up * 0.16; rx += up * 0.05; x += up * 0.01; }
    if (s.reload > 0 && s.reload < 1) {
      const q = s.reload;
      if (GUNS[this.id].single) { const c = (q % 1), t = key(sat(q * 6), [0, 0], [1, 1]) * key(sat((1 - q) * 6), [0, 0], [1, 1]); rx += 0.16 * t; rz -= 0.5 * t; y -= 0.012 * t; const a = Math.sin(c * Math.PI); hx += -0.02 * t; hy += (-0.10 + a * 0.12) * t; hz += (0.2 + a * 0.02) * t; }
      else {
        const tilt = key(q, [0, 0], [0.18, 1], [0.72, 1], [0.92, 0]), mag = key(q, [0.12, 0], [0.34, 1], [0.42, 1], [0.66, 0]), side = this.id === 'sprat';
        rx += tilt * 0.26; rz += tilt * (side ? -0.5 : 0.42); y += tilt * -0.012; x += tilt * -0.035;
        if (P.mag) { if (side) P.mag.position.x -= mag * 0.26; else { P.mag.position.y -= mag * 0.24; P.mag.position.z += mag * 0.03; } P.mag.position.y -= side ? mag * 0.1 : 0; P.mag.visible = !(q > 0.34 && q < 0.42); }
        if (this.info.hold === 'long') { const at = side ? [-0.17, 0.02, 0.14] : this.id === 'longfin' ? [0, -0.02, 0.2] : [0, -0.05, 0.19]; const g = key(q, [0.05, 0], [0.16, 1], [0.68, 1], [0.8, 0]); hx += at[0] * g - (side ? mag * 0.22 : 0); hy += at[1] * g - mag * (side ? 0.1 : 0.22); hz += at[2] * g; } else { const g = key(q, [0.05, 0], [0.18, 1], [0.62, 1], [0.74, 0]); hy -= g * 0.06 + mag * 0.2; hx -= g * 0.02; }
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
      L.position.copy(v); L.rotation.set(rx + r[0], ry + r[1], rz + r[2], 'YXZ');
    }
    // Flash and world points.
    const f = this.fl, lit = sat(1 - st / 0.055); f.visible = lit > 0 && !this.knife && !s.scoped; this.gunG.updateMatrix(); const mz = this.info.muzzle; f.position.set(mz[0], mz[1], mz[2] - 0.03).applyMatrix4(this.gunG.matrix); f.scale.setScalar((this.id === 'grouper' ? 0.95 : this.id === 'longfin' ? 0.85 : this.id === 'minnow' ? 0.5 : 0.6) * (0.8 + 0.4 * lit)); f.material.uniforms.k.value = lit;
    this.sway.updateWorldMatrix(true, false); this.gunG.updateWorldMatrix(false, true); this.muzzle.set(...mz).applyMatrix4(this.gunG.matrixWorld); if (this.info.eject) this.eject.set(...this.info.eject).applyMatrix4(this.gunG.matrixWorld);
    this.#ribbon(show, dt);
  }

  #ribbon(on, dt) {
    const h = this.hist; if (!this.knife) { this.trail.visible = false; return; }
    for (const p of h) p.t += dt; while (h.length && h[h.length - 1].t > 0.24) h.pop();
    if (on) { const m = this.cur.matrixWorld, len = this.id === 'shucker' ? 0.17 : 0.25; h.unshift({ a: new THREE.Vector3(0, 0, -0.06).applyMatrix4(m), b: new THREE.Vector3(0, 0.02, -len).applyMatrix4(m), t: 0 }); if (h.length > this.tn) h.pop(); }
    this.trail.visible = h.length > 1; if (h.length < 2) return;
    for (let i = 0; i < this.tn; i++) { const p = h[Math.min(i, h.length - 1)]; p.a.toArray(this.tp, i * 6); p.b.toArray(this.tp, i * 6 + 3); const u = sat(p.t / 0.24); this.ta[i * 4] = u; this.ta[i * 4 + 1] = 0; this.ta[i * 4 + 2] = u; this.ta[i * 4 + 3] = 1; }
    const g = this.trail.geometry; g.attributes.position.needsUpdate = g.attributes.uv.needsUpdate = true; const q = this.trailM.uniforms, [ca, cb] = STREAK[this.id] || FAINT; q.rb.value = this.id === 'rainbow' ? 1 : 0; q.ca.value.fromArray(ca); q.cb.value.fromArray(cb); q.k.value = 1;
  }
}
