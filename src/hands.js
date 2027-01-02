// The hands in front of you. A brass diver has gauntlets, an octopus has an arm wound round the sleeve, a suit its own colours;
// people have hands sculpted in one piece, and the sleeves they came in. All of them hold things the same four ways.
import * as THREE from 'three';
import { cut, egg, grow, L3, limb, melt } from './clay.js';
import { personOf, SUIT, suitOf } from './data.js';
import { coat } from './guns.js';
import { ball, box, cyl, Kit, lathe, LOOK, profile, rbox, ring, tube, xf } from './kit.js';
import { coil, gloves } from './octo.js';
import { lin, loft, sheet } from './tailor.js';
import { lerp, sat, TAU } from './util.js';
import { BRASS as SHINE, cloth, fur, gloss, hairy, knit, metal, rubber, skinOf } from './wardrobe.js';

// ---- the grips ------------------------------------------------------------------------------------------
// palm: rounded blocks, [size, how round, where]. fingers: [the way each goes, how thick], the thumb last.
const BACK = [[[0.026, 0.078, 0.062], 0.0125, [0.0245, -0.026, 0.021, 0.3, -0.22, 0.03]], [[0.05, 0.05, 0.03], 0.0135, [0.004, -0.006, 0.043, 0.3, 0, 0]], [[0.045, 0.07, 0.03], 0.0135, [0.009, -0.04, 0.052, 0.35, -0.12, 0]]];
const ROUND = [-0.017, -0.0405, -0.063].map((y, i) => { const z = -y * 0.3; return [[[0.033, y + 0.004, 0.008 + z], [0.036, y, -0.02 + z], [0.026, y - 0.002, -0.043 + z], [0.004, y - 0.003, -0.05 + z], [-0.018, y - 0.003, -0.043 + z], [-0.0275, y - 0.002, -0.022 + z], [-0.0245, y - 0.001, -0.004 + z]], [0.0128, 0.0126, 0.0114][i]]; });
const GRIP = {
  // Closed round an upright grip, first finger on the trigger.
  gun: { palm: BACK, fingers: [...ROUND, [[[0.032, 0.006, 0.006], [0.036, 0.011, -0.022], [0.031, 0.011, -0.044], [0.016, 0.008, -0.056], [0.002, 0.006, -0.055]], 0.0118], [[[0.01, 0.018, 0.04], [-0.012, 0.024, 0.028], [-0.027, 0.02, 0.004], [-0.0295, 0.015, -0.024], [-0.027, 0.012, -0.043]], 0.0132]] },
  // All the way round something.
  fist: { palm: BACK, fingers: [...ROUND, [[[0.032, 0.006, 0.002], [0.035, 0.005, -0.024], [0.024, 0.003, -0.047], [0.002, 0.002, -0.053], [-0.018, 0.002, -0.046], [-0.0265, 0.003, -0.026], [-0.024, 0.003, -0.006]], 0.0124], [[[0.008, 0.016, 0.04], [-0.014, 0.022, 0.024], [-0.028, 0.012, 0.0], [-0.03, -0.004, -0.024], [-0.022, -0.012, -0.044]], 0.0132]] },
  // Cupped under a fore-end that lies along the barrel.
  cup: { palm: [[[0.05, 0.024, 0.086], 0.0115, [-0.008, -0.036, 0.004, 0, 0, -0.34]], [[0.04, 0.036, 0.05], 0.015, [-0.022, -0.045, 0.04, 0.3, 0.25, -0.4]]], fingers: [...[-0.036, -0.0125, 0.0115, 0.034].map((z, i) => [[[0.004, -0.036, z], [0.024, -0.034, z - 0.002], [0.0375, -0.016, z - 0.003], [0.0365, 0.006, z - 0.003], [0.026, 0.021, z - 0.002]], [0.0116, 0.0122, 0.0122, 0.011][i]]), [[[-0.03, -0.036, 0.036], [-0.04, -0.018, 0.016], [-0.0385, 0.004, -0.008], [-0.03, 0.016, -0.03]], 0.0126]] },
};
// Which grip, from the wrist to the elbow, and whether it is the left hand. The left hand round a pistol is a right one in the mirror.
const HANDS = { right: ['gun', [0.018, -0.028, 0.07], [0.06, -0.17, 0.44]], rightK: ['fist', [0.018, -0.028, 0.07], [0.05, -0.12, 0.46]], left: ['cup', [-0.032, -0.056, 0.058], [-0.17, -0.25, 0.36], true], leftF: ['fist', [-0.02, -0.03, 0.076], [-0.11, -0.2, 0.42], true, xf(0, 0, 0, 0, 0, 0, -1.09, 1.09, 1.09)] };
const V = (p) => new THREE.Vector3(...p);
// Arm space: up from the wrist to the elbow.
const along = (wrist, elbow) => { const a = V(wrist), d = V(elbow).sub(a), L = d.length(); return [new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)), L]; };

// ---- gloves ------------------------------------------------------------------------------------------------
const PLAIN = { glove: { color: 0x9c2003, rough: 0.46, look: LOOK.rubber }, seam: { color: 0x5a1002, rough: 0.55, look: LOOK.rubber }, cloth: { color: 0x7a4206, rough: 0.85, look: LOOK.rubber } };
const KNIT = { color: 0xcfc4a4, rough: 0.95, look: LOOK.rubber }, BRASS = { color: 0xd9a548, metal: 1, rough: 0.24 };
// Those of a suit: gloves and sleeves in its colours, with the finish itself round the wrist.
const suited = (finish) => { const dim = (hex, m) => { const f = (v) => Math.round(255 * Math.min(1, (((hex >> v) & 255) / 255) ** 2.2 * m)); return (f(16) << 16) | (f(8) << 8) | f(0); }, [stuff, hand] = SUIT[finish], { shell, trim } = coat(finish); return { glove: { color: dim(hand, 1), rough: 0.46, look: LOOK.rubber }, seam: { ...trim }, cloth: { color: dim(stuff, 0.95), rough: 0.85, look: LOOK.rubber }, seal: shell, cuff: shell }; };
function blocks(K, { palm, fingers }, o) {
  for (const [size, r, at] of palm) K.add(rbox(...size, r, 3), xf(...at), o);
  for (const [pts, r] of fingers) { K.add(tube(pts, (t) => r * (1.04 - 0.16 * t), 14, 9), null, o); K.add(ball(r * 0.88, 9, 7), xf(...pts[pts.length - 1]), o); K.add(ball(r * 1.05, 9, 7), xf(...pts[0]), o); }
}
// Gauntlet, wrist seal and sleeve. octo: whose arm is wound round it.
function gauntlet(K, L, left, { glove, seam, cloth: stuff, seal = BRASS, cuff = KNIT }, octo) {
  K.add(lathe([[0.024, -0.035], [0.029, -0.01], [0.0315, 0.02], [0.036, 0.055], [0.0415, 0.088], [0.044, 0.094], [0.0415, 0.099], [0.036, 0.097]], 20), null, glove);
  for (const y of [0.062, 0.073]) K.add(ring(0.0385 + (y - 0.062) * 0.35, 0.0022, 22, 6), xf(0, y, 0, Math.PI / 2, 0, 0), seam);
  K.add(lathe([[0.035, 0.09], [0.038, 0.098], [0.0375, 0.125], [0.039, 0.133]], 18), null, cuff); K.add(ring(0.0415, 0.0062, 26, 9), xf(0, 0.138, 0, Math.PI / 2, 0, 0), seal); for (let i = 0; i < 6; i++) K.add(ball(0.0042, 7, 5), xf(Math.cos(i * 1.047) * 0.0475, 0.138, Math.sin(i * 1.047) * 0.0475), seal);
  K.add(lathe([[0.039, 0.142], [0.047, 0.152], [0.0455, 0.175], [0.051, 0.2], [0.0495, 0.23], [0.057, 0.26], [0.056, L]], 18), null, stuff);
  if (octo) coil(K, octo, (y) => (y < 0.09 ? lerp(0.031, 0.044, sat(y / 0.09)) : lerp(0.046, 0.057, sat((y - 0.12) / 0.14))), L - 0.01, 0.022, left ? -2.6 : 2.6, left ? 0.9 : 2.2);
}

// ---- people's own hands --------------------------------------------------------------------------------------
const brick = ([w, h, d], r, m) => { const e = m.clone().invert().elements, a = w / 2 - r, b = h / 2 - r, c = d / 2 - r; return (x, y, z) => { const p = Math.abs(e[0] * x + e[4] * y + e[8] * z + e[12]) - a, q = Math.abs(e[1] * x + e[5] * y + e[9] * z + e[13]) - b, s = Math.abs(e[2] * x + e[6] * y + e[10] * z + e[14]) - c, P = Math.max(p, 0), Q = Math.max(q, 0), R = Math.max(s, 0); return Math.sqrt(P * P + Q * Q + R * R) + Math.min(Math.max(p, q, s), 0) - r; }; };
const STEPS = 8, way = (pts) => new THREE.CatmullRomCurve3(pts.map(V)), wide = (r, thin, t) => r * thin * (1.05 - 0.2 * t);
// The whole hand as one soft shape. till: how much of each finger. fat: how much thicker than the hand itself.
function sculpt({ palm, fingers }, a, b, { thin = 0.92, till = 1, fat = 0 }) {
  const lo = [9, 9, 9], hi = [-9, -9, -9], room = (p, r) => p.forEach((v, i) => { lo[i] = Math.min(lo[i], v - r); hi[i] = Math.max(hi[i], v + r); }), n = Math.max(2, Math.round(STEPS * till)), d = b.clone().sub(a).normalize(), end = a.clone().addScaledVector(d, 0.075).toArray(), start = a.clone().addScaledVector(d, -0.012).toArray();
  const P = palm.map(([size, r, at]) => { room(at.slice(0, 3), Math.max(...size) * 0.6); return brick(size.map((s) => s * (0.5 + thin * 0.5)), r, xf(...at)); }), F = fingers.map(([pts, r]) => { const c = way(pts); const at = Array.from({ length: n + 1 }, (_, i) => c.getPoint(i / STEPS)), mid = at.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(n + 1); for (const p of at) room(p.toArray(), r); return { x: mid.x, y: mid.y, z: mid.z, far: Math.max(...at.map((p) => p.distanceTo(mid))) + r * 1.1, L: at.slice(1).map((q, i) => limb(at[i].toArray(), q.toArray(), wide(r, thin, i / STEPS), wide(r, thin, (i + 1) / STEPS))) }; }), W = limb(start, end, 0.0278 * thin, 0.0285 * thin); room(end, 0.03);
  const f = (x, y, z) => { let h = 9; for (const p of P) h = melt(h, p(x, y, z), 0.016); h = melt(h, W(x, y, z), 0.026); let e = h + 0.012; for (const F1 of F) { if (L3(x - F1.x, y - F1.y, z - F1.z) - F1.far > e) continue; let c = 9; for (const l of F1.L) c = melt(c, l(x, y, z), 0.003); if (c < e) e = c; } return melt(h, e, 0.009) - fat; };   // a finger too far off to matter is left out
  return grow(f, lo.map((v) => v - 0.009), hi.map((v) => v + 0.009), 0.0046);
}
// Nails, on the outside of each fingertip.
function nails(K, { fingers }, thin, o) {
  for (const [pts, r] of fingers) { const c = way(pts), p = c.getPoint(0.96), t = c.getTangent(0.96), m = new THREE.Vector3(); for (const k of [0.4, 0.6, 0.8]) m.add(c.getPoint(k)); const u = p.clone().sub(m.divideScalar(3)); u.addScaledVector(t, -u.dot(t)).normalize(); const w = wide(r, thin, 0.96); K.add(ball(1, 10, 6), new THREE.Matrix4().makeBasis(u.clone().cross(t).multiplyScalar(w * 0.66), u.clone().multiplyScalar(w * 0.2), t.clone().multiplyScalar(w * 0.82)).setPosition(p.addScaledVector(u, w * 0.86)), o); }
}

// What each of them has on, from the wrist up. hand: bare skin, or a glove. half: a glove without fingers over it. A: see below.
const DARK = { color: 0x060708, rough: 0.95 };
// A square arm ends in a square: [how big, where], for each grip.
const BLOCK = { gun: [[0.094, 0.104, 0.116], [0.003, -0.027, 0.002]], fist: [[0.094, 0.104, 0.112], [0.003, -0.027, 0]], cup: [[0.104, 0.07, 0.112], [0.002, -0.05, 0.004]] };
const WEAR = {
  clawd: { hand: { color: lin(0xd67452), rough: 0.7 }, block: true, arm(A) { A.K.add(rbox(0.098, A.L + 0.03, 0.098, 0.015, 3), xf(0, A.L / 2 + 0.02, 0), this.hand); } },
  spark: { hand: rubber(0xd97757, 0.5), thin: 0.9, arm(A) {
    const MILK = rubber(0xf1e9da, 0.5), TERRA = rubber(0xd97757, 0.5), GOLD = metal(0xe9b55a); A.tube([[0.08, 0.0345], [0.13, 0.0385], [0.2, 0.0435], [0.3, 0.049], [A.L, 0.053]], MILK); A.hem(0.044, 0.098, 0.036, TERRA, 0.0055); A.hem(0.098, 0.108, 0.0375, GOLD, 0.0045); A.hem(0.2, 0.235, 0.0445, TERRA, 0.0026); for (const y of [0.262, 0.274]) A.hem(y, y + 0.005, 0.0475, GOLD, 0.0014);
  } },
  prompt: { hand: rubber(0xf1e9da, 0.45), thin: 0.96, arm(A) {
    const HOOD = cloth(0x34322f), RIB = knit(0x262421); A.tube([[0.1, 0.041], [0.112, 0.05], [0.16, 0.056], [0.25, 0.059], [0.34, 0.063], [A.L, 0.064]], HOOD, 0.0032); A.hem(0.05, 0.108, 0.0375, RIB, 0.005); A.mouth(0.046, 0.036);
  } },
  juno: { hand: skinOf(0x9a5a38), nail: gloss(0xff6a4d), thin: 0.9, arm(A) {
    const NAVY = rubber(0x14344a); A.tube([[0.05, 0.0262], [0.12, 0.0305], [0.2, 0.0365], [0.28, 0.039], [A.L, 0.037]], this.hand); A.hem(0.036, 0.07, 0.0285, NAVY);
    if (A.left) { const m = A.at(0.053, 0.032, [-0.45, 0.8, 0.5]); A.K.push(m); A.K.add(rbox(0.036, 0.038, 0.014, 0.006, 2), null, NAVY); A.K.add(ring(0.0145, 0.0022, 22, 6), xf(0, 0, 0.007), SHINE); A.K.add(cyl(0.0138, 0.0138, 0.003, 20), xf(0, 0, 0.007, Math.PI / 2, 0, 0), { color: 0x7fe9ff, glow: 0.5 }); for (const [r, l] of [[0.6, 0.0085], [-1.3, 0.0115]]) A.K.add(rbox(0.0018, l, 0.001, 0.0004, 1), xf(-Math.sin(r) * l * 0.45, Math.cos(r) * l * 0.45, 0.0094, 0, 0, r), NAVY); A.K.pop(); }
  } },
  snug: { hand: skinOf(0xe0aa84), nail: skinOf(0xf2c9ac), half: knit(0xf0ad2c), thin: 0.9, arm(A) {
    const PJ = cloth(0x9c2b40), PIPE = cloth(0xfdf0d8), WOOL = knit(0xf0ad2c); A.tube([[0.012, 0.0325], [0.03, 0.0345], [0.075, 0.0365]], WOOL); A.hem(0.006, 0.02, 0.0325, WOOL, 0.0026); A.tube([[0.07, 0.0505], [0.08, 0.0525], [0.14, 0.0515], [0.21, 0.054], [0.3, 0.06], [A.L, 0.062]], PJ, 0.0032); A.hem(0.062, 0.072, 0.0505, PIPE, 0.0032); A.hem(0.112, 0.118, 0.052, PIPE, 0.0028); A.mouth(0.06, 0.05);
  } },
  wick: { hand: skinOf(0xeeb48e), nail: skinOf(0xf6cdb2), thin: 0.9, arm(A) {
    const COAT = rubber(0xf2b01e, 0.42); A.tube([[0.052, 0.044], [0.06, 0.0465], [0.11, 0.0455], [0.2, 0.05], [0.29, 0.056], [A.L, 0.058]], COAT, 0.0024); A.hem(0.05, 0.102, 0.0462, rubber(0xffd066, 0.42)); A.mouth(0.053, 0.0445); A.K.add(cyl(0.007, 0.007, 0.004, 14), A.at(0.076, 0.0505, [-0.2, 0.8, 0.6]).multiply(xf(0, 0, 0, Math.PI / 2, 0, 0)), SHINE);
  } },
  dogfish: { hand: skinOf(0xc98d63), nail: skinOf(0xe0b08a), half: cloth(0x1d3348), thin: 0.92, arm(A) {
    const HIDE = cloth(0x4d7391); A.tube([[0.066, 0.039], [0.076, 0.0425], [0.14, 0.0435], [0.22, 0.049], [A.L, 0.055]], HIDE, 0.002); A.hem(0.024, 0.074, 0.037, cloth(0xeef1ec)); A.mouth(0.026, 0.0375);
    // The fin on the outside of the arm.
    A.K.add(profile([[-0.012, -0.05], [-0.012, 0.055], [0.012, 0.05], [0.045, 0.012], [0.062, -0.048], [0.04, -0.036], [0.014, -0.036]], 0.016, 0.006), A.at(0.17, 0.045, [A.left ? -0.9 : 0.9, 0.75, 0.1]).multiply(xf(0, 0, 0, 0, -Math.PI / 2, 0)), HIDE);
  } },
  tansy: { hand: skinOf(0xe9b594), nail: gloss(0xcf3a30, 0.2), thin: 0.87, arm(A) {
    A.tube([[0.07, 0.0385], [0.085, 0.043], [0.14, 0.0445], [0.2, 0.0475], [0.29, 0.053], [A.L, 0.055]], knit(0xa184c6), 0.0022); A.hem(0.034, 0.08, 0.0385, knit(0x7d61a6)); A.mouth(0.036, 0.0385); for (let i = 0; i < 17; i++) { const a = (i / 17) * TAU; A.K.add(ball(0.0053, 10, 7), xf(Math.sin(a) * 0.0285, 0.017 + 0.003 * Math.sin(a), Math.cos(a) * 0.0285), { color: 0xefe6da, rough: 0.18 }); }
  } },
  bea: { hand: skinOf(0x7a4a33), nail: skinOf(0xa87058), half: { color: lin(0x8a5228), rough: 0.62, look: LOOK.rubber }, thin: 0.99, arm(A) {
    const HIDE = { color: lin(0x8a5228), rough: 0.62, look: LOOK.rubber }; A.tube([[0.04, 0.0285], [0.1, 0.0345], [0.17, 0.042], [0.25, 0.0455], [A.L, 0.043]], this.hand); A.hem(0.012, 0.06, 0.0305, HIDE); A.K.push(A.at(0.036, 0.0345, [-0.2, 0.8, 0.6])); A.K.add(rbox(0.026, 0.02, 0.006, 0.002, 1), null, SHINE); A.K.add(rbox(0.016, 0.011, 0.008, 0.001, 1), null, HIDE); A.K.pop();
  } },
  nim: { hand: cloth(0xf7f4ea), thin: 0.98, arm(A) {
    const DARKER = cloth(0x16264a), BRAID = { color: lin(0xf0b030), rough: 0.5, metal: 0.4 }; A.tube([[0.13, 0.0475], [0.15, 0.0495], [0.2, 0.05], [0.29, 0.0555], [A.L, 0.057]], cloth(0x223763), 0.0022); A.hem(0.046, 0.14, 0.0485, DARKER, 0.003); A.mouth(0.048, 0.049); for (const y of [0.084, 0.104, 0.124]) A.hem(y - 0.0045, y + 0.0045, 0.0512, BRAID, 0.0022); A.K.add(ball(0.0085, 14, 10), A.at(0.064, 0.0515, [-0.3, 0.8, 0.5]).multiply(xf(0, 0, 0, 0, 0, 0, 1, 1, 0.6)), metal(0xffc44a, 0.24));
  } },
  kettle: { hand: metal(0xb8643c, 0.46), metal: true, arm(A) {
    const COPPER = metal(0xd98052, 0.34), HOSE = rubber(0x24282b, 0.62), ribs = (y0, y1, r, n) => A.K.add(lathe(Array.from({ length: n * 6 + 1 }, (_, i) => [r * (1 + 0.1 * Math.cos((i / 6) * TAU)), lerp(y0, y1, i / (n * 6))]), 18), null, HOSE), nut = (y, r, n, s = 0.0052) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; A.K.add(ball(s, 8, 6), xf(Math.sin(a) * r, y, Math.cos(a) * r), SHINE); } };
    A.K.add(ball(0.0305, 18, 12), xf(0, -0.006, 0), SHINE); ribs(0.004, 0.064, 0.03, 4); A.K.add(lathe([[0.03, 0.058], [0.046, 0.058], [0.051, 0.064], [0.05, 0.085], [0.0455, 0.16], [0.043, 0.215], [0.046, 0.222], [0.046, 0.232], [0.034, 0.236]], 24), null, COPPER); A.K.add(ring(0.0508, 0.0055, 28, 8), xf(0, 0.07, 0, Math.PI / 2, 0, 0), SHINE); nut(0.092, 0.0495, 8, 0.0044); nut(0.205, 0.0438, 8, 0.0044); A.K.add(ball(0.047, 20, 14), xf(0, 0.262, 0), SHINE); ribs(0.29, A.L, 0.041, 5);
  } },
  oona: { hand: skinOf(0xf0c4a4), nail: { color: lin(0x7ff4ff), glow: 0.35, rough: 0.2 }, thin: 0.86, arm(A) {
    const SUIT_ = { color: lin(0x5b4a9c), rough: 0.4, look: LOOK.rubber }, SILK = { color: lin(0xd9cdf2), rough: 0.35, look: LOOK.pearl }, VEIL = { color: lin(0x8fd8f0), rough: 0.2, look: LOOK.jelly }, GLOW = { color: lin(0x7ff4ff), glow: 0.55, rough: 0.3 };
    A.tube([[0.026, 0.0272], [0.034, 0.03], [0.1, 0.0335], [0.2, 0.04], [A.L, 0.046]], SUIT_, 0.0008); A.hem(0.06, 0.074, 0.0312, SILK); const frill = (y, r0, r1, l, n) => A.K.add(sheet((u, v) => { const a = u * TAU, r = lerp(r0, r1, v ** 0.8) * (1 + 0.1 * v * Math.sin(a * n)); return [Math.sin(a) * r, y - l * v + 0.007 * v * Math.cos(a * n), -Math.cos(a) * r]; }, n * 7, 5, { two: true }), null, VEIL); frill(0.05, 0.03, 0.056, 0.05, 9); A.hem(0.046, 0.055, 0.0305, SILK); for (let i = 0; i < 4; i++) A.K.add(ball(0.0046 - i * 0.0005, 10, 7), A.at(0.1 + i * 0.034, 0.0335 + i * 0.0022, [-0.1, 0.9, 0.4]), GLOW);
  } },
  // Those who come with the seasons.
  tollan: { hand: knit(0xffb41e), thin: 1.08, arm(A) {
    const SHELL = cloth(0xf2632a), FLEECE = [hairy(0xf6eedf), hairy(0xe6d8c0), hairy(0xfffaf0)]; A.tube(Array.from({ length: 15 }, (_, i) => [lerp(0.074, A.L, i / 14), lerp(0.05, 0.061, i / 14) + (i % 2 ? 0.0055 : -0.003)]), SHELL, 0.0012); fur(A, (t) => [Math.sin(t * TAU) * 0.043, 0.066, -Math.cos(t * TAU) * 0.043], (t) => [Math.sin(t * TAU), -0.3, -Math.cos(t * TAU)], FLEECE, { r: 0.0165, n: 150, l: 0.0125, w: 0.0036, seed: 5, nu: 60, wild: 0.9 });
  } },
  pickle: { hand: skinOf(0x945f40), nail: gloss(0x36d0a4, 0.18), thin: 0.86, arm(A) {
    const CREAM = cloth(0xfff4e4), HOT = gloss(0xf0325f, 0.16), ICING = gloss(0xfff2e2, 0.18), JADE = gloss(0x2cc79a, 0.16); A.tube([[0.084, 0.04], [0.096, 0.0445], [0.15, 0.0445], [0.22, 0.047], [0.3, 0.051], [A.L, 0.053]], CREAM, 0.0026); A.hem(0.046, 0.094, 0.039, cloth(0x4fcfa8), 0.0042); A.mouth(0.048, 0.0395); for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU; A.K.add(ball(0.0066, 11, 8), xf(Math.sin(a) * 0.0295, 0.026 + 0.003 * Math.sin(a), Math.cos(a) * 0.0295), [HOT, ICING, JADE][i % 3]); }   // a bracelet of sweets
  } },
  sprocket: { hand: rubber(0xffc61a, 0.36), thin: 1.03, arm(A) {
    const GLOVE = rubber(0xffc61a, 0.36), BLACK = rubber(0x14171b, 0.5), SHIRT = cloth(0xd6e8e0); A.tube([[0.036, 0.031], [0.07, 0.0365], [0.13, 0.0435], [0.2, 0.0525], [0.222, 0.058]], GLOVE, 0.0014); A.hem(0.05, 0.064, 0.0342, BLACK, 0.0034); A.hem(0.216, 0.23, 0.0585, BLACK, 0.004); A.mouth(0.214, 0.056); A.tube([[0.205, 0.049], [0.24, 0.052], [0.3, 0.055], [A.L, 0.057]], SHIRT, 0.003);
    const q = [[0.1, 0.5], [-0.27, -0.05], [-0.03, -0.05], [-0.13, -0.5], [0.27, 0.1], [0.05, 0.1], [0.24, 0.5]].map(([x, y]) => [x * 0.05, y * 0.05]); A.K.add(profile(q, 0.0035, 0.0012), A.at(0.142, 0.0472, [-0.15, 0.85, 0.5]).multiply(xf(0, 0, 0, 0, -Math.PI / 2, 0)), BLACK);
  } },
  moss: { hand: cloth(0xf2809a), thin: 1.04, arm(A) {
    const SKIN = skinOf(0x6b4430), LINEN = cloth(0xe9dcb8), CORAL = { color: lin(0xff6f61), rough: 0.6 }, TIP = { color: lin(0xffe28a), glow: 0.4, rough: 0.4 }; A.tube([[0.07, 0.032], [0.12, 0.0365], [0.2, 0.0435], [0.27, 0.0455], [A.L, 0.044]], SKIN); A.hem(0.04, 0.086, 0.0358, cloth(0xf2809a), 0.0046); A.mouth(0.082, 0.0365); A.tube([[0.292, 0.0565], [0.305, 0.0605], [0.34, 0.061], [Math.max(0.37, A.L), 0.062]], LINEN, 0.002);
    A.K.push(A.at(A.left ? 0.15 : 0.2, 0.0385, A.left ? [-0.5, 0.8, 0.3] : [0.7, 0.75, 0.2]).multiply(xf(0, 0, 0, Math.PI / 2, 0, 0))); for (const [a, b, c, r] of [[[0, -0.004, 0], [0.002, 0.012, 0.002], [0, 0.026, 0], 0.0062], [[0, 0.024, 0], [0.012, 0.036, 0.002], [0.017, 0.054, 0.006], 0.0044], [[0, 0.024, 0], [-0.01, 0.038, -0.004], [-0.012, 0.06, -0.002], 0.0046], [[0, 0.02, 0], [0.002, 0.032, 0.012], [0.004, 0.044, 0.02], 0.004]]) { A.K.add(tube([a, b, c], (t) => r * (1 - 0.25 * t), 8, 8), null, CORAL); if (r < 0.006) A.K.add(ball(r * 0.88, 10, 7), xf(...c), TIP); } A.K.pop();
  } },
  quill: { hand: skinOf(0x5a3626), nail: skinOf(0x8a5a44), thin: 0.89, arm(A) {
    const NAVY = cloth(0x1f2f7a), GOLD = { color: lin(0xffcf5c), rough: 0.35, metal: 0.55 }, CREAM = cloth(0xf4ead2); A.tube([[0.03, 0.034], [0.036, 0.037], [0.06, 0.038]], CREAM, 0.001); A.mouth(0.028, 0.0335); A.tube([[0.15, 0.047], [0.2, 0.0485], [0.29, 0.0545], [A.L, 0.057]], NAVY, 0.0024); A.hem(0.058, 0.156, 0.0485, cloth(0x141c4c), 0.0036); A.mouth(0.06, 0.0485); for (const y of [0.062, 0.151]) A.hem(y - 0.0045, y + 0.0045, 0.0522, GOLD, 0.0024);
    A.K.push(A.at(0.106, 0.0528, [-0.2, 0.85, 0.5])); for (const [x, y, r] of [[0, 0, 0.0135], [0.026, 0.018, 0.0075], [-0.024, -0.016, 0.0085], [-0.022, 0.02, 0.0055]]) A.K.add(profile(Array.from({ length: 10 }, (_, i) => { const a = TAU / 4 + (i / 5) * Math.PI, k = i % 2 ? r * 0.44 : r; return [Math.cos(a) * k, Math.sin(a) * k]; }), 0.0034, 0.0014), xf(x, y, 0, 0, -Math.PI / 2, 0), metal(0xffc648, 0.22)); A.K.pop();
  } },
  marlow: { hand: skinOf(0xb5713f), nail: skinOf(0xd69a70), thin: 0.96, arm(A) {
    A.tube([[0.05, 0.029], [0.11, 0.034], [0.19, 0.0425], [0.26, 0.0455], [A.L, 0.044]], this.hand); if (A.left) for (const [y, o] of [[0.044, cloth(0xff6b4d)], [0.0535, cloth(0xffcb3d)], [0.063, cloth(0x17a2a6)], [0.0725, cloth(0xfff3da)]]) A.K.add(ring(0.0295 + (y - 0.044) * 0.09, 0.0042, 28, 7), xf(0, y, 0, Math.PI / 2 + 0.08, 0, 0), o);
    else { A.hem(0.036, 0.064, 0.0292, rubber(0x1d2b36)); A.K.push(A.at(0.05, 0.0325, [0.2, 0.85, 0.5])); A.K.add(cyl(0.0175, 0.0185, 0.01, 24), xf(0, 0, 0.004, Math.PI / 2, 0, 0), gloss(0xff6b4d, 0.25)); A.K.add(cyl(0.0145, 0.0145, 0.002, 22), xf(0, 0, 0.0095, Math.PI / 2, 0, 0), gloss(0xfff6e4, 0.2)); for (const [r, l] of [[0.5, 0.0085], [-1.5, 0.0115]]) A.K.add(box(0.0018, l, 0.001), xf(-Math.sin(r) * l * 0.45, Math.cos(r) * l * 0.45, 0.0112, 0, 0, r), rubber(0x1d2b36)); A.K.pop(); }
  } },
  cobble: { hand: { color: lin(0x9a908c), rough: 0.94, look: LOOK.rock }, metal: true, arm(A) {
    const HOT = { color: 0xffffff, look: LOOK.ember, rough: 0.8 }, LAVA = { color: lin(0xff5a0a), glow: 0.31, rough: 0.5 }; A.K.add(cyl(0.027, 0.03, 0.15, 16), xf(0, 0.055, 0), LAVA); A.K.add(cyl(0.036, 0.04, 0.14, 16), xf(0, 0.27, 0), LAVA);
    let s = A.left ? 5 : 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), rock = (c, r, n, o, h) => { const e = egg(...c, ...r), P = Array.from({ length: n }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996 + rnd() * 0.7, w = Math.sqrt(1 - y * y), d = [Math.cos(a) * w, y, Math.sin(a) * w]; return [...d, Math.hypot(d[0] * r[0], d[1] * r[1], d[2] * r[2]) * (1 - 0.2 * (0.55 + 0.9 * rnd())) + d[0] * c[0] + d[1] * c[1] + d[2] * c[2]]; }), pad = (k) => c.map((v, i) => v + k * (r[i] + h)); A.K.add(grow((x, y, z) => { let d = e(x, y, z); for (const p of P) { const q = p[3] - x * p[0] - y * p[1] - z * p[2]; if (q < 0.013 - d || q < 0.0065) d = cut(d, q, 0.0065); } return d; }, pad(-1), pad(1), h), null, o); };
    rock([0, 0.16, 0], [0.066, 0.108, 0.066], 15, HOT, 0.0075); rock([0.004, 0.335, 0.002], [0.074, 0.085, 0.074], 13, this.hand, 0.0095); rock([0, 0.034, 0], [0.047, 0.031, 0.046], 9, this.hand, 0.0065);
  } },
  hob: { hand: rubber(0x231a4a, 0.62), thin: 0.98, arm(A) {
    const CLOAK = cloth(0x4b3b9e), HEM = cloth(0x2b2170), WRAP = cloth(0x9c8cc4), THREAD = { color: lin(0xf2d48a), rough: 0.7 }; A.K.add(loft([[0.11, 0.0385], [0.1, 0.0385], [0.03, 0.0315], [0.02, 0.029]], 26, 22, { fold: (u, v) => 0.0032 * Math.abs(Math.sin(v * 14 + u * Math.PI)) ** 0.5 }), null, WRAP); A.K.add(sheet((u, v) => { const a = u * TAU, r = lerp(0.052, 0.063, v), y = lerp(0.2, 0.088 - 0.014 * (Math.abs(((u * 9) % 1) * 2 - 1) - 0.5), v); return [Math.sin(a) * r, y, -Math.cos(a) * r]; }, 54, 8, { uv: [0.36, 0.11], two: true }), null, CLOAK); A.tube([[0.19, 0.0525], [0.24, 0.0545], [0.3, 0.058], [A.L, 0.06]], CLOAK, 0.003); A.K.add(cyl(0.05, 0.05, 0.002, 20), xf(0, 0.17, 0), { color: 0x060708, rough: 0.95 }); A.hem(0.186, 0.198, 0.0522, HEM, 0.0026);
    A.K.push(A.at(0.142, 0.0575, [-0.1, 0.85, 0.5]).multiply(xf(0, 0, 0, 0, 0, 0.12))); A.K.add(rbox(0.036, 0.034, 0.003, 0.0014, 1), null, cloth(A.left ? 0x2f9a94 : 0xc25a86)); for (let i = 0; i < 4; i++) for (const k of [-0.5, 0.5]) A.K.add(box(i % 2 ? 0.009 : 0.0018, i % 2 ? 0.0018 : 0.009, 0.0016), xf(i === 1 ? 0.018 : i === 3 ? -0.018 : k * 0.018, i === 0 ? 0.017 : i === 2 ? -0.017 : k * 0.017, 0.0018), THREAD); A.K.pop();
  } },
};
// The tools they are drawn with, in arm space.
const tailor = (K, m, L, left) => {
  const turn = new THREE.Matrix4().extractRotation(m).invert();
  return { K, L, left,
    // A forearm or a sleeve: rows of [how far up, how thick]. fold: how deep its creases are.
    tube: (rows, o, fold = 0) => K.add(loft(rows.map(([y, r]) => [y, r]).reverse(), 24, rows.length * 6, fold ? { fold: (u, v) => fold * Math.sin(v * 34 + 1.4 * Math.sin(u * TAU + v * 4)) * (0.4 + 0.6 * v) } : {}), null, o),
    // A cuff or a strap with soft edges.
    hem: (y0, y1, r, o, h = 0.0034) => { const c = Math.min(0.006, (y1 - y0) * 0.3); K.add(loft([[y1, r * 0.98], [y1 - c * 0.15, r + h * 0.7], [y1 - c, r + h], [y0 + c, r + h], [y0 + c * 0.15, r + h * 0.7], [y0, r * 0.98]], 26, 14), null, o); },
    // The dark inside a sleeve.
    mouth: (y, r) => K.add(cyl(r, r, 0.002, 20), xf(0, y + 0.012, 0), DARK),
    // On the side of the arm that faces a direction, standing out from it.
    at: (y, r, to) => { const d = V(to).applyMatrix4(turn), a = Math.atan2(d.x, d.z); return xf(Math.sin(a) * r, y, Math.cos(a) * r, 0, a, 0); } };
};

// ---- all together ------------------------------------------------------------------------------------------------
// The four a skin needs: right on a gun, right round a knife, left under a fore-end, left round a pistol.
export const HOLDS = Object.keys(HANDS);
export function hand(skin, k) {
  const P = personOf(skin) && WEAR[skin], suit = suitOf(skin), C = suit ? suited(suit) : skin && !P ? gloves(skin) : PLAIN, [grip, wrist, elbow, left = false, flip] = HANDS[k], K = new Kit(), G = GRIP[grip], [m, L] = along(wrist, elbow); if (flip) K.push(flip);
  if (!P) blocks(K, G, C.glove); else if (P.metal) blocks(K, G, P.hand); else if (P.block) K.add(rbox(...BLOCK[grip][0], 0.015, 3), xf(...BLOCK[grip][1]), P.hand); else { const back = flip ? flip.clone().invert() : new THREE.Matrix4(), a = V(wrist).applyMatrix4(back), b = V(elbow).applyMatrix4(back); K.add(sculpt(G, a, b, P), null, P.hand); if (P.nail) nails(K, G, P.thin, P.nail); if (P.half) K.add(sculpt(G, a, b, { ...P, till: 0.4, fat: 0.0024 }), null, P.half); }
  if (flip) K.pop(); K.push(m); if (P) P.arm(tailor(K, m, L, left)); else gauntlet(K, L, left, C, suit ? '' : skin); return K.geometry();
}
