// People: what every person is made of. One skin over a skeleton that takes the same poses as the brass divers,
// with a face, hair, hands and clothes cut for each of them. Who they are is in cast.js.
import * as THREE from 'three';
import { cut, egg, limb, melt, orb } from './clay.js';
import { LOOK, xf } from './kit.js';
import { ball, clay, cyl, dome, lin, loft, onto, out, RIM, sheet, tube } from './tailor.js';
import { clamp, lerp, sat, smooth, TAU } from './util.js';

// ---- the skeleton ---------------------------------------------------------------------------------
export const BONE = Object.fromEntries(['hips', 'chest', 'head', 'uarm0', 'farm0', 'hand0', 'uarm1', 'farm1', 'hand1', 'thigh0', 'shin0', 'foot0', 'thigh1', 'shin1', 'foot1', 'lids', 'sho0', 'sho1', 'but0', 'but1'].map((k, i) => [k, i]));   // 0 is the right-hand side. sho and but turn half as far as the arm or leg they are at the top of, so that shoulders and hips keep their shape
export const LEAD = 20, NECK = 1.395, SPREAD = 0.6, UA = 0.29, FA = 0.27, TH = 0.405, SH = 0.385;   // LEAD: where the bones that swing begin
const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
// Standing with arms a little out from the sides: how everybody is modelled, in metres from the floor under the hips.
export function rest({ sh = 0.2, hw = 0.095, eye = [0.186, -0.084] }) {
  const m = [at(0, 0.89, 0), at(0, 0.92, 0), at(0, NECK, 0)];
  for (const s of [1, -1]) { const S = Math.sin(SPREAD) * s, C = Math.cos(SPREAD), X = new THREE.Vector3(C, S, 0), Y = new THREE.Vector3(-S, C, 0), Z = new THREE.Vector3(0, 0, 1); for (const l of [0, UA, UA + FA]) m.push(new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(s * sh + S * l, 1.305 - C * l, 0.01)); }
  for (const s of [1, -1]) m.push(at(s * hw, 0.86, 0), at(s * hw, 0.86 - TH, 0), at(s * hw, 0.86 - TH - SH, 0));
  m.push(at(0, NECK + eye[0], eye[1])); for (const i of [3, 6, 9, 12]) m.push(m[i].clone()); return m;
}
// Shares for a limb that bends: a sleeve or a trouser leg, by how far down it a point is.
const joint = (a, b, y, mid, soft) => { const k = smooth(mid + soft, mid - soft, y); return k <= 0 ? [a, 1] : k >= 1 ? [b, 1] : [a, 1 - k, b, k]; };

// Where each bone's part of the body runs from and to, and how thick it is there.
function SPAN(k, R) { const p = (i) => new THREE.Vector3().setFromMatrixPosition(R[i]).toArray(), i = BONE[k], n = k.slice(0, -1); return n === 'uarm' ? [p(i), p(i + 1), 0.052] : n === 'farm' ? [p(i), p(i + 1), 0.045] : n === 'thigh' ? [p(i), p(i + 1), 0.08] : n === 'shin' ? [p(i), p(i + 1), 0.058] : n === 'sho' ? [p(i), p(i).map((q, j) => q + (j ? 0 : 1e-3)), 0.052] : n === 'but' ? [p(i), p(i).map((q, j) => q + (j ? 0 : 1e-3)), 0.085] : k === 'hips' ? [[0, 0.8, 0], [0, 0.92, 0], 0.125] : k === 'chest' ? [[0, 1.0, 0], [0, 1.33, 0], 0.125] : [[0, 1.43, 0], [0, 1.6, 0], 0.09]; }

// A place to build one person in. P: what is particular to them.
export function place(K, P) {
  const R = rest(P), inv = R.map((m) => m.clone().invert()), v = new THREE.Vector3(), local = (i, x, y, z) => v.set(x, y, z).applyMatrix4(inv[i]);
  const W = {
    K, P, R,
    body: (x, y, z) => joint(BONE.chest, BONE.hips, y, 0.945, 0.05),
    // For whatever covers several bones at once: each pulls harder the nearer it is, for how thick that part of the body is.
    near(...names) {
      const S = names.map((k) => { const i = BONE[k], [a, b, r] = SPAN(k, R); return [i, a, b, r]; }), d = [];
      return (x, y, z) => { d.length = 0; for (const [i, a, b, r] of S) { const u = b[0] - a[0], v = b[1] - a[1], w = b[2] - a[2], t = clamp(((x - a[0]) * u + (y - a[1]) * v + (z - a[2]) * w) / (u * u + v * v + w * w), 0, 1), q = ((x - a[0] - u * t) ** 2 + (y - a[1] - v * t) ** 2 + (z - a[2] - w * t) ** 2) / (r * r) + 0.02; d.push([i, 1 / (q * q * q)]); } d.sort((p, q) => q[1] - p[1]); const o = [], top = d[0][1]; for (let k = 0; k < 4 && k < d.length; k++) if (d[k][1] > top * 0.01) o.push(d[k][0], d[k][1]); return o; };
    },
    neck: (x, y, z) => joint(BONE.head, BONE.chest, y, NECK + 0.02, 0.05),
    arm: (i) => (x, y, z) => joint(BONE[`uarm${i}`], BONE[`farm${i}`], local(BONE[`uarm${i}`], x, y, z).y, -UA, 0.05),
    leg: (i) => (x, y, z) => joint(BONE[`thigh${i}`], BONE[`shin${i}`], y, 0.86 - TH, 0.06),
    // Do something on the right, then the same mirrored on the left. In arm and leg space down is -y, forward -z and outward +x.
    sides(bone, on, f) { for (const i of [0, 1]) { K.on = typeof on === 'function' ? on(i) : BONE[`${bone}${i}`]; K.push(R[BONE[`${bone}${i}`]]); if (i) K.push(new THREE.Matrix4().makeScale(-1, 1, 1)); f(i); if (i) K.pop(); K.pop(); } },
    // Something that hangs and swings: a line of bones through pts, held at the first of them. Gives back the first bone's number.
    close: 1, chains: [], chain(c) { const first = LEAD + W.chains.reduce((n, q) => n + q.pts.length - 1, 0); W.chains.push({ ...c, on: BONE[c.on], first }); return first; },
    // The same, and which of its bones a point near the line goes with, sliding from each to the next.
    string(c) { const first = W.chain(c), at = c.pts.map((p) => new THREE.Vector3(...p)), L = at.length - 1, d = new THREE.Vector3(), q = new THREE.Vector3(), v = new THREE.Vector3(); return (x, y, z) => { v.set(x, y, z); let b = 0, bd = 1e9, bt = 0; for (let i = 0; i < L; i++) { d.subVectors(at[i + 1], at[i]); const t = clamp(q.subVectors(v, at[i]).dot(d) / d.lengthSq(), 0, 1), e = q.copy(at[i]).addScaledVector(d, t).distanceToSquared(v); if (e < bd) { bd = e; b = i; bt = t; } } const k = b + bt - 0.5, i0 = clamp(Math.floor(k), 0, L - 1), i1 = Math.min(L - 1, i0 + 1), f = clamp(k - i0, 0, 1); return i0 === i1 || f === 0 ? [first + i0, 1] : [first + i0, 1 - f, first + i1, f]; }; },
    head(f) { K.on = BONE.head; K.push(R[BONE.head]); f(); K.pop(); },
    in(bone, f) { K.on = BONE[bone]; K.push(R[BONE[bone]]); f(); K.pop(); },
  };
  return W;
}

// ---- faces ------------------------------------------------------------------------------------------
// Everything is measured from the neck, looking along -z.
const DARKLINE = lin(0x2a1712), WHITE = lin(0xf4f1ea);
export function face(W, o) {
  const { K } = W, { tone, wide = 1, jaw = 1, chin = 1, cheek = 1, nose = 1, ear = 1, neck = 0.047, ex = 0.0445, er = 0.0345, up = 0.5, low = 0.6, lash = 0.0024, wing = 0, iris = 0x4a2a18, look = [0.05, 0], brow = {}, lips, smile = 0.008, mouth = 0.031, blush = 0.35, lidTone } = o, [ey, ez] = W.P.eye || [0.186, -0.084], skin = { color: lin(tone), rough: 0.56, look: LOOK.skin }, dim = (k, r = 1) => { const c = lin(tone); return (Math.min(255, Math.round((c >> 16 & 255) * k * r)) << 16) | (Math.round((c >> 8 & 255) * k) << 8) | Math.round((c & 255) * k); };
  const skull = egg(0, 0.216, 0.014, 0.116 * wide, 0.12, 0.128), low1 = egg(0, 0.136, -0.014, 0.088 * jaw * wide, 0.08, 0.1), ch = egg(0, 0.073, -0.08, 0.027 * chin, 0.023 * chin, 0.026 * chin), ck = egg(0.054 * wide, 0.142, -0.066, 0.037 * cheek, 0.032 * cheek, 0.035), bridge = limb([0, 0.186, -0.107], [0, 0.15, -0.126], 0.0085, 0.0135 * nose), tip = orb(0, 0.147, -0.131 - 0.004 * nose, 0.0165 * nose), wingN = orb(0.0125 * nose, 0.143, -0.121, 0.0105 * nose), ridge = limb([0.018, 0.219, -0.106], [0.072, 0.216, -0.084], 0.015, 0.011), stem = limb([0, 0.13, 0.03], [0, -0.075, 0.022], neck, neck * 1.12), lobe = egg(0.121 * wide, 0.176, 0.008, 0.0125, 0.034 * ear, 0.023 * ear, -0.25), shell = egg(0.132 * wide, 0.18, 0.001, 0.0085, 0.0215 * ear, 0.0125 * ear, -0.25), lipU = limb([0.004, 0.1135, -0.112], [mouth * 0.8, 0.112 + smile * 0.5, -0.1], 0.0088, 0.004);
  const f = (x, y, z) => { const a = Math.abs(x); let d = melt(skull(x, y, z), low1(x, y, z), 0.075); d = melt(d, ch(x, y, z), 0.055); d = melt(d, ck(a, y, z), 0.045); d = melt(d, ridge(a, y, z), 0.03); d = melt(d, melt(bridge(x, y, z), melt(tip(x, y, z), wingN(a, y, z), 0.008), 0.018), 0.016); d = melt(d, lipU(a, y, z), 0.02); d = melt(d, stem(x, y, z), 0.022); if (a > 0.09) d = cut(melt(d, lobe(a, y, z), 0.012), shell(a, y, z), 0.008); return d; };
  K.on = (x, y, z) => W.neck(x, y, z); K.push(W.R[BONE.head]); K.add(clay(f, [-0.16, -0.085, -0.175], [0.16, 0.36, 0.17], 0.0105), null, skin); K.on = BONE.head;
  // Eyes: a white, a coloured disc with a dark edge, and two lights in it. The lids are shells that turn about one level line.
  const cap = (r, a, yaw, pitch, o2) => K.add(dome(r, 20, 4, a), xf(0, 0, 0, -Math.PI / 2 + pitch, yaw, 0), o2), bright = lin(iris), deep = (bright >> 1) & 0x7f7f7f, R = er * 1.075;
  const lid = (a0, a1) => sheet((u, v) => { const b = lerp(0.1, Math.PI - 0.1, u), a = lerp(a0, a1, v); return [-Math.cos(b) * R, Math.sin(b) * Math.sin(a) * R, -Math.sin(b) * Math.cos(a) * R]; }, 12, 7), edge = (s, a, ext) => { const p = []; for (let i = 0; i <= 12; i++) { const b = lerp(0.2, Math.PI - 0.2, i / 12), k = 1.012; p.push([-Math.cos(b) * R * k * s, Math.sin(b) * Math.sin(a) * R * k, -Math.sin(b) * Math.cos(a) * R * k]); } if (ext) { const q = p[p.length - 1]; p.push([q[0] + s * ext * 0.7, q[1] + ext * 0.62, q[2] + ext * 0.25]); } return p; };
  for (const s of [1, -1]) {
    K.push(xf(s * ex, ey, ez)); K.add(ball(er, 18, 12), null, { color: WHITE, rough: 0.12 }); const y = -s * look[0], p = look[1];
    cap(er * 1.008, 0.66, y, p, { color: (deep >> 2) & 0x3f3f3f, rough: 0.1 }); cap(er * 1.018, 0.585, y, p, { color: bright, color2: deep, rough: 0.1 }); cap(er * 1.026, 0.3, y, p, { color: 0x020102, rough: 0.05 }); cap(er * 1.04, 0.125, y + 0.24, p + 0.26, { color: 0xffffff, rough: 0.1, glow: 0.42 }); cap(er * 1.036, 0.07, y - 0.24, p - 0.24, { color: 0xffffff, rough: 0.1, glow: 0.25 });
    const lids = { color: lidTone ? lin(lidTone) : dim(0.86, 1.04), rough: 0.5, look: LOOK.skin }; K.add(lid(-low, -2), null, lids); K.on = BONE.lids; K.add(lid(up, 2.3), null, lids); const line = edge(s, up, wing); K.add(tube(line, (t) => lash * (0.55 + 0.75 * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.7) * (wing && t > 0.93 ? (1 - t) / 0.07 * 0.8 + 0.12 : 1), 22, 6), null, { color: DARKLINE, rough: 0.6 }); K.on = BONE.head; K.pop();
  }
  W.close = (up + low) * 0.97;   // how far the lids turn to shut
  // Brows, nose and mouth lie on the skin, wherever that turns out to be.
  const { color: bc = 0x2c1a12, thick = 0.0056, lift = 0.0, arch = 0.006, in: b0 = 0.02, out: b1 = 0.074, flat = 0.55, tilt = 0 } = brow, by = ey + er * 1.22 + lift;
  for (const s of [1, -1]) { const p = []; for (let i = 0; i <= 7; i++) { const t = i / 7, x = lerp(b0, b1, t) * wide; p.push(onto(f, s * x, by + arch * Math.sin(Math.PI * Math.min(1, t * 1.25)) - 0.012 * t * t + tilt * (0.5 - t), thick * 0.35)); } K.add(tube(p, (t) => thick * (0.72 + 0.5 * Math.sin(Math.PI * Math.min(1, t + 0.25))) * (1 - 0.72 * smooth(0.55, 1, t)), 16, 6), null, { color: lin(bc), rough: 0.8, look: LOOK.hair, uv: [0.2, 0.2] }); }
  const my = 0.111, line = (k, dy, lift2) => { const p = []; for (let i = 0; i <= 10; i++) { const t = i / 5 - 1; p.push(onto(f, t * mouth * k, my + dy + smile * t * t, lift2)); } return p; };
  if (!o.grin) {
    if (lips) { const L = { color: lin(lips), rough: 0.34, look: LOOK.skin }; K.add(tube(line(0.9, 0.0036, 0.0002), (t) => 0.0052 * Math.sin(Math.PI * t) ** 0.55 * (1 - 0.16 * Math.exp(-(((t - 0.5) / 0.07) ** 2))), 20, 7), null, L); K.add(tube(line(0.78, -0.0052, 0.0002), (t) => 0.0066 * Math.sin(Math.PI * t) ** 0.6, 20, 7), null, L); }
    K.add(tube(line(1, 0, 0.0016 + (lips ? 0.0014 : 0)), (t) => 0.0018 * (0.35 + 0.65 * Math.sin(Math.PI * t) ** 0.5), 20, 5), null, { color: dim(0.16, 1.3), rough: 0.7 });
  } else { const { open = 0.017, gap = 0 } = o.grin, m = (u, v, k = 1, off = 0.0012) => { const t = u * 2 - 1, e = Math.sqrt(Math.max(0, 1 - t * t)); return onto(f, t * mouth * k, my + 0.004 + smile * t * t - open * e * v, off); }; K.add(sheet((u, v) => m(u, v), 16, 5), null, { color: lin(0x5a1518), rough: 0.5 }); K.add(sheet((u, v) => m(u * 0.94 + 0.03, 0.04 + v * 0.42, 0.98, 0.0026), 18, 3), null, { color: lin(0xfaf6ec), rough: 0.2 }); if (gap) K.add(sheet((u, v) => m(0.5 + gap + (u - 0.5) * 0.045, 0.02 + v * 0.46, 1, 0.0034), 2, 2), null, { color: lin(0x5a1518), rough: 0.5 }); K.add(tube(Array.from({ length: 11 }, (_, i) => m(i / 10, 1, 1.02, 0.001)), (t) => 0.0032 * Math.sin(Math.PI * t) ** 0.5, 20, 6), null, { color: lin(lips || 0xc4705c), rough: 0.4, look: LOOK.skin }); }
  if (blush) for (const s of [1, -1]) spot(K, f, s * 0.066 * wide, 0.137, 0.024, tone, 0xe85a4a, blush);
  if (o.freckles) { let q = 7; const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, x = s * (0.018 + rnd() * 0.062), y = 0.136 + rnd() * 0.034 - Math.abs(x) * 0.1; K.add(sheet((u, v) => { const a = u * TAU, r = v * (0.0016 + (i % 3) * 0.0005); return onto(f, x + Math.cos(a) * r, y + Math.sin(a) * r, 0.0007); }, 6, 1), null, { color: lin(o.freckles), rough: 0.6, look: LOOK.skin }); } }
  K.pop(); return f;
}
// A soft patch of colour on the skin, strongest in the middle.
export function spot(K, f, x, y, r, from, to, k) { const a = lin(from), b = lin(to), mix = (t) => [16, 8, 0].reduce((s, q) => s | (Math.round(lerp(a >> q & 255, b >> q & 255, t)) << q), 0); for (let i = 0; i < 4; i++) { const r0 = (i / 4) * r, r1 = ((i + 1) / 4) * r; K.add(sheet((u, v) => { const w = u * TAU, q = lerp(r0, r1, v); return onto(f, x + Math.cos(w) * q * 1.15, y + Math.sin(w) * q * 0.85, 0.0004 * (4 - i) * 0.4 + 0.0002); }, 14, 1), null, { color: mix(k * (1 - (i + 0.5) / 4) ** 1.3), rough: 0.56, look: LOOK.skin }); } }

// ---- hands, sleeves, legs and shoes --------------------------------------------------------------------
// A hand closed round something, the thumb in front. fingers: colour, if the glove stops short of them.
export function hand(K, glove, fingers = null, big = 1) {
  const z = [-0.031, -0.0105, 0.01, 0.0295], r = [0.0118, 0.0124, 0.012, 0.0108], h = 0.0105, box = [[-0.055, -0.135, -0.065], [0.05, 0.03, 0.055]];
  const palm = egg(0.009, -0.043, 0.001, 0.021, 0.045, 0.041), wrist = limb([0, 0.03, 0], [0.004, -0.02, 0], 0.0255, 0.027), heel = orb(-0.006, -0.032, -0.024, 0.017), seg = z.map((q, i) => [limb([0.014, -0.07, q], [0.008, -0.103 + (i === 3 ? 0.006 : 0), q * 0.97], r[i] * 1.06, r[i]), limb([0.008, -0.103 + (i === 3 ? 0.006 : 0), q * 0.97], [-0.017, -0.108 + (i === 3 ? 0.007 : 0), q * 0.94], r[i], r[i] * 0.96), limb([-0.017, -0.108 + (i === 3 ? 0.007 : 0), q * 0.94], [-0.028, -0.086, q * 0.92], r[i] * 0.96, r[i] * 0.88)]), th = [limb([-0.002, -0.026, -0.033], [-0.02, -0.052, -0.046], 0.0145, 0.0128), limb([-0.02, -0.052, -0.046], [-0.034, -0.076, -0.033], 0.0128, 0.0112)];
  const make = (n, fat) => (x, y, q) => { let d = melt(palm(x, y, q), wrist(x, y, q), 0.03); d = melt(d, heel(x, y, q), 0.02); let e = 9; for (const s of seg) { let c = s[0](x, y, q); for (let i = 1; i < n; i++) c = melt(c, s[i](x, y, q), 0.004); e = Math.min(e, c); } d = melt(d, e, 0.012); let t = th[0](x, y, q); if (n > 1) t = melt(t, th[1](x, y, q), 0.004); return melt(d, t, 0.012) - fat; };
  K.push(xf(0, 0, 0, 0, 0, 0, big)); if (fingers) { K.add(clay(make(3, 0), ...box, h), null, fingers); K.add(clay((x, y, q) => Math.max(make(1, 0.0032)(x, y, q), -(y + 0.094)), ...box, h), null, glove); } else K.add(clay(make(3, 0.0022), ...box, h), null, glove); K.pop();
}
const INSIDE = { color: 0x060708, rough: 0.95 };   // up a sleeve
// Wrinkles where a limb bends: strongest at y0, dying away over s.
const creases = (y0, s, amp, n, L) => (u, v) => { const y = v * L; return amp * Math.exp(-(((y - y0) / s) ** 2)) * Math.sin((y + 0.012 * Math.cos(u * TAU)) * n); };
// Down the arm from the shoulder: rows of [how far down, how wide]. Drawn in arm space.
export function sleeve(W, rows, o, { fold = 0.0035, seg = 16, len = 34, from = 0, to = 1 } = {}) {
  const f1 = creases(0.36, 0.07, fold, 150, 0.63), f2 = creases(0.56, 0.05, fold * 0.8, 170, 0.63), [y1, r1] = rows[rows.length - 1]; W.sides('uarm', W.arm, () => W.K.add(cyl(r1 * 0.97, r1 * 0.97, 0.004, 16), xf(0, -y1 + 0.012, 0), INSIDE).add(loft([[0.062, 0.004], [0.058, rows[0][1] * 0.42], [0.036, rows[0][1] * 0.84], ...rows.map(([y, w, d = w]) => [-y, w, d])], seg, len, { from, to, ease: 1.5, fold: (u, v) => f1(u, v) + f2(u, v) }), null, o));
}
// A shoe: a thick sole and a soft upper. c: { upper, sole, toe, lace, cuff }. Drawn in foot space, sole on the ground at -0.122.
export function shoe(W, { upper, sole, toe, lace, high = 0.03, wide = 1, long = 1, thick = 0.034, fat = 1 }) {
  const { K } = W, y0 = -0.122 + thick; W.sides('foot', null, () => {
    const body = egg(0, y0 + 0.036, -0.045 * long, 0.049 * wide, 0.05 * fat, 0.118 * long), nose = egg(0, y0 + 0.022, -0.115 * long, 0.05 * wide, 0.042 * fat, 0.07), heel = egg(0, y0 + 0.04, 0.045, 0.044 * wide, 0.055, 0.045), ank = limb([0, y0 + 0.03, 0.022], [0, high, 0.016], 0.047 * wide, 0.049 * wide), f = (x, y, z) => { let d = melt(melt(body(x, y, z), nose(x, y, z), 0.04), heel(x, y, z), 0.04); d = melt(d, ank(x, y, z), 0.05); d = cut(d, high - y, 0.012); return cut(d, y - y0 + 0.006, 0.004); };
    K.add(clay(f, [-0.07, -0.13, -0.21], [0.07, high + 0.03, 0.11], 0.0125), null, upper);
    K.add(loft([[y0 + 0.012, 0.047 * wide, 0.172 * long, 0.085, 0, 0, 2.3], [y0 + 0.004, 0.054 * wide, 0.183 * long, 0.093, 0, 0, 2.4], [-0.108, 0.055 * wide, 0.184 * long, 0.094, 0, 0, 2.4], [-0.121, 0.052 * wide, 0.177 * long, 0.09, 0, 0, 2.4], [-0.122, 0.002, 0.002, 0.002]], 26, 8), null, sole);
    if (toe) K.add(sheet((u, v) => { const a = u * TAU, S = Math.sin(a), p = v * lerp(1.12, 1.62, S * S); return out(f, [0, y0 + 0.02, -0.112 * long], [-S * Math.sin(p), Math.cos(a) * Math.sin(p), -Math.cos(p)], RIM(0.0042, 12)(0, 0.5 + v / 2)); }, 28, 8), null, toe);
    if (lace) for (let i = 0; i < 4; i++) { const t = i / 3, y = y0 + 0.075 + t * 0.034, z = -0.098 * long + t * 0.052; K.add(tube([[-0.024, y - 0.008, z + 0.002], [-0.012, y + 0.002, z - 0.004], [0, y + 0.004, z - 0.006], [0.012, y + 0.002, z - 0.004], [0.024, y - 0.008, z + 0.002]], 0.0042, 10, 5), null, lace); }
  });
}
