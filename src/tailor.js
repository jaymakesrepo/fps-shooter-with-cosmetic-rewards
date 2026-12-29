// Tailoring: the surfaces that clothes, hair and faces are cut from, and which bones each point of them hangs on.
import * as THREE from 'three';
import { grow } from './clay.js';
import * as KIT from './kit.js';
import { clamp, lerp, sat, smooth, TAU } from './util.js';

// Colours are picked by eye and stored as linear light, like everything else that goes through the kit.
export const lin = (hex) => { const f = (s) => Math.round(255 * ((hex >> s & 255) / 255) ** 2.2); return (f(16) << 16) | (f(8) << 8) | f(0); };

// ---- how closely everything is cut: 1 close up, less for somebody further away. Every shape below follows it. ----
let FINE = 1; const N = (k, least = 3) => Math.max(least, Math.round(k * FINE));
export const clay = (f, lo, hi, h) => { h /= Math.min(1, FINE * 1.12); return grow(f, lo.map((v) => v - h * 1.5), hi.map((v) => v + h * 1.5), h); };
export const ball = (r, w = 14, h = 10) => KIT.ball(r, N(w, 5), N(h, 4)), dome = (r, w = 16, h = 8, a) => KIT.dome(r, N(w, 6), N(h, 2), a), cyl = (a, b, h, n = 12, open) => KIT.cyl(a, b, h, N(n, 5), open), ring = (r, t, n = 24, m = 8, arc) => KIT.ring(r, t, N(n, 6), N(m, 4), arc), pill = (r, l, n = 14) => KIT.pill(r, l, N(n, 6)), rbox = (w, h, d, r, s = 1) => KIT.rbox(w, h, d, r, FINE < 0.8 ? 1 : s), tube = (p, r, n = 24, m = 7, closed) => KIT.tube(p, r, N(n, 4), N(m, 3), closed);

// ---- surfaces ------------------------------------------------------------------------------
// f(u, v) gives a point, u across or around and v along, each 0 to 1. Its outside is where u to the right and v downward is the front.
// uv: how many metres it is each way, for patterns. two: seen from behind as well.
export function sheet(f, nu, nv, { uv = [1, 1], uv0 = [0, 0], two = false } = {}) {
  nu = N(nu, 2); nv = N(nv, 1); const p = [], n = [], t = [], ix = [], e = 0.004, at = (u, v) => f(u, clamp(v, 0, 1)), out1 = (u, v) => { const a = at(u + e, v), b = at(u - e, v), c = at(u, v + e), d = at(u, v - e), x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2], q = c[0] - d[0], r = c[1] - d[1], s = c[2] - d[2]; return [y * s - z * r, z * q - x * s, x * r - y * q]; };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, c = at(u, v); let m = out1(u, v), l = Math.hypot(...m); if (l < 1e-9) for (const [a, b] of [[u, v < 0.5 ? v + 0.03 : v - 0.03], [u < 0.5 ? u + 0.03 : u - 0.03, v]]) { const w = out1(a, b), k = Math.hypot(...w); if (k > l * 4) { m = w; l = k; } } l ||= 1; p.push(c[0], c[1], c[2]); n.push(m[0] / l, m[1] / l, m[2] / l); t.push(uv0[0] + u * uv[0], uv0[1] + v * uv[1]); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  if (two) { const c = p.length / 3, k = ix.length; for (let i = 0; i < c * 3; i++) { p.push(p[i]); n.push(-n[i]); } for (let i = 0; i < c * 2; i++) t.push(t[i]); for (let i = 0; i < k; i += 3) ix.push(c + ix[i], c + ix[i + 2], c + ix[i + 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); return g;
}
// A smooth line through values at given places.
export function through(at, val) {
  const n = at.length, m = val.map((_, i) => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), d = (val[b] - val[a]) / (at[b] - at[a] || 1); if (i > 0 && i < n - 1 && (val[i] - val[i - 1]) * (val[i + 1] - val[i]) <= 0) return 0; return d; });
  return (x) => { let i = 0; while (i < n - 2 && x > at[i + 1]) i++; const h = at[i + 1] - at[i] || 1, t = sat((x - at[i]) / h), q = t * t, c = q * t; return (2 * c - 3 * q + 1) * val[i] + (c - 2 * q + t) * h * m[i] + (3 * q - 2 * c) * val[i + 1] + (c - q) * h * m[i + 1]; };
}
// A garment round an upright line, given by rows from the top down: [y, half as wide, how deep in front, behind, x, z, how square].
// from, to: only a part of it. fold(u, v): how far it stands out from there.
export function loft(rows, nu, nv, { from = 0, to = 1, fold, two, uv0, ease = 1 } = {}) {
  const at = [0]; for (let i = 1; i < rows.length; i++) at.push(at[i - 1] + Math.hypot(rows[i][0] - rows[i - 1][0], (rows[i][1] - rows[i - 1][1]) * 0.9)); const L = at[at.length - 1], full = rows.map(([y, w, f = w, b = f, x = 0, z = 0, n = 2]) => [y, w, f, b, x, z, n]), c = full[0].map((_, i) => through(at, full.map((r) => r[i])));
  let round = 0; for (const r of full) round = Math.max(round, r[1], r[2]);
  const f = (u, v0) => { const v = lerp(from, to, v0 ** ease), s = v * L, a = u * TAU, S = Math.sin(a), C = Math.cos(a), k = 2 / c[6](s), out = fold ? fold(u - Math.floor(u), v) : 0, x = Math.sign(S) * Math.abs(S) ** k, z = Math.sign(C) * Math.abs(C) ** k; return [c[4](s) + x * (c[1](s) + out), c[0](s), c[5](s) - z * ((C > 0 ? c[2](s) : c[3](s)) + out)]; };
  const g = sheet(f, nu, nv, { uv: [round * TAU, L * (to - from)], uv0: uv0 || [0, L * from], two }); g.userData.at = f; return g;
}
// A lock of hair, or anything else that is broad, flat and comes to a point: along pts, w wide and t thick, lying flat against a middle.
const V = () => new THREE.Vector3();
export function lock(pts, w, t, { nu = 6, nv = 9, mid = [0, 0.2, 0], shape = TAPER, id = 0, twist = 0 } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), P = V(), T = V(), O = V(), X = V(), L = c.getLength();
  const f = (u, v) => { c.getPoint(v, P); c.getTangent(v, T); O.set(P.x - mid[0], P.y - mid[1], P.z - mid[2]).normalize(); X.crossVectors(O, T).normalize(); O.crossVectors(T, X).normalize(); if (twist) { const a = twist * v, C = Math.cos(a), S = Math.sin(a), x = X.x * C + O.x * S, y = X.y * C + O.y * S, z = X.z * C + O.z * S; O.set(O.x * C - X.x * S, O.y * C - X.y * S, O.z * C - X.z * S); X.set(x, y, z); } const a = u * TAU, k = shape(v), x = Math.sin(a) * w * k, h = Math.cos(a), y = (h > 0 ? h : h * 0.5) * t * k; return [P.x + X.x * x + O.x * y, P.y + X.y * x + O.y * y, P.z + X.z * x + O.z * y]; };
  return sheet(f, nu, nv, { uv: [0.3, L], uv0: [(id * 0.37) % 1, (id * 0.61) % 1] });
}
export const TAPER = (v) => (0.3 + 0.7 * smooth(-0.05, 0.28, v)) * Math.max(0, 1 - v ** 2.4) ** 0.75;
// Onto a face: straight back from the front until it touches, then lifted off a little.
export function onto(f, x, y, lift = 0, z = -0.3) { for (let i = 0; i < 48; i++) { const d = f(x, y, z); if (Math.abs(d) < 1e-4) break; z += d * 0.9; if (z > 0.2) break; } const e = 0.002, a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [x + (a / l) * lift, y + (b / l) * lift, z + (c / l) * lift]; }

// From somewhere inside a shape straight out to its surface, and a little further.
export function out(f, C, D, lift = 0) { let t = 0; for (let i = 0; i < 40; i++) { const d = f(C[0] + D[0] * t, C[1] + D[1] * t, C[2] + D[2] * t); if (Math.abs(d) < 1e-4) break; t = clamp(t - d * 0.9, 0, 0.4); } t += lift; return [C[0] + D[0] * t, C[1] + D[1] * t, C[2] + D[2] * t]; }
// The nearest place on a shape to a point, lifted off it a little.
export function press(f, p, lift = 0) { let [x, y, z] = p; const e = 0.002; let a = 0, b = 1, c = 0; for (let i = 0; i < 14; i++) { const d = f(x, y, z); a = f(x + e, y, z) - f(x - e, y, z); b = f(x, y + e, z) - f(x, y - e, z); c = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l; x -= a * d; y -= b * d; z -= c * d; if (Math.abs(d) < 1e-4) break; } return [x + a * lift, y + b * lift, z + c * lift]; }
const num = (k, ...a) => (typeof k === 'function' ? k(...a) : k);
// Cloth drawn over a shape: round the line from A down to B, or part of the way round (arc) and part of the way down (from, to). lift: how far off the shape it lies.
export function wrap(f, A, B, nu, nv, { from = 0, to = 1, arc = [0, 1], lift = 0.003, two, uv0 } = {}) {
  const at = (a, v, l) => { const w = a * TAU; return out(f, [lerp(A[0], B[0], v), lerp(A[1], B[1], v), lerp(A[2], B[2], v)], [Math.sin(w), 0, -Math.cos(w)], l); }, m = lerp(from, to, 0.5), r = [0, 0.25, 0.5, 0.75].reduce((s, a) => { const p = at(a, m, 0); return s + Math.hypot(p[0] - lerp(A[0], B[0], m), p[2] - lerp(A[2], B[2], m)) / 4; }, 0), L = Math.abs(B[1] - A[1]);
  return sheet((u, v) => at(lerp(arc[0], arc[1], u), lerp(from, to, v), num(lift, u, v)), nu, nv, { uv: [r * TAU * (arc[1] - arc[0]), L * (to - from)], uv0: uv0 || [r * TAU * arc[0], L * from], two });
}
// A hem or a strap: raised along the middle, down on the shape at both edges.
export const RIM = (h, k = 6) => (u, v) => h * (1 - Math.abs(v * 2 - 1) ** k) + 0.0004;
// Which way that is, seen from the middle of a head: round from the front toward the right, and up.
export const way = (a, e) => [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
// Hair or cloth over a skull. It runs from base (a way) out to line(a), how high its edge lies all round. lift(a, v): how thick.
export function scalp(f, { C = [0, 0.2, 0], base = way(Math.PI, 0.9), line, lift, nu = 40, nv = 12, from = 0, to = 1, uv = [0.62, 0.24], arc = [0, 1] }) {
  const mix = (a, v) => { const e = way(a, line(a)), c = clamp(base[0] * e[0] + base[1] * e[1] + base[2] * e[2], -1, 1), w = Math.acos(c), s = Math.sin(w) || 1, p = Math.sin((1 - v) * w) / s, q = Math.sin(v * w) / s; return [base[0] * p + e[0] * q, base[1] * p + e[1] * q, base[2] * p + e[2] * q]; };
  return sheet((u, v0) => { const a = lerp(arc[0], arc[1], u) * TAU, v = Math.max(0.004, lerp(from, to, v0)); return out(f, C, mix(a, v), num(lift, a, v)); }, nu, nv, { uv, uv0: [0, from * uv[1]] });
}

// ---- hanging it on bones ---------------------------------------------------------------------
// A kit that also remembers bones. on: a bone, or a function from a point to [bone, share, bone, share, ...], up to four.
export class Fit extends KIT.Kit {
  constructor(fine = 1) { super(); this.fine = fine; this.on = 0; this.bone = []; this.share = []; this.again(); }
  again() { FINE = this.fine; }
  rest() { FINE = 1; }   // whoever else is at work in the meantime cuts as closely as they like
  add(geo, m, o = {}) {
    const p = this.cur.p, a = p.length, on = o.on ?? this.on; super.add(geo, m, o);
    for (let i = a; i < p.length; i += 3) { const w = typeof on === 'function' ? on(p[i], p[i + 1], p[i + 2]) : [on, 1], b = [0, 0, 0, 0], s = [0, 0, 0, 0]; let all = 0; for (let k = 0; k < w.length && k < 8; k += 2) all += w[k + 1]; let left = 255; for (let k = w.length / 2 - 1; k > 0; k--) { b[k] = w[k * 2]; s[k] = Math.round((w[k * 2 + 1] / all) * 255); left -= s[k]; } b[0] = w[0]; s[0] = left; this.bone.push(...b); this.share.push(...s); }   // the shares come to exactly one, or the body would shrink
    return this;
  }
  body() { this.rest(); const g = KIT.Kit.toGeometry(this.cur); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(this.bone), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(this.share), 4, true)); return g; }
}
