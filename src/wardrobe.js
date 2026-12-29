// The wardrobe: bodies, cloth, boots, hair and fastenings that more than one person is made with. Who wears what is in cast.js and guests.js.
import * as THREE from 'three';
import { cut, egg, limb, melt, orb } from './clay.js';
import { LOOK, xf } from './kit.js';
import { BONE, shoe, spot } from './people.js';
import { ball, clay, cyl, lin, lock, loft, onto, out, press, RIM, ring, sheet, through, tube, way, wrap } from './tailor.js';
import { clamp, lerp, sat, smooth, TAU } from './util.js';

export const skinOf = (hex) => ({ color: lin(hex), rough: 0.56, look: LOOK.skin });
export const rubber = (hex, rough = 0.6) => ({ color: lin(hex), rough, look: LOOK.rubber }), cloth = (hex) => ({ color: lin(hex), rough: 0.86, look: LOOK.cloth }), knit = (hex) => ({ color: lin(hex), rough: 0.95, look: LOOK.knit }), hairy = (hex) => ({ color: lin(hex), rough: 0.5, look: LOOK.hair }), gloss = (hex, rough = 0.3) => ({ color: lin(hex), rough }), metal = (hex, rough = 0.28) => ({ color: lin(hex), rough, metal: 1 });
export const BRASS = metal(0xe0b060), STEEL = metal(0xc4cbd0, 0.32), LENS = { color: lin(0x2b7f93), rough: 0.06, metal: 0.55 };

// The bare body under the clothes, as one soft shape. p: how broad each part is.
export function flesh({ sh, hw, chest = [0.128, 0.13, 0.088], waist = [0.098, 0.078], hip = [0.126, 0.09, 0.098], arm = [0.046, 0.037, 0.033, 0.024], thigh = [0.07, 0.05], calf = [0.05, 0.034], trap = 0.05 }) {
  const top = egg(0, 1.235, 0.004, ...chest), mid = egg(0, 1.06, 0.004, waist[0], 0.13, waist[1]), low = egg(0, 0.885, 0.008, ...hip), sl = limb([0, 1.36, 0.012], [sh, 1.312, 0.012], trap, arm[0] * 0.98), nk = limb([0, 1.3, 0.01], [0, 1.46, 0.018], 0.052, 0.046);
  const S = Math.sin(0.6), C = Math.cos(0.6), P = (l) => [sh + S * l, 1.305 - C * l, 0.01], u1 = limb(P(0), P(0.14), arm[0], arm[0] * 0.98), u2 = limb(P(0.14), P(0.29), arm[0] * 0.98, arm[1]), f1 = limb(P(0.29), P(0.37), arm[1], arm[2] * 1.06), f2 = limb(P(0.37), P(0.57), arm[2] * 1.06, arm[3]);
  const t1 = limb([hw, 0.84, 0.004], [hw, 0.63, 0], thigh[0], lerp(thigh[0], thigh[1], 0.5)), t2 = limb([hw, 0.63, 0], [hw, 0.455, -0.002], lerp(thigh[0], thigh[1], 0.5), thigh[1]), k1 = limb([hw, 0.455, -0.004], [hw, 0.335, 0.01], thigh[1] * 0.95, calf[0] * 0.9), kb = egg(hw, 0.325, 0.02, calf[0] * 0.95, 0.09, calf[0]), k2 = limb([hw, 0.335, 0.01], [hw, 0.08, 0.004], calf[0] * 0.9, calf[1]);
  const trunk = (x, y, z) => { const a = Math.abs(x); let d = melt(melt(top(x, y, z), mid(x, y, z), 0.06), low(x, y, z), 0.07); d = melt(d, sl(a, y, z), 0.05); return melt(d, nk(x, y, z), 0.05); };
  const armF = (x, y, z) => { const a = Math.abs(x); return melt(melt(u1(a, y, z), u2(a, y, z), 0.02), melt(f1(a, y, z), f2(a, y, z), 0.02), 0.012); }, legF = (x, y, z) => { const a = Math.abs(x); return melt(melt(t1(a, y, z), t2(a, y, z), 0.03), melt(melt(k1(a, y, z), k2(a, y, z), 0.03), kb(a, y, z), 0.03), 0.02); };
  // One piece of clothing: arms as far as `arm` down from the shoulder, legs down to `leg` above the floor, up to `neck`, and `fat` thicker than the skin.
  const wear = ({ arm: al = 0, leg: ll = 0, neck: nl = 1.43, hem = 0, fat = 0.006 }) => (x, y, z) => { const a = Math.abs(x); let d = trunk(x, y, z); if (hem) d = cut(d, y - hem, 0.004); if (ll) d = melt(d, cut(legF(x, y, z), y - ll, 0.004 + fat), 0.035); if (al) d = melt(d, cut(armF(x, y, z), al - (a - sh) * S + (y - 1.305) * C, 0.004 + fat), 0.035); return cut(d - fat, nl - y, 0.004); };
  // Trousers in one piece, down to `leg` above the floor and up to `top`. flare: how much wider they get on the way down. tuck: how much narrower inside a boot. Creased where they bend.
  const slacks = ({ leg: ll, top: tl = 0.95, fat = 0.014, flare = 0, tuck = 0 }) => (x, y, z) => { const c = 0.0028 * Math.sin(y * 118 + z * 26 + Math.sin(x * 40)) * (Math.exp(-(((y - 0.455) / 0.075) ** 2)) + 0.8 * Math.exp(-(((y - ll - 0.03) / 0.05) ** 2)) + 0.55 * Math.exp(-(((y - 0.8) / 0.05) ** 2))); return cut(cut(melt(low(x, y, z), legF(x, y, z), 0.045) - fat - flare * sat((0.84 - y) / (0.84 - ll)) + tuck * smooth(ll + 0.085, ll + 0.03, y) - c, y - ll, 0.004 + fat), tl - y, 0.004); };
  return { trunk, arm: armF, leg: legF, wear, slacks };
}
export const TOP = ['chest', 'uarm0', 'uarm1', 'sho0', 'sho1'], ALL = ['chest', 'hips', 'sho0', 'sho1', 'but0', 'but1', 'uarm0', 'uarm1', 'farm0', 'farm1', 'thigh0', 'thigh1', 'shin0', 'shin1'];
// Work in arm or leg space with a shape that is known in body space.
export const inside = (W, bone, i, f) => { const m = W.R[BONE[bone + i]].clone(), s = i ? -1 : 1, v = new THREE.Vector3(); return (x, y, z) => { v.set(x * s, y, z).applyMatrix4(m); return f(v.x, v.y, v.z); }; };
// A band round an arm or a leg, from y0 to y1 down it.
export function band(W, bone, f, y0, y1, h, o, c = [0, 0], only) { const on = bone[0] === 'u' || bone[0] === 'f' ? W.arm : W.leg; W.sides(bone, on, (i) => { if (only === undefined || only === i) W.K.add(wrap(inside(W, bone, i, f), [c[0], -y0, c[1]], [c[0], -y1, c[1]], 20, 5, { lift: RIM(h) }), null, o); }); }
// Those trousers, cut out and hung on their bones, with an edge round each leg. inside: what shows up the leg.
export function slacks(W, body, o, c, r = 0.0055) { const f = body.slacks(c); W.K.on = W.near('hips', 'but0', 'but1', 'thigh0', 'thigh1', 'shin0', 'shin1'); W.K.add(clay(f, [-0.2, c.leg - 0.01, -0.14], [0.2, (c.top || 0.95) + 0.01, 0.15], 0.0185), null, o); const y0 = 0.86 - c.leg, whole = body.slacks({ leg: 0, fat: c.fat + (c.flare || 0) - (c.tuck || 0) }); W.sides('thigh', W.leg, (i) => { const g = inside(W, 'thigh', i, whole); W.K.add(loop((t) => out(g, [0, -y0 + 0.002, 0], way(t * TAU, 0), -0.002), 22, r), null, o); W.K.add(sheet((u, v) => { const p = out(g, [0, -y0 + 0.006, 0], way(-u * TAU, 0), -0.004); return [p[0] * v, p[1], p[2] * v]; }, 18, 1), null, { color: 0x060708, rough: 0.95 }); }); return whole; }
// A belt or a collar round the body, between two heights.
export const belt = (W, f, y0, y1, h, o, c = [0, 0]) => { W.K.on = W.body; W.K.add(wrap(f, [c[0], y0, c[1]], [c[0], y1, c[1]], 36, 6, { lift: RIM(h, 8) }), null, o); };
// A stripe along the body. path(t): [how far round, how high], w: how wide.
export const stripe = (W, f, path, w, h, o, n = 16) => { W.K.add(sheet((u, v) => { const [a, y, k = 1] = path(v), p0 = out(f, [0, y, 0], way(a * TAU, 0)), r = Math.hypot(p0[0], p0[2]); return out(f, [0, y, 0], way(a * TAU + ((u - 0.5) * w * k) / r, 0), RIM(h)(0, u)); }, 5, n), null, o); };
// How high the edge of the hair is all round a head, from points [how far round from the front in turns, how high].
export const hairline = (...p) => { const f = through(p.map((q) => q[0]), p.map((q) => q[1])); return (a) => { a = Math.abs(((a / TAU + 0.5) % 1 + 1) % 1 - 0.5); return f(a); }; };

// A diving mask pushed up on the forehead. m: where it sits.
export function mask(W, f, m, { frame, skirt, lens = LENS, w = 0.083, h = 0.04 }) {
  const { K } = W, ring2 = (a, k, z) => { const c = Math.cos(a), s = Math.sin(a), p = 0.42, x = Math.sign(c) * Math.abs(c) ** p * w * k, y = Math.sign(s) * Math.abs(s) ** p * h * k; const notch = Math.max(0, -s) * Math.exp(-((x / 0.022) ** 2)) * 0.024 * k * k; return [x, y + notch, z + x * x * 2.6]; };
  K.push(m); K.add(tube(Array.from({ length: 40 }, (_, i) => ring2(-(i / 40) * TAU, 1, 0)), 0.0085, 56, 8, true), null, frame); K.add(tube(Array.from({ length: 40 }, (_, i) => ring2(-(i / 40) * TAU, 0.9, -0.007)), 0.0035, 48, 6, true), null, BRASS);
  K.add(sheet((u, v) => ring2(u * TAU, Math.max(0.001, v) * 0.94, -0.003 - 0.004 * (1 - v * v)), 36, 5), null, lens); K.add(sheet((u, v) => { const q = ring2(-u * TAU, lerp(1.0, 1.06, v), lerp(0.004, 0.046, v)); return q; }, 36, 3, { two: true }), null, skirt); K.pop();
}
// A fin for the feet, blade up. Flat in x and y, facing back.
export function fin(W, m, blade, foot, rib) {
  const { K } = W; K.push(m); const half = (t) => lerp(0.043, 0.088, smooth(0.0, 0.75, t)) * (1 - 0.1 * smooth(0.85, 1, t)), y = (t) => lerp(0.0, 0.36, t), edge = (s) => 0.032 * Math.cos(s * Math.PI * 1.0) ** 2;
  K.add(sheet((u, v) => { const s = u * 2 - 1, t = 1 - v; return [-s * half(t), y(t) + (edge(s) - 0.03) * smooth(0.6, 1, t), 0.004 + 0.018 * (1 - s * s) * (1 - t) * 0.5 + 0.03 * t * t]; }, 12, 14, { two: true }), null, blade);
  for (const s of [-0.93, -0.33, 0.33, 0.93]) K.add(tube(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [-s * half(t), y(t) + (edge(s) - 0.03) * smooth(0.6, 1, t), 0.006 + 0.018 * (1 - s * s) * (1 - t) * 0.5 + 0.03 * t * t]; }), (t) => lerp(0.0085, 0.0045, t), 12, 6), null, rib);
  K.add(clay((x, q, z) => cut(egg(0, -0.05, 0.004, 0.049, 0.1, 0.036)(x, q, z), egg(0, -0.13, 0.022, 0.034, 0.09, 0.028)(x, q, z), 0.008), [-0.06, -0.17, -0.05], [0.06, 0.07, 0.06], 0.012), null, foot); K.pop();
}

// The wrist, seen inside a sleeve.
export const wrist = (W, body, o, from = 0.44) => W.sides('uarm', W.arm, (i) => W.K.add(wrap(inside(W, 'uarm', i, body.arm), [0, -from, 0], [0, -0.575, 0], 14, 3, { lift: 0 }), null, o));
// Cloth that hangs loose from the waist: a skirt, or the tails of a coat. at(a, y): a point of it, a turns round from the front. arc: from where to where.
// n lines of bones run down it from y0 to y1, so that it swings, and the legs push it out.
export function drape(W, { at, y0, y1, arc = [0, 1], n = 8, seg = 3, nu = 40, nv = 12, o, thigh = 0.1, shin = 0.09, soft = 0.14, on = 'hips', top = 0.05, over = 0 }) {
  const { K } = W, whole = arc[1] - arc[0] > 0.999, first = [], k0 = W.chains.length; for (let i = 0; i < n; i++) { const a = lerp(arc[0], arc[1], whole ? i / n : i / (n - 1)), w = a * TAU; first.push(W.chain({ on, pts: Array.from({ length: seg + 1 }, (_, k) => at(a, lerp(y0, y1, k / seg))), out: [Math.sin(w), 0, -Math.cos(w)], thigh, shin, soft, over, carry: 0.9, weight: 6, next: i < n - 1 ? k0 + i + 1 : whole ? k0 : undefined })); }
  const c = at(0.25, y0), d = at(0.75, y0), cz = (at(0, y0)[2] + at(0.5, y0)[2]) / 2, cx = (c[0] + d[0]) / 2;
  const mid = (arc[0] + arc[1]) / 2, share = (x, y, z) => { let a = Math.atan2(x - cx, -(z - cz)) / TAU - mid; a = whole ? a + mid + (a + mid < 0 ? 1 : 0) : a - Math.round(a) + mid; const q = whole ? a * n : clamp(((a - arc[0]) / (arc[1] - arc[0])) * (n - 1), 0, n - 1), i = Math.floor(q) % n, j = whole ? (i + 1) % n : Math.min(n - 1, i + 1), f = q - Math.floor(q), v = clamp((y0 - y) / (y0 - y1), 0, 1) * seg - 0.5, k = clamp(Math.floor(v), 0, seg - 1), k2 = Math.min(seg - 1, k + 1), g = v < 0 ? 0 : clamp(v - k, 0, 1), h = smooth(y0 + top * 0.3, y0 - top, y); return h <= 0 ? [BONE[on], 1] : [first[i] + (g > 0.5 ? k2 : k), h * (1 - f), first[j] + (g > 0.5 ? k2 : k), h * f, first[f > 0.5 ? j : i] + (g > 0.5 ? k : k2), h * (g > 0.5 ? 1 - g : g), BONE[on], 1 - h]; };
  K.on = share; if (o) K.add(sheet((u, v) => at(lerp(arc[0], arc[1], u), lerp(y0 + top * 0.4, y1, v)), nu, nv, { uv: [0.95 * (arc[1] - arc[0]), y0 - y1], two: true }), null, o); return share;
}
// Tufts of hair in rows. rows: [how high, how many, how long, how wide, how far they stand up, first turn, last turn].
export function tufts(W, head, rows, o, { C = [0, 0.2, 0], seed = 3, sweep = 0.3, wild = 0.5, crown = way(Math.PI, 1.25) } = {}) {
  let q = seed; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, r = () => rnd() * 2 - 1; q = (seed * 7919) % 2147483647; for (let i = 0; i < 5; i++) rnd();
  for (const [e, n, l0, w, up, a0 = 0, a1 = 1] of rows) for (let i = 0; i < n; i++) {
    const a = lerp(a0, a1, (i + 0.5) / n + (r() * 0.25 * wild) / n) * TAU, el = e + r() * 0.08 * wild, d = way(a, el), p = out(head, C, d, 0.006), l = l0 * (1 + r() * 0.28 * wild), t = [d[0] - crown[0] * 0.9, d[1] - crown[1] * 0.9 - 0.15, d[2] - crown[2] * 0.9], k = t[0] * d[0] + t[1] * d[1] + t[2] * d[2]; for (let c = 0; c < 3; c++) t[c] -= d[c] * k; const m = Math.hypot(...t) || 1; for (let c = 0; c < 3; c++) t[c] /= m;
    const s = [d[1] * t[2] - d[2] * t[1], d[2] * t[0] - d[0] * t[2], d[0] * t[1] - d[1] * t[0]], sw = (sweep + r() * 0.5 * wild) * l, u = up * (1 + r() * 0.5 * wild), at = (x, h, z) => [0, 1, 2].map((c) => p[c] + t[c] * x + d[c] * h + s[c] * z);
    W.K.add(lock([at(-l * 0.12, -0.006, 0), at(l * 0.3, u, sw * 0.15), at(l * 0.7, u * 1.05, sw * 0.5), at(l, u * 0.55 + r() * 0.012 * wild, sw)], w * (1 + r() * 0.2 * wild), w * 0.42, { nu: 7, nv: 7, id: i * 1.7 + e * 5, mid: C }), null, typeof o === 'function' ? o(i, e) : o);
  }
}
// A trimming of fur along a line. at(t): a point of it, to(t): which way it lies there. r: how thick a roll of it there is, n, l, w: how many tufts stand out of that, how long and how wide.
export function fur(W, at, to, o, { r = 0.018, n = 50, l = 0.03, w = 0.009, seed = 4, wild = 0.6, closed = true, nu = 72 } = {}) {
  let q = (seed * 7919) % 2147483647; const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647) * 2 - 1, P = new THREE.Vector3(), D = new THREE.Vector3(), S = new THREE.Vector3(), N = new THREE.Vector3(), here = (t) => { P.set(...at(t)); D.set(...to(t)).normalize(); S.set(...at(t + 0.01)).sub(P).normalize(); N.crossVectors(D, S).normalize(); D.crossVectors(S, N); }; rnd(); rnd();
  if (r) { let L = 0; for (let i = 0; i < 24; i++) L += Math.hypot(...at(i / 24).map((v, c) => v - at((i + 1) / 24)[c])); K0(W.K, (u, v) => { here(u); const a = v * TAU, k = r * (1 + 0.13 * Math.sin(u * TAU * 13 + a * 2) + 0.1 * Math.sin(u * TAU * 29 + a) + 0.07 * Math.sin(u * TAU * 47 - a * 3)), C = Math.cos(a) * k, s = Math.sin(a) * k; return [P.x + D.x * C + N.x * s, P.y + D.y * C + N.y * s, P.z + D.z * C + N.z * s]; }, nu, 10, [L * 1.6, r * 3], o[0]); }
  for (let i = 0; i < n; i++) { const t = (i + 0.5 + rnd() * 0.4) / n; here(closed ? t : Math.min(0.985, t)); const a = rnd() * 1.25, C = Math.cos(a), s = Math.sin(a), k = l * (1 + rnd() * 0.35), b = rnd() * wild, X = [D.x * C + N.x * s, D.y * C + N.y * s, D.z * C + N.z * s], go = (h, e) => [P.x + X[0] * (r * 0.55 + k * h) + S.x * k * b * e, P.y + X[1] * (r * 0.55 + k * h) + S.y * k * b * e, P.z + X[2] * (r * 0.55 + k * h) + S.z * k * b * e], f = [N.x * C - D.x * s, N.y * C - D.y * s, N.z * C - D.z * s]; W.K.add(lock([go(0, 0), go(0.4, 0.15), go(0.75, 0.5), go(1.1, 1)], w * (1 + rnd() * 0.3), w * 0.7, { nu: 5, nv: 5, mid: [P.x - f[0], P.y - f[1], P.z - f[2]], id: i * 1.3 }), null, o[i % o.length]); }
}
const K0 = (K, f, nu, nv, uv, o) => K.add(sheet(f, nu, nv, { uv }), null, o);
// Rubber boots with a tall leg, top: how high they come.
export function wellies(W, colour, sole, trim, { top = 0.31, r = 0.06, toe } = {}) {
  shoe(W, { upper: colour, sole, toe, high: 0.05, wide: 1.06, long: 1.02, thick: 0.03, fat: 1.08 }); const y = (h) => 0.455 - h;
  W.sides('shin', W.leg, () => { W.K.add(loft([[-y(top), r * 1.02], [-y(lerp(0.12, top, 0.6)), r * 0.98, r * 0.98, r * 1.05], [-y(0.14), r * 0.86, r * 0.86, r * 0.92, 0, 0.008], [-y(0.075), r * 0.86, r * 0.9, r * 0.9, 0, 0.014]], 22, 10), null, colour); W.K.add(ring(r * 0.99, 0.0065, 26, 7), xf(0, -y(top) + 0.002, 0.002, Math.PI / 2, 0, 0), trim || colour); W.K.add(cyl(r * 0.98, r * 0.98, 0.003, 20), xf(0, -y(top) - 0.006, 0.002), { color: 0x050607, rough: 0.9 }); });
}
export const denim = (hex) => ({ color: lin(hex), rough: 0.88, look: LOOK.cloth });

// The edge of an opening cut into a hood: for a turn round it, the point where the two shapes meet. c, r: the middle and size of what was cut away.
export const edgeOf = (f, c, r) => (t) => { const S = Math.sin(t * TAU), C = Math.cos(t * TAU), at = (w) => [c[0] + r[0] * Math.sin(w) * S, c[1] + r[1] * Math.sin(w) * C, c[2] - r[2] * Math.cos(w)]; let lo = 0.05, hi = Math.PI - 0.05; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (f(...at(m)) > 0) lo = m; else hi = m; } return at((lo + hi) / 2); };
export const loop = (f, n, r, k = 1) => tube(Array.from({ length: n }, (_, i) => f(i / n)), r, Math.round(n * 1.6 * k), 8, true);
// Glasses: two round frames, a bridge and the arms back to the ears.
export function glasses(W, o, { r = 0.041, x = 0.0465, y = 0.184, z = -0.128, t = 0.0036, ear = 0.119 } = {}) {
  const { K } = W; for (const s of [1, -1]) { K.add(ring(r, t, 30, 7), xf(s * x, y, z, 0.04, -s * 0.13, 0), o); K.add(tube([[s * (x + r * 0.97), y + 0.008, z + 0.008], [s * (ear - 0.004), y + 0.012, z + 0.045], [s * ear, y + 0.008, -0.01], [s * (ear + 0.001), y - 0.01, 0.022]], t * 0.8, 16, 6), null, o); } K.add(tube([[-(x - r * 0.95), y + 0.006, z - 0.002], [0, y + 0.012, z - 0.008], [x - r * 0.95, y + 0.006, z - 0.002]], t * 0.9, 8, 6), null, o);
}
// Lines in an older face: from the nose to the corners of the mouth, and beside the eyes.
export function lines(K, head, hex) { const o = { color: lin(hex), rough: 0.6, look: LOOK.skin }; for (const s of [1, -1]) { K.add(tube([[0.026, 0.146], [0.036, 0.132], [0.042, 0.115], [0.041, 0.102]].map(([x, y]) => onto(head, s * x, y, 0.0002)), (t) => 0.0017 * Math.sin(Math.PI * Math.min(1, t + 0.12)), 12, 5), null, o); for (const [y0, y1] of [[0.186, 0.193], [0.179, 0.177], [0.171, 0.162]]) K.add(tube([[0.0835, y0], [0.093, (y0 + y1) / 2], [0.1, y1]].map(([x, y]) => press(head, [s * x, y, -0.05], 0.0002)), (t) => 0.0013 * (1 - t * 0.7), 6, 5), null, o); } }

// A flat strap lying on a shape, through points near it.
export function strap(W, f, pts, w, h, o, n = 26) {
  const c = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...press(f, q, 0)))), P = new THREE.Vector3(), T = new THREE.Vector3(), O = new THREE.Vector3(), X = new THREE.Vector3(), e = 0.003, len = c.getLength();
  W.K.add(sheet((u, v) => { c.getPoint(v, P); c.getTangent(v, T); O.set(f(P.x + e, P.y, P.z) - f(P.x - e, P.y, P.z), f(P.x, P.y + e, P.z) - f(P.x, P.y - e, P.z), f(P.x, P.y, P.z + e) - f(P.x, P.y, P.z - e)).normalize(); X.crossVectors(T, O).normalize(); const k = (u - 0.5) * w; return press(f, [P.x + X.x * k, P.y + X.y * k, P.z + X.z * k], 0.0008 + h * (1 - Math.abs(u * 2 - 1) ** 6)); }, 5, n, { uv: [w, len] }), null, o);
}
// A plait: two rows of knots that lean into each other, down a line of bones, tied off at the end.
export function plait(W, { pts, r, o, tie, n = 11 }) {
  const on = W.string({ on: 'head', pts, soft: 0.11, weight: 4 }), c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), P = new THREE.Vector3(), T = new THREE.Vector3(); W.K.on = on;
  for (let i = 0; i < n; i++) { const t = i / n, s = i % 2 ? 1 : -1, k = r * lerp(1.05, 0.72, t); c.getPoint(t * 0.93, P); c.getTangent(t * 0.93, T); W.K.add(ball(1, 12, 9), new THREE.Matrix4().compose(new THREE.Vector3(P.x + s * k * 0.3, P.y, P.z), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), T).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), s * 0.62)), new THREE.Vector3(k * 0.82, k * 1.25, k * 0.86)), { ...o, uv: [0.14, 0.12] }); }
  c.getPoint(0.95, P); W.K.add(ring(r * 0.55, r * 0.28, 16, 7), xf(P.x, P.y, P.z, Math.PI / 2, 0, 0), tie); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; c.getPoint(1, P); W.K.add(lock([[P.x, P.y + r * 0.8, P.z], [P.x + Math.cos(a) * r * 0.4, P.y, P.z + Math.sin(a) * r * 0.4], [P.x + Math.cos(a) * r * 0.25, P.y - r * 1.7, P.z + Math.sin(a) * r * 0.25]], r * 0.42, r * 0.3, { nu: 6, nv: 6, mid: [P.x, P.y, P.z], id: i }), null, o); }
}

// A drop of red on the end of a nose.
export const spot2 = (K, head) => spot(K, head, 0, 0.147, 0.02, 0xe2a680, 0xd8483a, 0.5);
// Hair that hangs and swings: a bundle of locks along a line of bones.
export function tail(W, { on, pts, r, colors, n, from = 0.62, shape }) {
  const { K } = W, at = pts.map((p) => new THREE.Vector3(...p)), L = at.length - 1, len = [0]; for (let i = 1; i <= L; i++) len.push(len[i - 1] + at[i].distanceTo(at[i - 1])); K.on = W.string({ on, pts });
  const c = new THREE.CatmullRomCurve3(at), T = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), N = new THREE.Vector3(), P = new THREE.Vector3(), fat = shape || ((t) => (0.55 + 0.6 * Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.1))) * (1 - 0.6 * t * t));
  for (let k = 0; k < n; k++) { const a = (k / n) * TAU, q = []; for (let i = 0; i <= 8; i++) { const t = (i / 8) * (k ? 1 - 0.06 * ((k * 5) % 4) : 1); c.getPoint(t, P); c.getTangent(t, T); N.crossVectors(X, T).normalize(); const R = r * fat(t) * (k ? 0.55 : 0.1); q.push([P.x + X.x * Math.cos(a) * R + N.x * Math.sin(a) * R, P.y + N.y * Math.sin(a) * R, P.z + N.z * Math.sin(a) * R]); }
    const lk = (v0, v1, o) => { const full = new THREE.CatmullRomCurve3(q.map((p) => new THREE.Vector3(...p))), O = new THREE.Vector3(), X2 = new THREE.Vector3(); return W.K.add(sheet((u, v) => { const t = lerp(v0, v1, v), w = u * TAU; full.getPoint(t, P); full.getTangent(t, T); O.copy(P).sub(c.getPoint(t, new THREE.Vector3())); if (O.lengthSq() < 1e-8) O.set(0, 0, 1); O.addScaledVector(T, -O.dot(T)).normalize(); X2.crossVectors(O, T).normalize(); const R = r * (0.62 + 0.12 * ((k * 3) % 3)) * (0.6 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.08))) * Math.max(0, 1 - t ** 5) ** 0.7, x = Math.sin(w) * R, y = Math.cos(w) * R * 0.62; return [P.x + X2.x * x + O.x * y, P.y + X2.y * x + O.y * y, P.z + X2.z * x + O.z * y]; }, 9, 12, { uv: [0.2, len[L] * (v1 - v0)], uv0: [(k * 0.31) % 1, v0 * len[L]] }), null, o); };
    lk(0, from, hairy(colors[0])); lk(from, 1, { ...hairy(colors[1]), color2: lin(colors[0]) }); }
}
