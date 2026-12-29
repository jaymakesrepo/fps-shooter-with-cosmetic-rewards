// Victory moves: what a diver does after a win. Each gives the pose for a moment, t seconds after it began.
// Metres and radians, as the diver sees it: x to the right, y up, z behind. Hands are measured from the waist, feet from the floor under the hips.
import { easeInOut, lerp, sat, smooth, TAU } from './util.js';

const S = Math.sin, C = Math.cos, HOP = Math.PI;
// y: hips above or below standing height. rx ry rz: the whole body turned about the hips. lean twist side: from the waist up.
// nod look: the helmet. R L: hands. r l: feet. air: 1 when the feet go with the body and not the floor.
const REST = { y: 0, rx: 0, ry: 0, rz: 0, lean: 0, twist: 0, side: 0, nod: 0, look: 0, air: 0, R: [0.3, 0.02, -0.06], L: [-0.3, 0.02, -0.06], r: [0.12, 0.13, 0.04], l: [-0.12, 0.13, -0.05] };
const blend = (a, b, k) => { const o = {}; for (const n in REST) o[n] = Array.isArray(REST[n]) ? a[n].map((v, i) => lerp(v, b[n][i], k)) : lerp(a[n], b[n], k); return o; };
// Poses on a timeline, [second, what differs from standing easy], eased from one to the next.
const line = (...keys) => { const K = keys.map(([at, p]) => [at, { ...REST, ...p }]); return (t) => { for (let i = 1; i < K.length; i++) if (t < K[i][0]) return blend(K[i - 1][1], K[i][1], smooth(K[i - 1][0], K[i][0], t)); return blend(K[K.length - 1][1], REST, 0); }; };
const leap = (t, a, b, h) => { const s = sat((t - a) / (b - a)); return { s, y: 4 * h * s * (1 - s) }; };
const both = (x, y, z) => ({ R: [x, y, z], L: [-x, y, z] }), feet = (x, y, z) => ({ r: [x, y, z], l: [-x, y, z] });

const SPIN = line([0, {}], [0.34, { y: -0.27, lean: 0.26, twist: -0.6, R: [0.36, 0.16, 0.16], L: [0.02, 0.24, -0.34] }], [0.44, { y: 0.02, R: [0.12, 0.5, -0.33], L: [-0.12, 0.5, -0.33] }], [0.6, { air: 1, R: [0.09, 0.36, -0.28], L: [-0.09, 0.3, -0.28], r: [0.05, 0.1, 0.04], l: [-0.05, 0.1, 0] }], [1.1, { air: 1, R: [0.09, 0.36, -0.28], L: [-0.09, 0.3, -0.28], r: [0.05, 0.1, 0.04], l: [-0.05, 0.1, 0] }], [1.26, { ...both(0.45, 0.4, -0.12), ...feet(0.17, 0.13, 0) }], [1.4, { y: -0.24, lean: 0.2, ...both(0.52, 0.2, -0.1), ...feet(0.2, 0.13, 0) }], [1.68, { y: -0.05, lean: -0.12, twist: 0.3, side: 0.08, R: [0.36, 0.88, -0.1], L: [-0.54, 0.36, -0.08], r: [0.2, 0.13, -0.2], l: [-0.16, 0.13, 0.16], nod: 0.15 }], [2.7, { y: -0.03, lean: -0.1, twist: 0.3, side: 0.05, R: [0.33, 0.91, -0.1], L: [-0.54, 0.34, -0.08], r: [0.2, 0.13, -0.2], l: [-0.16, 0.13, 0.16], nod: 0.15 }], [3, {}]);
const TUCK = { air: 1, lean: 0.5, nod: -0.5, R: [0.19, 0.04, -0.37], L: [-0.19, 0.04, -0.37], ...feet(0.11, 0.53, -0.24) };
const FLIP = line([0, {}], [0.36, { y: -0.36, lean: 0.4, ...both(0.32, 0.02, 0.28) }], [0.48, { y: 0.03, lean: -0.14, ...both(0.24, 0.9, -0.12) }], [0.7, TUCK], [1.04, TUCK], [1.28, { air: 1, lean: 0.12, ...both(0.42, 0.3, -0.2), ...feet(0.13, 0.13, -0.04) }], [1.34, { lean: 0.12, ...both(0.42, 0.3, -0.2), ...feet(0.15, 0.13, -0.03) }], [1.48, { y: -0.3, lean: 0.36, ...both(0.44, 0.24, -0.28), ...feet(0.16, 0.13, -0.03) }], [1.82, { lean: -0.1, nod: 0.2, ...both(0.32, 0.9, -0.08), ...feet(0.16, 0.13, 0) }], [2.3, { y: -0.05, lean: -0.04, nod: 0.2, ...both(0.38, 0.84, -0.08), ...feet(0.16, 0.13, 0) }], [2.8, { lean: -0.1, nod: 0.2, ...both(0.3, 0.91, -0.08), ...feet(0.16, 0.13, 0) }], [3.1, {}]);

// The dance: sixteen steps. Arms folded and heels out, a look round the horizon, then hauling on a rope.
function hornpipe(t) {
  const b = (t * 2.6) % 16, i = Math.floor(b), f = b - i, even = i % 2 === 0, up = 0.07 * S(f * HOP), on = smooth(0, 0.22, f) * (1 - smooth(0.72, 1, f)), p = { ...REST, y: up - 0.05 };
  const step = (x, y, z) => { const k = [lerp(0.09, x, on), 0.13 + up + (y - 0.13) * on, z * on], s = [-0.05, 0.13 + up, 0.03]; if (even) { p.r = k; p.l = s; } else { p.l = [-k[0], k[1], k[2]]; p.r = [-s[0], s[1], s[2]]; } p.side = (even ? 1 : -1) * 0.07 * on; };
  if (i < 8) { step(0.17, 0.19, -0.5); Object.assign(p, { lean: -0.06, twist: (even ? 1 : -1) * 0.12 * on, R: [-0.13, 0.31, -0.27], L: [0.13, 0.35, -0.31] }); }
  else if (i < 12) { step(0.34, 0.24, -0.1); const flip = i >= 10, brow = [0.17, 0.63, -0.29], hip = [-0.27, 0.04, -0.06], m = (v) => [-v[0], v[1], v[2]]; Object.assign(p, flip ? { L: m(brow), R: m(hip) } : { R: brow, L: hip }, { look: (flip ? 0.55 : -0.55) * S(((b - (flip ? 10 : 8)) / 2) * HOP), lean: 0.1 }); }
  else { step(0.2, 0.36, -0.12); const a = S(b * HOP); Object.assign(p, { y: p.y - 0.05, R: [0.05, 0.56 + 0.24 * a, -0.34], L: [-0.05, 0.56 - 0.24 * a, -0.34], lean: 0.1 - 0.16 * Math.abs(a), nod: 0.25 }); }
  return p;
}

const BURST = line([0, {}], [0.28, { y: -0.3, lean: 0.4, ...both(0.1, 0.16, -0.28) }], [0.44, { air: 1, lean: -0.1, nod: 0.25, ...both(0.5, 0.66, -0.04), ...feet(0.4, 0.26, 0.02) }], [0.72, { air: 1, lean: -0.1, nod: 0.25, ...both(0.52, 0.7, -0.04), ...feet(0.42, 0.28, 0.02) }], [0.96, { y: -0.2, lean: 0.14, ...both(0.46, 0.3, -0.1), ...feet(0.18, 0.13, 0) }], [1.3, {}]);

// at: the moment to take its picture. near: how much closer to stand for it.
export const MOVES = {
  corkscrew: { at: 0.86, pose(t) { const q = t % 3, p = SPIN(q), j = leap(q, 0.44, 1.26, 0.78); p.y += j.y; p.ry = -TAU * 2 * easeInOut(j.s); return p; } },
  backflip: { at: 0.87, near: 0.68, pose(t) { const q = t % 3.1, p = FLIP(q), j = leap(q, 0.48, 1.34, 1.06); p.y += j.y; p.rx = TAU * smooth(0.04, 0.96, j.s); return p; } },
  hornpipe: { at: 0.2, pose: hornpipe },
  // Hugging itself and hopping from foot to foot, until it has had enough of that.
  shiver: { at: 0.32, pose(t) { const q = t % 3.7; if (q > 2.4) { const p = BURST(q - 2.4); p.y += leap(q - 2.4, 0.34, 0.9, 0.42).y; return p; } const k = Math.min(1, q / 0.2, (2.4 - q) / 0.2), w = q * TAU * 2.2, j = S(q * 61), up = (v) => Math.max(0, v) * 0.24; return blend(REST, { ...REST, y: -0.06 + 0.03 * Math.abs(S(w)), lean: 0.2, side: 0.022 * j, twist: 0.03 * S(q * 53), nod: -0.12, look: 0.05 * j, R: [-0.16 + 0.006 * j, 0.36, -0.24], L: [0.16 + 0.006 * j, 0.27, -0.26], r: [0.11, 0.13 + up(S(w)), -0.12 * Math.max(0, S(w))], l: [-0.11, 0.13 + up(-S(w)), -0.12 * Math.max(0, -S(w))] }, k); } },
  // Rooted to the spot, and swaying.
  anemone: { at: 0.75, pose(t) { const w = (t * TAU) / 2.6, a = S(w), b = S(w - 0.5), k = smooth(0, 0.6, t); return blend(REST, { ...REST, y: -0.12 - 0.05 * C(w * 2), rz: -0.07 * a, side: -0.32 * a, twist: 0.2 * C(w), look: -0.25 * a, nod: 0.12, R: [0.24 + 0.16 * a, 0.86 - 0.05 * a, -0.14 + 0.1 * C(w)], L: [-0.24 + 0.16 * b, 0.86 + 0.05 * b, -0.14 + 0.1 * C(w - 0.5)], ...feet(0.21, 0.13, 0) }, k); } },
  // Flat on its back in mid-air, hands behind its head.
  float: { at: 3.2, near: 0.86, pose(t) { const k = easeInOut(sat(t / 1.1)), y = 0.05 + 0.05 * S(t * 1.6); return { ...REST, y: y * k + leap(t, 0, 1.1, 0.25).y, rx: 1.4 * k, ry: 0.22 * S(t * 0.45) * k, rz: 0.05 * S(t * 1.1) * k, air: sat(t / 0.25), nod: -0.3 * k, look: 0.25 * S(t * 0.7) * k, R: [lerp(0.3, 0.23, k), lerp(0.02, 0.6, k), lerp(-0.06, 0.2, k)], L: [lerp(-0.3, -0.23, k), lerp(0.02, 0.6, k), lerp(-0.06, 0.2, k)], r: [0.1, 0.07, lerp(0.04, -0.03, k)], l: [lerp(-0.12, 0.02, k), lerp(0.13, 0.42, k), lerp(-0.05, -0.3 + 0.05 * S(t * 4), k)] }; } },
  // Up off the sand, slowly, turning, with its arms out.
  moonrise: { at: 5.5, pose(t) { const q = t % 7.4, k = smooth(0.2, 2.2, q) * (1 - smooth(5.6, 7, q)), a = smooth(0.4, 2.6, q) * (1 - smooth(5.8, 7.2, q)); return { ...REST, y: 0.72 * k + 0.05 * S(q * 1.7) * k, ry: TAU * smooth(0.8, 6.6, q), air: Math.min(1, k * 7), nod: 0.4 * a, lean: -0.14 * a, R: [lerp(0.3, 0.53, a), lerp(0.02, 0.56, a) + 0.05 * S(q * 1.7 - 1) * a, -0.08], L: [lerp(-0.3, -0.53, a), lerp(0.02, 0.56, a) + 0.05 * S(q * 1.7 - 1) * a, -0.08], r: [0.07, lerp(0.13, 0.03, a), 0.06], l: [-0.07, lerp(0.13, 0.08, a), lerp(-0.05, 0.1, a)] }; } },
};
