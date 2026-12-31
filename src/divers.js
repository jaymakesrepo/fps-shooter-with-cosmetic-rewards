// The other divers: brass-helmeted figures drawn as shared rigid parts, posed every frame.
import * as THREE from 'three';
import { DREDGER } from './boss.js';
import { ARMS, BOSS, HEALS, KNIFE, personOf, SUIT, suitOf, SUITS, TIERS, YOU } from './data.js';
import { coat, gunGeometry, keyOf, prop } from './guns.js';
import { ball, cyl, Kit, lathe, LOOK, pill, rbox, ring, tube, xf } from './kit.js';
import { material } from './materials.js';
import { crowd, GONE, Layout, opening, round } from './sight.js';
import { MOVES } from './moves.js';
import { KIND, Octo } from './octo.js';
import * as PEOPLE from './people.js';
import { Person } from './person.js';
import { clamp, damp, dampAng, angDiff, easeInOut, lerp, sat, smooth, TAU } from './util.js';

const MAX = 24;
const BRASS = { color: 0xd9a548, metal: 1, rough: 0.24 }, DARK = { color: 0x0e1112, metal: 0.4, rough: 0.5 }, LEAD = { color: 0x3a4044, metal: 0.8, rough: 0.5 }, GLASS = { color: 0x061a20, rough: 0.04, look: LOOK.glass };
const A = { tint: 1, rough: 0.24, metal: 0.15 }, B = { tint: 2, rough: 0.86, look: LOOK.rubber }, G = { color: 0x9c2003, rough: 0.5, look: LOOK.rubber }, G2 = { color: 0x9a9a9a, tint: 1, rough: 0.5, look: LOOK.rubber };
const PAINT = A, FIT = BRASS;
// A sleeve with folds, hanging down from its joint.
const sleeve = (L, r0, r1, n = 4) => { const p = []; for (let i = 0; i <= n * 4; i++) { const t = i / (n * 4); p.push([lerp(r0, r1, t) * (1 + 0.075 * Math.cos(t * n * TAU)), -L * t]); } p.reverse(); return lathe([[0.001, -L - r1 * 0.5], ...p, [r0 * 0.7, r0 * 0.6], [0.001, r0 * 0.8]], 14); };

const PARTS = {
  helmet(K, A = PAINT, BRASS = FIT) {
    K.push(xf(0, 0.19, 0)); K.add(ball(0.222, 26, 18), xf(0, 0, 0, 0, 0, 0, 1, 1.03, 1), A);
    K.add(ball(0.17, 22, 14), xf(0, -0.004, -0.085, 0, 0, 0, 1, 1, 0.9), GLASS); K.add(ring(0.163, 0.022, 30, 9), xf(0, -0.004, -0.142, 0.03, 0, 0), BRASS); K.add(ring(0.176, 0.014, 30, 7), xf(0, -0.004, -0.115), DARK);
    for (const s of [1, -1]) { K.add(ring(0.07, 0.014, 20, 7), xf(s * 0.207, 0.02, 0.025, 0, Math.PI / 2, 0), BRASS); K.add(ball(0.066, 12, 8), xf(s * 0.196, 0.02, 0.025, 0, 0, 0, 0.35, 1, 1), GLASS); }
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; K.add(ball(0.0095, 6, 5), xf(Math.cos(a) * 0.163, Math.sin(a) * 0.163 - 0.004, -0.165), BRASS); }
    K.add(cyl(0.05, 0.036, 0.05, 14), xf(0, 0.235, 0.01), BRASS); K.add(ring(0.032, 0.01, 14, 6), xf(0, 0.28, 0.01), BRASS); K.add(tube([[0.03, 0.09, 0.2], [0.09, 0.02, 0.28], [0.1, -0.12, 0.28], [0.07, -0.26, 0.24]], 0.02, 14, 7), null, DARK);
    K.add(cyl(0.036, 0.046, 0.07, 14), xf(-0.165, 0.165, -0.07, -Math.PI / 2, 0, 0), BRASS); K.add(cyl(0.038, 0.038, 0.012, 14), xf(-0.165, 0.165, -0.108, -Math.PI / 2, 0, 0), { color: 0xffe6a8, glow: 0.72 });
    K.pop(); K.add(lathe([[0.215, -0.055], [0.225, -0.03], [0.2, 0.0], [0.19, 0.03], [0.17, 0.035]], 26), null, BRASS); for (let i = 0; i < 8; i++) K.add(ball(0.014, 7, 5), xf(Math.cos(i * 0.785 + 0.4) * 0.212, -0.028, Math.sin(i * 0.785 + 0.4) * 0.212), BRASS);
  },
  torso(K, A = PAINT, BRASS = FIT) { // origin at the waist
    K.add(lathe([[0.16, -0.04], [0.185, 0.02], [0.18, 0.08], [0.205, 0.14], [0.2, 0.2], [0.222, 0.27], [0.225, 0.36], [0.2, 0.43], [0.14, 0.47], [0.001, 0.47]], 20), xf(0, 0, 0, 0, 0, 0, 1.06, 1, 0.78), B);
    K.add(lathe([[0.232, 0.0], [0.236, 0.03], [0.2, 0.1], [0.14, 0.135]], 22), xf(0, 0.345, 0, 0, 0, 0, 1.04, 1, 0.86), A); K.add(ring(0.232, 0.014, 26, 6), xf(0, 0.35, 0, Math.PI / 2, 0, 0, 1.04, 0.86, 1), BRASS);
    K.add(rbox(0.1, 0.08, 0.03, 0.012, 2), xf(0, 0.25, -0.165), BRASS); K.add(cyl(0.028, 0.028, 0.02, 14), xf(0, 0.25, -0.185, Math.PI / 2, 0, 0), { color: 0xe8e2d0, rough: 0.3 });
    for (const s of [1, -1]) { K.add(rbox(0.045, 0.36, 0.02, 0.006, 1), xf(s * 0.105, 0.19, -0.162, -0.05, 0, s * 0.06), DARK); }
    K.add(lathe([[0.19, -0.035], [0.2, -0.02], [0.2, 0.03], [0.19, 0.045]], 20), xf(0, 0, 0, 0, 0, 0, 1.06, 1, 0.82), DARK); for (let i = 0; i < 6; i++) { const a = -0.9 + i * 0.36 - Math.PI / 2; K.add(rbox(0.055, 0.075, 0.045, 0.01, 1), xf(Math.cos(a) * 0.215, 0.0, Math.sin(a) * 0.172, 0, -a - Math.PI / 2, 0), LEAD); } K.add(rbox(0.07, 0.06, 0.03, 0.008, 2), xf(0, 0.005, -0.18), BRASS);
    K.add(pill(0.082, 0.27, 16), xf(0, 0.2, 0.225), { ...A, rough: 0.3 }); for (const y of [0.1, 0.3]) K.add(ring(0.086, 0.012, 20, 6), xf(0, y, 0.225, Math.PI / 2, 0, 0), BRASS); K.add(cyl(0.03, 0.03, 0.06, 10), xf(0, 0.44, 0.225), BRASS); K.add(cyl(0.012, 0.012, 0.1, 8), xf(0, 0.455, 0.225, 0, 0, Math.PI / 2), BRASS);
  },
  pole(K) { K.add(cyl(0.007, 0.007, 0.72, 6), xf(0.105, 0.62, 0.24, -0.12, 0, -0.03), BRASS); },
  // A person has no bottle to fix it to, so theirs stands in a holder at the shoulder and leans out past the head.
  mast(K) { K.push(xf(0.1, 0.2, 0.125, 0.1, 0, -0.3)); K.add(cyl(0.007, 0.007, 0.74, 6), xf(0, 0.37, 0), BRASS); K.add(cyl(0.016, 0.014, 0.13, 10), xf(0, 0.05, 0), DARK); for (const y of [0, 0.1]) K.add(ring(0.0155, 0.004, 12, 5), xf(0, y, 0, Math.PI / 2, 0, 0), BRASS); K.pop(); },
  flag(K) { const g = new THREE.PlaneGeometry(0.34, 0.22, 6, 2); g.translate(0.17, 0, 0); K.add(g, null, { tint: 1, rough: 0.85 }); const h = g.clone(); h.scale(1, 1, -1); const q = h.index.array; for (let i = 0; i < q.length; i += 3) { const t = q[i]; q[i] = q[i + 1]; q[i + 1] = t; } K.add(h, null, { tint: 1, rough: 0.85 }); const s = new THREE.BoxGeometry(0.11, 0.224, 0.004); K.add(s, xf(0.17, 0, 0), { tint: 2, rough: 0.85 }); },
  hips(K) { K.add(ball(0.185, 18, 12), xf(0, -0.03, 0, 0, 0, 0, 1, 0.8, 0.82), B); },
  uarm(K) { K.add(ball(0.098, 14, 10), xf(0, -0.01, 0), B); K.add(sleeve(0.29, 0.086, 0.07, 4), null, B); K.add(ring(0.092, 0.011, 18, 6), xf(0, -0.055, 0, Math.PI / 2, 0, 0), A); },
  farm(K) { K.add(sleeve(0.23, 0.074, 0.058, 3), null, B); K.add(cyl(0.056, 0.062, 0.06, 16), xf(0, -0.225, 0), { color: 0xd8cca8, rough: 0.95 }); K.add(ring(0.06, 0.013, 20, 7), xf(0, -0.195, 0, Math.PI / 2, 0, 0), BRASS); },
  glove(K) { K.add(lathe([[0.05, 0.05], [0.058, 0.055], [0.05, 0.02], [0.04, -0.02]].reverse(), 14), null, G); K.add(rbox(0.085, 0.1, 0.07, 0.028, 3), xf(0, -0.055, -0.004), G); for (let i = 0; i < 3; i++) K.add(pill(0.02, 0.05, 8), xf(-0.028 + i * 0.028, -0.085, -0.036, 0.3, 0, 0), G); K.add(pill(0.021, 0.045, 8), xf(0.045, -0.045, -0.03, 0.5, 0, 0.35), G); },
  glove2(K) { K.add(lathe([[0.05, 0.05], [0.058, 0.055], [0.05, 0.02], [0.04, -0.02]].reverse(), 14), null, G2); K.add(rbox(0.085, 0.1, 0.07, 0.028, 3), xf(0, -0.055, -0.004), G2); for (let i = 0; i < 3; i++) K.add(pill(0.02, 0.05, 8), xf(-0.028 + i * 0.028, -0.085, -0.036, 0.3, 0, 0), G2); K.add(pill(0.021, 0.045, 8), xf(0.045, -0.045, -0.03, 0.5, 0, 0.35), G2); },
  thigh(K) { K.add(ball(0.112, 14, 10), null, B); K.add(sleeve(0.42, 0.112, 0.088, 5), null, B); },
  shin(K) { K.add(ball(0.092, 14, 9), null, B); K.add(sleeve(0.36, 0.09, 0.072, 4), null, B); K.add(rbox(0.12, 0.13, 0.05, 0.02, 2), xf(0, -0.02, -0.072), DARK); K.add(ring(0.08, 0.015, 20, 7), xf(0, -0.33, 0, Math.PI / 2, 0, 0), BRASS); },
  boot(K) { K.add(cyl(0.088, 0.078, 0.12, 16), xf(0, 0.0, 0.0), DARK); K.add(rbox(0.155, 0.1, 0.29, 0.045, 3), xf(0, -0.055, -0.05), { color: 0x2a1408, rough: 0.55, look: LOOK.rubber }); K.add(rbox(0.158, 0.07, 0.1, 0.032, 3), xf(0, -0.066, -0.15), BRASS); K.add(rbox(0.17, 0.036, 0.32, 0.012, 2), xf(0, -0.104, -0.05), LEAD); K.add(rbox(0.162, 0.022, 0.035, 0.006, 1), xf(0, -0.01, -0.06), BRASS); },
};
// The parts that take the finish of a suit.
const dressed = (part, finish) => { const k = `${part}*${finish}`; if (!shapes[k]) { const K = new Kit(), c = finish !== BOSS.skin && coat(finish); if (c) PARTS[part](K, c.shell, c.trim); else DREDGER[part](K); shapes[k] = K.geometry(); } return shapes[k]; };
const N_PER = { helmet: 1, torso: 1, pole: 1, mast: 1, flag: 1, hips: 1, uarm: 2, farm: 2, glove: 2, glove2: 2, thigh: 2, shin: 2, boot: 2 };
const UA = 0.29, FA = 0.27, TH = 0.42, SH = 0.40, LEGS = [TH, SH], THEIRS = [PEOPLE.TH, PEOPLE.SH];   // THEIRS: people's, who stand straighter
// Which bone of a person goes where each part of a brass diver would.
const AS = { hips: ['hips'], torso: ['chest'], helmet: ['head'], uarm: ['uarm0', 'uarm1'], farm: ['farm0', 'farm1'], glove: ['hand0', 'hand1'], thigh: ['thigh0', 'thigh1'], shin: ['shin0', 'shin1'], boot: ['foot0', 'foot1'] }; for (const k in AS) AS[k] = AS[k].map((b) => PEOPLE.BONE[b]);
const WHITE = [1, 1, 1], FIST = [-0.012, -0.086, 0];   // the middle of a person's closed hand, from the wrist

const SWEEP = (d) => sat((0.42 - d.slashT) / 0.26);   // how far across a knife has come
const REACH = 1.9, BELL = 4.2;   // how far somebody reaches from their middle, and a bell from its foot
const v = () => new THREE.Vector3(), a1 = v(), a2 = v(), a3 = v(), X = v(), Y = v(), Z = v(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), M3 = new THREE.Matrix4(), MB = new THREE.Matrix4(), MC = new THREE.Matrix4(), MG = new THREE.Matrix4(), MK = new THREE.Matrix4(), ML = new THREE.Matrix4(), ML2 = new THREE.Matrix4(), E = new THREE.Euler(), QQ = new THREE.Quaternion(), P = v(), ONE = new THREE.Vector3(1, 1, 1), BIG = new THREE.Vector3(1.18, 1.18, 1.18), HUGE = new THREE.Vector3(1.6, 1.6, 1.6), joint = v();
// Matrix with its -Y axis running from a to b and -Z leaning toward `front`.
function seg(a, b, front, out) {
  Y.subVectors(a, b).normalize(); Z.copy(front).negate(); X.crossVectors(Y, Z); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); Z.crossVectors(X, Y);
  return out.makeBasis(X, Y, Z).setPosition(a);
}
// Two bones reaching from a toward b, bending toward pole.
function bend(a, b, l1, l2, pole) {
  a1.subVectors(b, a); let d = a1.length(); const max = (l1 + l2) * 0.999; if (d > max) { b.copy(a).addScaledVector(a1, max / d); a1.subVectors(b, a); d = max; } if (d < 0.05) d = 0.05;
  a1.divideScalar(d); a2.copy(pole).addScaledVector(a1, -pole.dot(a1)); if (a2.lengthSq() < 1e-6) a2.set(0, 0, 1); a2.normalize();
  const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  return joint.copy(a).addScaledVector(a1, l1 * c).addScaledVector(a2, l1 * Math.sqrt(1 - c * c));
}

// The shapes are built once and shared by every set of divers; each set has its own list of places and colours.
const shapes = {}, share = (g) => { const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); return o; };

// max: the most divers at once. fine: how closely people are cut, 1 for close up.
export class Divers {
  constructor(scene, max = MAX, fine = 0.55) {
    this.max = max; this.fine = fine; this.all = []; this.lay = new Layout(); this.k = 0; this.people = new Map(); this.who = null; this.scene = scene; this.mesh = {}; this.more = new Map(); this.guns = new Map(); this.st = new Map(); this.head = v(); this.muzzle = v(); this.blade = new THREE.Matrix4();   // muzzle, blade: where yours are, for when you can see yourself
   
    const lin = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]; this.octo = new Map(); this.plain = SUITS.length + 1; const glove = (h) => lin(h).map((c) => c * c * 1.7); this.hands = { ...Object.fromEntries(Object.entries(KIND).map(([id, k]) => [id, glove(k.hand)])), ...Object.fromEntries(Object.entries(SUIT).map(([id, s]) => [id, glove(s[1])])), [BOSS.skin]: glove(0x4a2c1c) }; this.wears = [...Object.keys(KIND), ...Object.keys(SUIT), BOSS.skin]; this.suits = [...SUITS, YOU, ...Object.values(KIND).map((k) => k.suit), ...Object.values(SUIT).map(([cloth, , flag]) => [flag, cloth]), [0xc01810, 0x2c2622]].map(([a, b]) => { const p = lin(a), q = lin(b); return [p.map((c) => c * c * 1.1), q.map((c) => c * c * 0.9)]; });
    for (const k in PARTS) { if (!shapes[k]) { const K = new Kit(); PARTS[k](K); shapes[k] = K.geometry(); } this.mesh[k] = this.#inst(share(shapes[k]), N_PER[k] * max); }
    this.bells = this.#inst(share(prop('bell')), max); this.cable = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 6).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 }), max * 2); this.cable.frustumCulled = false; scene.add(this.cable);
  }
  #inst(g, n) {
    g.setAttribute('iTintA', new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setAttribute('iTintB', new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3));
    const m = crowd(new THREE.InstancedMesh(g, material('diver'), n)); m.castShadow = m.receiveShadow = true; m.count = 0; this.scene.add(m); this.all.push(m); return m;
  }
  // Somebody bigger or smaller is posed at the usual size, and everything is then spread out from where they stand, or drawn in.
  #put(m, mat, s, tint) { const c = this.suits[s]; if (this.big !== 1) mat = ML2.multiplyMatrices(ML, mat); this.lay.add(m, mat, this.k, tint || c[0], c[1]); }
  // Anything somebody holds: a gun, a knife, or what they are healing with.
  #gun(id, finish) { const k = keyOf(id, finish); if (!this.guns.has(k)) this.guns.set(k, this.#inst(share(HEALS.includes(id) ? prop(id) : gunGeometry(id, finish).geometry), this.max)); return this.guns.get(k); }
  // A part or a bell in one of the finishes. Hardly anyone has one, so each is made when first needed, for one diver.
  #fine(part, finish) { const k = `${part}*${finish}`; if (!this.more.has(k)) this.more.set(k, this.#inst(share(part === 'bell' ? prop(k) : dressed(part, finish)), N_PER[part] || 1)); return this.more.get(k); }
  // A part of whoever is being posed: a bone of a person, or one more of the shared shapes.
  #part(k, i, mat, s, finish) { if (this.who) this.who.set(AS[k][i], this.big !== 1 ? ML2.multiplyMatrices(ML, mat) : mat); else this.#put(this.iron ? this.#fine(k, BOSS.skin) : finish ? this.#fine(k, finish) : this.mesh[k], mat, s); }
  // The nth person of this name on the field, made the first time there is one.
  person(id, n = 0) { if (!this.people.has(id)) this.people.set(id, []); const l = this.people.get(id); while (l.length <= n) l.push(new Person(this.scene, id, this.fine)); return l[n]; }
  sharpen(id) { for (const p of this.people.get(id) || []) p.sharpen(); }
  drop(id) { this.octo.get(id)?.free(); this.octo.delete(id); for (const p of this.people.get(id) || []) p.free(); this.people.delete(id); }
  // An octopus is made the first time somebody wears it. Only you ever do, so there is one of each.
  wear(id, h) { if (!this.octo.has(id)) this.octo.set(id, new Octo(this.scene, id, h)); return this.octo.get(id); }

  // Have ready whatever it takes to draw this diver, in all the finishes of theirs: before a dive, so that it need not wait for any of it.
  // list: everybody in it.
  ready(d, finish = {}, list = [d]) { const n = {}; for (const { skin } of list) if (personOf(skin)) this.person(skin, (n[skin] = (n[skin] ?? -1) + 1)); for (const id of ARMS) this.#gun(id); const w = suitOf(d.skin); if (w) for (const part of ['torso', 'helmet']) this.#fine(part, w); for (const id in finish) this.#gun(id, finish[id]); for (const k of new Set([KNIFE.plain, d.knife])) this.#gun(k); for (const k of HEALS) this.#gun(k); }

  // Everybody's bones, sent before a picture is begun. Sent while it is being drawn, each would make an iPad put the picture away and take it out again.
  send(r) { const all = opening(); for (const l of this.people.values()) for (const p of l) if (all) for (const t of p.tex) r.initTexture(t); else if (p.mesh.visible) r.initTexture(p.mesh.skeleton.boneTexture); }

  // list: actors to draw. skip: the one whose eyes we are looking through. bay: they are out in the bay, so leave out whoever cannot be seen.
  update(dt, t, list, skip, bay = false) {
    this.cable.count = 0; for (const o of this.octo.values()) o.used = false; for (const l of this.people.values()) l.n = 0;
    for (const d of list) {
      const w = suitOf(d.skin), who = personOf(d.skin), s = d.skin && !who ? this.plain + this.wears.indexOf(w || d.skin) : d.suitId % this.plain;
      this.big = 1; if (d.bell && !d.bell.clear) { const b = d.bell; this.k = bay ? round(b.x, b.y, b.z, BELL) : 0; M.compose(P.set(b.x, b.y, b.z), QQ.setFromEuler(E.set(b.tx || 0, b.yaw || 0, b.tz || 0)), ONE); this.#put(d.dome ? this.#fine('bell', d.dome) : this.bells, M, s); if (b.falling) this.#wire(P.set(b.x, b.y + 2.8, b.z), 0.05); }
      if (d === skip || d.state === 'bell' || d.state === 'gone') continue; const big = (this.big = (d.big || 1) * (who?.small || 1)); this.k = bay ? round(d.x, d.y + big, d.z, REACH * big) : 0; if (this.k === GONE) { if (d.state !== 'reel') continue; this.k = 1; }   // the line somebody is reeled in on goes a long way up
      this.who = who ? this.person(d.skin, this.people.get(d.skin)?.n || 0) : null; if (who) this.people.get(d.skin).n++; this.iron = d.skin === BOSS.skin; if (big !== 1) ML.makeScale(big, big, big).setPosition(d.x * (1 - big), d.y * (1 - big), d.z * (1 - big)); this.#pose(d, s, w, dt, t); if (who) this.who.finish(dt, d.cheer > 0 ? 0.4 : 0);
    }
    this.iron = false;
    for (const l of this.people.values()) l.forEach((p, i) => { const on = i < l.n; p.mesh.visible = on || opening(); if (!on) p.at = null; });
    this.lay.settle(this.all); for (const o of this.octo.values()) if (o.on !== o.used) o.show(o.used); this.cable.instanceMatrix.needsUpdate = true; this.cable.visible = this.cable.count > 0;
  }
  #wire(p, r = 0.02) { M2.makeScale(r / 0.02, 120, r / 0.02).setPosition(p); M2.toArray(this.cable.instanceMatrix.array, this.cable.count++ * 16); }

  // s: which colours. w: the finish of a suit, if it is wearing one of those.
  #pose(d, s, w, dt, t) {
    let q = this.st.get(d.id); if (!q || q.d !== d) this.st.set(d.id, (q = { d, ph: Math.random() * 6, legs: d.yaw, hip: 0.88, aim: 0, lean: 0, roll: 0, mv: 0, dead: 0, low: 0 })); const real = dt; if (t - q.t > 0.25) dt = 1; q.t = t;   // back in the picture: settled at once
    const m = this.mesh, sp = Math.hypot(d.vx, d.vz), reel = d.state === 'reel', slide = d.slideT > 0 ? 1 : 0, air = d.ground || reel ? 0 : 1, crouch = sat((1.75 - d.h) / 0.6);
    q.mv = damp(q.mv, d.ground ? sat(sp / 3) : 0, 10, dt); q.aim = damp(q.aim, !d.gun ? 0 : d.aimT > 0 ? 1 : d.aim && !d.running ? 0.45 : 0, d.aim && d.aimT > 0 ? 22 : 9, dt); q.cut = damp(q.cut || 0, d.slashT > 0.13 ? 1 : 0, 24, dt); q.climb = damp(q.climb || 0, d.mantle ? 1 : 0, 16, dt); q.side = damp(q.side || 0, d.aim && d.gun && !(d.useT > 0) && !this.who?.P.stub ? (d.running ? 0.2 : 1) : 0, 9, dt);   // seen from behind, you stand a little sideways, or your own back would hide your gun
    q.slide = damp(q.slide || 0, slide, 10, dt); q.air = damp(q.air || 0, air, 9, dt); q.low = damp(q.low, d.state === 'felled' ? 1 : 0, 8, dt); q.flinch = Math.max(0, (d.flinch || 0));
    // Legs follow the way they walk; the body follows the way they look.
    const go = sp > 0.6 ? Math.atan2(-d.vx, -d.vz) : d.yaw; let rel = angDiff(d.yaw, go), back = 1; if (Math.abs(rel) > 1.75) { rel = angDiff(0, rel + Math.PI); back = -1; } rel = clamp(rel, -1.1, 1.1); q.legs = dampAng(q.legs, d.yaw + (sp > 0.6 ? rel * 0.85 : clamp(angDiff(d.yaw, q.legs), -0.6, 0.6)), 10, dt);
    const box = this.who?.P.stub, L = (1.25 + sp * 0.17) * Math.min(1, this.big); q.ph += ((sp * dt) / L) * TAU * back; const hipH = Math.max(box ? 0.62 : 0, lerp(lerp(lerp(this.who ? 0.905 : 0.89, 0.56, crouch), 0.36, q.slide), 0.45, q.low)) + (box ? Math.sin(t * 2.6) * 0.018 : 0) - (reel ? 0 : Math.abs(Math.sin(q.ph)) * 0.035 * q.mv); q.hip = damp(q.hip, hipH, 16, dt);
    q.lean = damp(q.lean, reel ? 0 : lerp(clamp(sp * 0.032 * back, -0.12, 0.26) + crouch * 0.26, -0.5, q.slide) * (box ? 0.35 : 1) * (1 - q.low) + q.low * (1.02 + Math.sin(t * 2.2) * 0.04) * (box ? 0.35 : 1), 9, dt);
    let rx = 0, rz = 0, by = d.y; if (reel) { const w = d.reelT; rx = Math.sin(w * 2.6) * 0.22 * Math.min(1, w); rz = Math.cos(w * 2.1) * 0.2 * Math.min(1, w); }
    // A victory move takes the whole body over, quickly but not at once.
    const mv = d.pose ? d.pose() : d.cheer > 0 && MOVES[d.move] ? MOVES[d.move].pose(d.moveT || 0) : null, k = (q.act = d.pose ? 1 : mv ? damp(q.act || 0, 1, 14, dt) : 0); let hip = q.hip, turn = q.legs; q.mvd = mv; if (mv) { hip = lerp(q.hip, 0.89 + mv.y, k); rx = mv.rx * k; rz = mv.rz * k; turn += mv.ry; }
    // Body frame at the hips.
    MB.compose(P.set(d.x, by + hip, d.z), QQ.setFromEuler(E.set(rx, turn, rz, 'YXZ')), ONE); this.#part('hips', 0, MB, s);
    const twist = angDiff(q.legs, d.yaw), nod = reel ? 0.35 : clamp(d.pitch, -1.2, 1.2);
    M.compose(P.set(0, 0.03, 0), QQ.setFromEuler(E.set(-q.lean + nod * (box ? 0.45 : 0.22 * q.aim) - q.flinch * 0.25 - (mv ? mv.lean * k : 0), twist * 0.85 + (mv ? mv.twist * k : 0) + (d.gun ? 0 : q.cut * lerp(-0.42, 0.5, SWEEP(d))) - q.side * 0.42, Math.sin(q.ph) * (box ? 0.1 : 0.04) * q.mv + (mv ? mv.side * k : 0), 'YXZ')), ONE); MC.multiplyMatrices(MB, M); this.#part('torso', 0, MC, s, w); const oct = d.skin && !w && !this.who && !this.iron;
    if (this.iron) this.#put(this.#fine('screw', BOSS.skin), M2.multiplyMatrices(MC, M.compose(P.set(0, 0.235, 0.41), QQ.setFromEuler(E.set(0, 0, t * (3 + sp * 2.4))), ONE)), s);
    if (!oct && (!this.who || d.mates?.length)) { const MF = box ? M3.makeTranslation(0, 0.6, 0.16).premultiply(MC) : MC; this.#put(this.who ? m.mast : m.pole, MF, s); M.compose(this.who ? P.set(0.305, 0.862, 0.194) : P.set(0.125, 0.86, 0.285), QQ.setFromEuler(E.set(0, -1.2 + Math.sin(t * 5 + d.id) * 0.25 - Math.min(1.1, sp * 0.1), Math.sin(t * 7 + d.id) * 0.08, 'YXZ')), ONE); M2.multiplyMatrices(MF, M); this.#put(m.flag, M2, s); }
    // Helmet looks where they look.
    a3.set(0, 0.475, 0).applyMatrix4(MC); M.compose(a3, QQ.setFromEuler(E.set(nod * 0.8 + (reel ? Math.sin(d.reelT * 3) * 0.15 : 0), d.yaw + (reel ? rz : 0), 0, 'YXZ')), ONE); if (mv) M.multiplyMatrices(MC, M2.compose(P.set(0, 0.475, 0), QQ.setFromEuler(E.set(mv.nod * k, mv.look * k, 0, 'YXZ')), ONE)); if (box) M.makeTranslation(0, 0.475, 0).premultiply(MC); if (oct) { const o = this.wear(d.skin); o.used = true; o.update(real, t, M, MC, { cheer: d.cheer > 0 && !mv?.air ? 1 : 0, loose: reel ? 1 : 0 }); } else this.#part('helmet', 0, M, s, w); this.head.copy(a3);
    if (reel) this.#wire(P.set(a3.x, d.y + (a3.y + 0.42 - d.y) * this.big, a3.z), 0.013);
    this.#legs(d, q, s, reel); this.#arms(d, q, s, w, dt, t, reel, sp);
  }

  #legs(d, q, s, reel) {
    const box = this.who?.P.stub, hw = this.who ? this.who.P.hw : 0.1, [th, sh] = this.who ? THEIRS : LEGS, cy = Math.cos(q.legs), sy = Math.sin(q.legs), sp = Math.hypot(d.vx, d.vz), step = Math.min(0.2 + sp * 0.062, 0.56) * q.mv;
    for (let i = 0; i < 2; i++) {
      const sd = i ? -1 : 1, hip = v().set(sd * hw, -0.03, 0).applyMatrix4(MB), ph = q.ph + (i ? Math.PI : 0), c = Math.cos(ph), sn = Math.sin(ph);
      let fz = c * step, fy = 0.13 + Math.max(0, -sn) * (0.1 + sp * 0.022) * q.mv, fx = sd * (hw + 0.005 + 0.03 * (1 - q.mv)), tilt = Math.max(0, -sn) * -0.5 * q.mv;
      if (q.mv < 0.3 && !box) fz += sd * 0.07 * (1 - q.mv * 3);
      if (q.air > 0.02) { fz = lerp(fz, i ? 0.16 : -0.22, q.air); fy = lerp(fy, i ? 0.24 : 0.36, q.air); tilt = lerp(tilt, -0.45, q.air); }
      if (q.slide > 0.02) { fz = lerp(fz, i ? -0.28 : -0.78, q.slide); fy = lerp(fy, i ? 0.13 : 0.16, q.slide); tilt = lerp(tilt, i ? 0 : 0.5, q.slide); }
      if (q.low > 0.02) { fz = lerp(fz, 0.44 + c * 0.1 * q.mv, q.low); fy = lerp(fy, 0.1, q.low); tilt = lerp(tilt, -1.1, q.low); }
      const foot = v(), fwd = v().set(-sy, 0, -cy);
      if (reel) { const w = Math.sin(d.reelT * 5.5 + i * 2.4); foot.set(sd * 0.13, -0.76 + w * 0.05, 0.1 - w * 0.22).applyMatrix4(MB); tilt = -0.7; } else { foot.set(d.x + cy * fx + sy * fz, 0, d.z - sy * fx + cy * fz); const g = d.floorAt ? d.floorAt(foot.x, foot.z) : d.y; foot.y = d.ground ? clamp(g, d.y - 0.35, d.y + 0.4) + fy : d.y + fy; }
      const mv = q.mvd; if (mv) { const [x0, y, z] = i ? mv.l : mv.r, x = box ? x0 + sd * (hw - 0.1) : x0, yaw = q.legs + mv.ry, c2 = Math.cos(yaw), s2 = Math.sin(yaw); fwd.set(0, 0, -1).transformDirection(MB); a3.set(d.x + c2 * x + s2 * z, 0, d.z - s2 * x + c2 * z); a3.y = clamp(d.floorAt ? d.floorAt(a3.x, a3.z) : d.y, d.y - 0.35, d.y + 0.4) + y; a3.lerp(a2.set(x, y - 0.89, z).applyMatrix4(MB), mv.air); foot.lerp(a3, q.act); tilt = lerp(tilt, -0.55 * mv.air - 1.1 * Math.max(0, y - 0.16) * (1 - mv.air), q.act); }
      if (box) { seg(hip, foot, fwd, M).setPosition(foot); this.#part('boot', i, M, s); continue; }   // no knees either: a leg goes up into the body as far as it has to
      const knee = bend(hip, foot, th, sh, fwd).clone(); seg(hip, knee, fwd, M); this.#part('thigh', i, M, s); seg(knee, foot, fwd, M); this.#part('shin', i, M, s);
      M.compose(foot, QQ.setFromEuler(E.set(tilt, mv ? -sd * 0.12 : q.legs - sd * 0.12, 0, 'YXZ')), ONE); if (mv) M.premultiply(M2.extractRotation(MB)).setPosition(foot); this.#part('boot', i, M, s);
    }
  }

  // A knife in the right hand, blade up, and across from right to left when it is used. Leaves the hand where it is in at, and which way the hand is turned in MK: the blade along Y, the knuckles along -Z.
  #knife(at, id, d, q, s, sw, sp) {
    const who = this.who, box = who?.P.stub, k = SWEEP(d), c = q.cut, an = lerp(1.05, -1.15, k), sn = Math.sin(an), cs = Math.cos(an), x0 = who ? who.P.sh : 0.245;
    if (box) at.set(x0 + box * lerp(1, 0.62, c * k), who.P.arm + 0.02 + 0.06 * c, lerp(-0.04, -0.62 * box * k, c)); else at.set(lerp(x0 + 0.17, sn * 0.5 + 0.04, c), lerp(0.1 + Math.abs(sw) * 0.05 * q.mv, lerp(0.42, 0.28, k), c), lerp(-0.2 - sw * (0.05 + Math.min(sp, 8) * 0.018) * q.mv, -cs * 0.5, c)); at.applyMatrix4(MC);
    const u = a1.set(lerp(0.12, sn * 0.85, c), lerp(0.9, 0.5, c), lerp(-0.42, -cs * 0.85, c)).normalize().transformDirection(MC), f = a2.set(lerp(0, sn, c), 0, lerp(-1, -cs, c)).transformDirection(MC); f.addScaledVector(u, -f.dot(u)).normalize(); X.crossVectors(f, u); MK.makeBasis(X, u, a3.copy(f).negate()).setPosition(at);
    // The blade runs along -Z of its own shape, and its edge is underneath: leading, when it cuts.
    Z.copy(u).negate(); Y.set(lerp(1, cs, c), 0, lerp(0.25, sn, c)).transformDirection(MC); Y.addScaledVector(Z, -Y.dot(Z)).normalize(); X.crossVectors(Y, Z); const z = box ? 2.1 : 1.5; M.makeBasis(X.multiplyScalar(z), Y.multiplyScalar(z), Z.multiplyScalar(z)).setPosition(at); this.#put(this.#gun(id), M, s, WHITE); if (d.you) { this.blade.copy(M); if (this.big !== 1) this.blade.premultiply(ML); }
  }

  #arms(d, q, s, w, dt, t, reel, sp) {
    const m = this.mesh, who = this.who, box = who?.P.stub, sw0 = who ? who.P.sh : 0.245, armed = d.gun && !reel && !(d.useT > 0), knife = !d.gun && d.state === 'live' && !(d.useT > 0 || d.cheer > 0) && d.knife, item = d.useT > 0 && !reel && HEALS.includes(d.use?.id) && d.use.id, out = v().set(1, 0, 0).transformDirection(MC), fwdC = v().set(0, 0, -1).transformDirection(MC), hands = [v(), v()];
    let dir = null, GM = MG;
    if (armed) { // carry the gun low until there is something to point it at
      const o = gunGeometry(d.gun, d.finish), a = easeInOut(q.aim), info = o.info, long = info.hold === 'long', kick = d.shotT < 0.12 ? (1 - d.shotT / 0.12) * 0.06 : 0, rl = d.reloadT > 0 ? 1 : 0; q.rl = damp(q.rl || 0, rl, 8, dt);
      P.set(lerp(0.13, 0.115, a) + q.side * 0.07, lerp(long ? 0.16 : 0.2, 0.385, a) - q.rl * 0.08, lerp(long ? -0.24 : -0.3, long ? -0.24 : -0.44, a) + kick).applyMatrix4(MC);
      const bob = Math.sin(q.ph * 2) * 0.05 * q.mv; E.set(lerp(-0.42 + bob, clamp(d.pitch, -1.2, 1.2), a) + q.rl * 0.35 + kick * 1.5, lerp(d.yaw + (long ? 0.72 : 0.25), d.yaw, a), lerp(0.1, 0, a) + q.rl * 0.35, 'YXZ'); if (box) { P.set(sw0 + box * 1.05, who.P.arm + 0.05 - q.rl * 0.08, -0.17 + kick).applyMatrix4(MC); E.set(lerp(-0.3 + bob, clamp(d.pitch, -1.2, 1.2), a) + q.rl * 0.35 + kick * 1.5, d.yaw, q.rl * 0.35, 'YXZ'); } MG.compose(P, QQ.setFromEuler(E), box ? HUGE : BIG);   // one hand and one gun, out at the side
      const g = this.#gun(d.gun, d.finish), T = TIERS[d.tier || 0].hex; this.#put(g, MG, s, [((T >> 16) & 255) / 255, ((T >> 8) & 255) / 255, (T & 255) / 255].map((c) => c * c));
      hands[0].set(0.01, 0.02, 0.03).applyMatrix4(MG); hands[1].set(info.fore[0], info.fore[1] - 0.03 - q.rl * (0.08 + 0.05 * Math.sin(t * 9)), info.fore[2] + q.rl * 0.18).applyMatrix4(MG); dir = v().set(0, 0, -1).transformDirection(MG);
      if (d.you) { this.muzzle.fromArray(info.muzzle).applyMatrix4(MG); if (this.big !== 1) this.muzzle.applyMatrix4(ML); }
    } else for (let i = 0; i < 2; i++) {
      const sd = i ? -1 : 1, sw = Math.sin(q.ph + (i ? 0 : Math.PI));
      if (reel) hands[i].set(sd * (0.38 + 0.08 * Math.sin(d.reelT * 6 + i)), 0.28 + 0.2 * Math.sin(d.reelT * 7 + i * 2), -0.12); else if (d.cheer > 0) hands[i].set(sd * 0.3, 0.86 + Math.sin(t * 9 + i) * 0.05, -0.12); else if (d.useT > 0) hands[i].set(sd * 0.07, 0.24 + Math.sin(t * 8 + i * 3) * 0.03, -0.32); else if (knife && !i) this.#knife(hands[0], knife, d, q, s, sw, sp); else if (box) hands[i].set(sd * 0.6, 0.33 - sw * 0.16 * q.mv + Math.sin(t * 2.6 + i) * 0.03, 0.01 - sw * 0.14 * q.mv); else hands[i].set(sd * ((who ? sw0 + 0.085 : 0.29) + 0.03 * q.mv), 0.0 + Math.abs(sw) * 0.09 * q.mv, -0.06 - sw * (0.1 + Math.min(sp, 8) * 0.032) * q.mv);
      if (!knife || i) hands[i].applyMatrix4(MC);
      if (q.low > 0.02) { const cy = Math.cos(q.legs), sy = Math.sin(q.legs), fx = sd * 0.2, fz = -0.55 - sw * 0.14 * q.mv; a3.set(d.x + cy * fx + sy * fz, 0, d.z - sy * fx + cy * fz); a3.y = clamp(d.floorAt ? d.floorAt(a3.x, a3.z) : d.y, d.y - 0.3, d.y + 0.35) + 0.07; hands[i].lerp(a3, q.low); }
      if (q.mvd) hands[i].lerp(a3.fromArray(i ? q.mvd.L : q.mvd.R).applyMatrix4(MC), q.act);
    }
    if (item) { const k = item === 'med' ? 0.02 : 0.1; this.#put(this.#gun(item), M2.multiplyMatrices(MC, M.compose(P.set(0, k + Math.sin(t * 8) * 0.012, box ? -0.5 : -0.4), QQ.setFromEuler(E.set(0.25, 0, 0)), ONE)), s, WHITE); }
    if (knife) { GM = MK; dir = v().setFromMatrixColumn(MK, 2).negate(); }
    // A free hand throws, or holds on to the edge you are climbing over.
    if (d.throwT > 0.1 && !reel && !box) { const k = 1 - (d.throwT - 0.1) / 0.4; hands[1].lerp(a3.set(lerp(-0.34, -0.06, k), lerp(0.74, 0.24, k * k), lerp(0, -0.6, k)).applyMatrix4(MC), smooth(0, 0.12, k) * smooth(1, 0.7, k)); }
    if (q.climb > 0.02 && !box) for (let i = armed || knife ? 1 : 0; i < 2; i++) hands[i].lerp(a3.set(i ? -0.2 : 0.2, lerp(0.78, 0.1, d.mantle ? sat(d.mantle.t * 1.3) : 1), -0.34).applyMatrix4(MC), q.climb);
    for (let i = 0; i < 2; i++) {
      const sd = i ? -1 : 1, sh = v().set(sd * sw0, 0.385, 0.01).applyMatrix4(MC), pole = v().copy(out).multiplyScalar(sd * (armed ? 0.55 : 0.35)).addScaledVector(fwdC, -0.55); pole.y -= q.mvd ? lerp(0.75, 0.05, smooth(0.25, 0.6, (i ? q.mvd.L : q.mvd.R)[1])) : reel || d.cheer > 0 ? 0.1 : 0.75;
      if (box) { // a block at each side, with no elbow in it, that points the way an arm would
        sh.set(sd * 0.2, 0.385, 0.01).applyMatrix4(MC); a3.subVectors(hands[i], sh); sh.set(sd * sw0, who.P.arm, 0).applyMatrix4(MC); if (armed || (knife && !i)) if (i) a3.copy(out).multiplyScalar(-1).addScaledVector(fwdC, 0.25); else a3.subVectors(hands[0], sh); a3.normalize(); const o = a3.dot(out) * sd; if (o < 0.55) a3.addScaledVector(out, sd * (0.55 - o)).normalize(); seg(sh, hands[i].copy(sh).addScaledVector(a3, box), fwdC, M); this.#part('farm', i, M, s); continue;
      }
      if (who && (armed || (knife && !i))) { // a person's hand closes round what it holds: the right one upright on the grip, the left one from below
        X.setFromMatrixColumn(GM, 0).normalize(); Y.setFromMatrixColumn(GM, 1).normalize(); Z.setFromMatrixColumn(GM, 2).normalize(); const u = a1.copy(Y), g = a2.copy(Z).negate(), r = a3.copy(X);
        if (i) { X.copy(u).multiplyScalar(0.9).addScaledVector(r, -0.44); Z.copy(g).negate(); Y.crossVectors(Z, X); } else { Z.copy(u).multiplyScalar(-0.957).addScaledVector(g, -0.29); Y.copy(g).multiplyScalar(-0.957).addScaledVector(u, 0.29); X.crossVectors(Y, Z); }
        M2.makeBasis(X, Y, Z); P.set(i ? -FIST[0] : FIST[0], FIST[1], FIST[2]).applyMatrix4(M2); if (i) hands[1].addScaledVector(u, 0.045); else if (armed) hands[0].addScaledVector(u, -0.075).addScaledVector(g, 0.012); hands[i].sub(P);
      }
      const el = bend(sh, hands[i], UA, FA, pole).clone(); seg(sh, el, fwdC, M); this.#part('uarm', i, M, s); seg(el, hands[i], fwdC, M); this.#part('farm', i, M, s);
      if (who) { if (armed || (knife && !i)) M.copy(M2).setPosition(hands[i]); else M.setPosition(hands[i]); this.#part('glove', i, M, s); continue; }
      const to = armed || !i ? dir : null, f = to || a3.subVectors(hands[i], el).normalize(); a1.subVectors(el, hands[i]).normalize(); Y.copy(a1); if (to) Y.y += 0.6; Y.normalize(); Z.copy(f).negate(); X.crossVectors(Y, Z); if (X.lengthSq() < 0.02) X.copy(out); X.normalize(); Z.crossVectors(X, Y); M.makeBasis(X, Y, Z).setPosition(hands[i]); if (d.skin) this.#put(m.glove2, M, s, this.hands[w || d.skin]); else this.#put(m.glove, M, s);
    }
  }
}
