// The octopus skins. A live one sits on the helmet with its arms down over the suit.
// The head is grown once from soft shapes melted together; the eight arms bend every frame.
import * as THREE from 'three';
import { ball, Kit, lathe, LOOK, ring, xf } from './kit.js';
import { material } from './materials.js';
import { clamp, lerp, rng, sat, smooth, TAU } from './util.js';

const L3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
// Colours are picked by eye and stored as linear light, like everything else that goes through the kit.
const lin = (hex) => { const f = (s) => Math.round(255 * ((hex >> s & 255) / 255) ** 2.2); return (f(16) << 16) | (f(8) << 8) | f(0); };
const BRASS = { color: 0xd9a548, metal: 1, rough: 0.24 }, DARK = { color: 0x0e1112, metal: 0.4, rough: 0.5 }, GLASS = { color: 0x061a20, rough: 0.04, look: LOOK.glass }, GOLD = { color: 0xffb23c, metal: 1, rough: 0.2, look: LOOK.gold };

// ---- soft shapes: distance to a surface, negative inside -----------------------------------
const orb = (a, b, c, r) => (x, y, z) => L3(x - a, y - b, z - c) - r;
const egg = (a, b, c, p, q, r, tilt = 0) => { const s = Math.sin(tilt), k = Math.cos(tilt); return (x, y, z) => { x -= a; y -= b; z -= c; const Y = y * k + z * s, Z = z * k - y * s, m = L3(x / p, Y / q, Z / r), n = L3(x / (p * p), Y / (q * q), Z / (r * r)); return n > 1e-6 ? (m * (m - 1)) / n : -Math.min(p, q, r); }; };
const limb = (A, B, ra, rb) => { const u = B[0] - A[0], v = B[1] - A[1], w = B[2] - A[2], n = u * u + v * v + w * w; return (x, y, z) => { x -= A[0]; y -= A[1]; z -= A[2]; const t = clamp((x * u + y * v + z * w) / n, 0, 1); return L3(x - u * t, y - v * t, z - w * t) - lerp(ra, rb, t); }; };
const melt = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const cut = (a, b, k) => -melt(-a, b, k);
const both = (f) => (x, y, z) => f(Math.abs(x), y, z);

// Skin over a field: one point in every cell the surface crosses, then pulled exactly onto it.
function grow(f, lo, hi, h) {
  const B = 4, n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h / B) * B + 1), [nx, ny, nz] = n, at = (i, j, k) => (k * ny + j) * nx + i, v = new Float32Array(nx * ny * nz), done = new Uint8Array(v.length), near = [];
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { const c = f(lo[0] + (i + B / 2) * h, lo[1] + (j + B / 2) * h, lo[2] + (k + B / 2) * h); if (Math.abs(c) < B * h * 0.95) near.push(i, j, k); for (let c2 = k; c2 < Math.min(nz, k + B); c2++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) v[at(a, b, c2)] = c; }
  for (let q = 0; q < near.length; q += 3) for (let k = near[q + 2]; k <= Math.min(nz - 1, near[q + 2] + B); k++) for (let j = near[q + 1]; j <= Math.min(ny - 1, near[q + 1] + B); j++) for (let i = near[q]; i <= Math.min(nx - 1, near[q] + B); i++) { const o = at(i, j, k); if (!done[o]) { done[o] = 1; v[o] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h); } }
  const id = new Int32Array(v.length).fill(-1), p = [], ix = [], E = [[0, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 1, 1, 0], [1, 0, 0, 0], [1, 1, 0, 0], [1, 0, 0, 1], [1, 1, 0, 1], [2, 0, 0, 0], [2, 1, 0, 0], [2, 0, 1, 0], [2, 1, 1, 0]];
  for (let q = 0; q < near.length; q += 3) for (let k = near[q + 2]; k < Math.min(nz - 1, near[q + 2] + B); k++) for (let j = near[q + 1]; j < Math.min(ny - 1, near[q + 1] + B); j++) for (let i = near[q]; i < Math.min(nx - 1, near[q] + B); i++) {
    let s = 0, x = 0, y = 0, z = 0; for (const [ax, a, b, c] of E) { const e = ax === 0 ? [i, j + a, k + b] : ax === 1 ? [i + a, j, k + c] : [i + a, j + b, k], g = v[at(...e)], u = v[at(e[0] + (ax === 0), e[1] + (ax === 1), e[2] + (ax === 2))]; if (g < 0 === u < 0) continue; const t = g / (g - u); s++; x += e[0] + (ax === 0 ? t : 0); y += e[1] + (ax === 1 ? t : 0); z += e[2] + (ax === 2 ? t : 0); }
    if (s) { id[at(i, j, k)] = p.length / 3; p.push(lo[0] + (x / s) * h, lo[1] + (y / s) * h, lo[2] + (z / s) * h); }
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) ix.push(a, c, b, a, d, c); else ix.push(a, b, c, a, c, d); };
  for (let q = 0; q < near.length; q += 3) for (let k = Math.max(1, near[q + 2]); k < Math.min(nz - 1, near[q + 2] + B); k++) for (let j = Math.max(1, near[q + 1]); j < Math.min(ny - 1, near[q + 1] + B); j++) for (let i = Math.max(1, near[q]); i < Math.min(nx - 1, near[q] + B); i++) {
    const a = v[at(i, j, k)] < 0; if (a !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !a);
    if (a !== v[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !a); if (a !== v[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !a);
  }
  const e = h * 0.3, N = new Float32Array(p.length), G = (x, y, z, o) => { o[0] = f(x + e, y, z) - f(x - e, y, z); o[1] = f(x, y + e, z) - f(x, y - e, z); o[2] = f(x, y, z + e) - f(x, y, z - e); const l = L3(...o) || 1; o[0] /= l; o[1] /= l; o[2] /= l; return l / (2 * e); }, g = [0, 0, 0];
  for (let i = 0; i < p.length; i += 3) { const s = Math.max(0.3, G(p[i], p[i + 1], p[i + 2], g)); for (let q = 0; q < 2; q++) { const d = clamp(f(p[i], p[i + 1], p[i + 2]) / s, -h * 0.6, h * 0.6); for (let c = 0; c < 3; c++) p[i + c] -= g[c] * d; } G(p[i], p[i + 1], p[i + 2], g); N.set(g, i); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setIndex(ix); return o;
}

// ---- the five kinds ----------------------------------------------------------------------------
// top, low: skin from crown to rim. cup: suckers. suit: helmet parts and cloth, as in SUITS. hand: gloves.
export const KIND = {
  reef: { suit: [0xefd9b4, 0x1f6a68], hand: 0x174846, top: 0xa82f12, low: 0xd9622a, cup: 0xf6d2b4, eye: 0xe8b84a, thick: 1, reach: 1, curl: 1 },
  ring: { suit: [0x2b6fd6, 0x161d34], hand: 0x2458b4, top: 0xc99a34, low: 0xe6c778, cup: 0xf3e6c4, eye: 0xdfe9f0, thick: 0.86, reach: 0.88, curl: 0.9 },
  flapjack: { suit: [0xff8f73, 0xf0e6d2], hand: 0x74263a, top: 0xee6f58, low: 0xffb39c, cup: 0xffe6d8, eye: 0x120a10, thick: 0.72, reach: 0.66, curl: 0.5, web: 1 },
  blanket: { suit: [0xb8367f, 0x2a2058], hand: 0xb8367f, top: 0x4b1f78, low: 0x9a3aa6, cup: 0xf2c4e6, eye: 0xf0d27a, thick: 0.84, reach: 1.12, curl: 0.8, web: 1 },
  kraken: { suit: [0xd9a53a, 0x1b1f22], hand: 0x2b3135, top: 0x1a2226, low: 0x2e3a3e, cup: 0xffa02a, eye: 0xffb030, thick: 1.12, reach: 1.1, curl: 1.15 },
};
const EYE = { reef: [0.116, 0.43, -0.112, 0.06], ring: [0.108, 0.412, -0.112, 0.055], flapjack: [0.13, 0.448, -0.176, 0.062], blanket: [0.112, 0.436, -0.106, 0.056], kraken: [0.114, 0.428, -0.12, 0.06] };
// Which way an eye faces: mostly ahead, a little out to the side.
const gaze = (id) => { const a = { flapjack: 0.5, kraken: 0.62 }[id] ?? 0.72; return [Math.sin(a), 0.1, -Math.cos(a)]; };
// Where each arm leaves the rim, as an angle from straight ahead; then the same on the other side.
const FROM = [58, 93, 130, 164].map((d) => (d * Math.PI) / 180), RIM = 0.25, RIMY = 0.085, NECK = 0.475;
const root = (th, r = RIM, y = RIMY) => [Math.sin(th) * r, y, -Math.cos(th) * r];

function body(id) {
  const [ex, ey, ez, er] = EYE[id], [gx, gy, gz] = gaze(id), wide = { flapjack: 1.02, kraken: 0.8 }[id] ?? 0.88, hood = orb(0, 0.196, 0.012, 0.25), brow = orb(ex - gx * er * 0.35, ey + er * 0.08, ez - gz * er * 0.35, er * 1.4), lid = orb(ex + gx * er * 1.15, ey + gy * er * 1.15 - er * 0.08, ez + gz * er * 1.15, er * wide), roots = FROM.map((t) => limb([Math.sin(t) * 0.17, 0.21, -Math.cos(t) * 0.17], root(t, RIM + 0.012, RIMY - 0.02), 0.085, 0.045 * KIND[id].thick)), pipe = limb([0.17, 0.27, -0.02], [0.285, 0.245, -0.105], 0.045, 0.031), bore = limb([0.262, 0.25, -0.088], [0.34, 0.232, -0.146], 0.017, 0.024);
  let head, bag, extra = null;
  if (id === 'reef') { head = egg(0, 0.4, 0.0, 0.165, 0.14, 0.155); bag = egg(0, 0.575, 0.135, 0.178, 0.225, 0.186, -0.6); const horn = limb([0.1, 0.46, -0.08], [0.122, 0.535, -0.1], 0.02, 0.005), wart = [[0.11, 0.68, 0.02], [0.05, 0.62, -0.05], [0.16, 0.56, 0.12], [0.09, 0.73, 0.16]].map(([a, b, c]) => orb(a, b, c, 0.012)); extra = (x, y, z, d) => { d = melt(d, horn(x, y, z), 0.035); for (const w of wart) d = melt(d, w(x, y, z), 0.05); return d; }; }
  if (id === 'ring') { head = egg(0, 0.39, 0.0, 0.15, 0.13, 0.145); bag = egg(0, 0.53, 0.115, 0.15, 0.185, 0.155, -0.7); const tip = limb([0, 0.6, 0.18], [0, 0.72, 0.29], 0.075, 0.014); extra = (x, y, z, d) => melt(d, tip(x, y, z), 0.09); }
  if (id === 'flapjack') { head = egg(0, 0.37, -0.01, 0.215, 0.14, 0.205); bag = egg(0, 0.445, 0.05, 0.262, 0.165, 0.245, -0.1); const ear = (x, y, z) => { const t = clamp((x - 0.2) * 0.88 + (y - 0.535) * 0.47, 0, 0.13), q = t / 0.13; return L3(x - 0.2 - t * 0.88, y - 0.535 - t * 0.47, (z - 0.09 - t * 0.35) * 2.1) - lerp(0.03, 0.056, q); }; extra = (x, y, z, d) => melt(d, ear(x, y, z) * 0.6, 0.045); }
  if (id === 'blanket') { head = egg(0, 0.405, 0.0, 0.15, 0.135, 0.145); bag = egg(0, 0.6, 0.15, 0.148, 0.25, 0.155, -0.62); }
  if (id === 'kraken') { head = egg(0, 0.4, 0.0, 0.17, 0.14, 0.16); const b0 = egg(0, 0.585, 0.165, 0.168, 0.25, 0.18, -0.68); bag = (x, y, z) => { const Y = y - 0.585, Z = z - 0.165, k = Math.cos(0.68), s = -Math.sin(0.68), up = Y * k + Z * s, b = Z * k - Y * s, a = Math.atan2(x, b); return b0(x, y, z) - 0.0075 * Math.cos(a * 9) * smooth(0.27, 0.05, Math.abs(up)); }; const ridge = limb([0.05, 0.455, -0.15], [0.165, 0.485, -0.09], 0.021, 0.012), horn = limb([0.15, 0.48, -0.085], [0.215, 0.565, -0.02], 0.018, 0.003); extra = (x, y, z, d) => melt(melt(d, ridge(x, y, z), 0.03), horn(x, y, z), 0.03); }
  const f = (x, y, z) => {
    const a = Math.abs(x); let d = hood(x, y, z); if (y < 0.34) for (const r of roots) d = melt(d, r(a, y, z), 0.05); d = melt(d, head(x, y, z), 0.09); d = melt(d, bag(x, y, z), 0.075); if (extra) d = extra(a, y, z, d); d = melt(d, brow(a, y, z), 0.045);
    if (id !== 'flapjack' && x > 0) d = cut(melt(d, pipe(x, y, z), 0.03), bore(x, y, z), 0.008);
    d = cut(d, lid(a, y, z), 0.016); const r = Math.sqrt(x * x + (y - 0.186) ** 2); d = cut(d, z < 0 ? r - 0.192 : 1, 0.03); return cut(d, y - 0.035 - 0.05 * smooth(0.21, 0.3, Math.sqrt(x * x + z * z)) * -1.4, 0.03);
  };
  return f;
}

// A level bar bent over an eyeball: a out to each side, w up and down, in radians.
function slit(r, a, w) {
  const p = [], ix = [], n = 18, m = 4; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = (i / n) * 2 - 1, y = a * u, x = ((j / m) * 2 - 1) * w * Math.sqrt(Math.max(0, 1 - u ** 4)) * (0.86 + 0.2 * u * u); p.push(Math.sin(y) * Math.cos(x) * r, Math.sin(x) * r, -Math.cos(y) * Math.cos(x) * r); if (i && j) { const q = i * (m + 1) + j; ix.push(q - m - 2, q - m - 1, q, q - m - 2, q, q - 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((v) => v / r), 3)); g.setIndex(ix); return g;
}

const heads = new Map();
// The whole head of a skin: brass porthole and collar, octopus, eyes and trimmings. Origin at the neck, like the plain helmet.
// h: how fine. A rough one is quick to grow and enough for the small portraits.
export function headOf(id, h = 0.0145) {
  const key = id + h; if (heads.has(key)) return heads.get(key);
  const k = KIND[id], K = new Kit(), f = body(id), g = grow(f, [-0.34, -0.03, -0.32], [0.34, 0.9, 0.46], h), S = { color: lin(k.low), color2: lin(k.top), look: LOOK.octopus, rough: 0.4 };
  K.push(xf(0, 0.19, 0)); K.add(ball(0.2, 22, 14), xf(0, 0, 0.01), DARK); K.add(ball(0.17, 26, 16), xf(0, -0.004, -0.085, 0, 0, 0, 1, 1, 0.9), GLASS); K.add(ring(0.163, 0.022, 34, 9), xf(0, -0.004, -0.142, 0.03, 0, 0), BRASS); K.add(ring(0.176, 0.014, 30, 7), xf(0, -0.004, -0.115), DARK); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; K.add(ball(0.0095, 6, 5), xf(Math.cos(a) * 0.163, Math.sin(a) * 0.163 - 0.004, -0.165), BRASS); }
  K.pop(); K.add(lathe([[0.215, -0.055], [0.225, -0.03], [0.2, 0.0], [0.19, 0.03], [0.17, 0.035]], 26), null, BRASS); for (let i = 0; i < 8; i++) K.add(ball(0.014, 7, 5), xf(Math.cos(i * 0.785 + 0.4) * 0.212, -0.028, Math.sin(i * 0.785 + 0.4) * 0.212), BRASS);
  K.add(g, null, S);
  // Eyes: a wet ball with a level black slit. The flapjack's are plain and dark, with a pale rim.
  const [ex, ey, ez, er] = EYE[id], out = new THREE.Vector3(...gaze(id)).normalize();
  for (const s of [1, -1]) {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), new THREE.Vector3(out.x * s, out.y, out.z)), m = new THREE.Matrix4().compose(new THREE.Vector3(ex * s, ey, ez), q, new THREE.Vector3(1, 1, 1)); K.push(m); const lit = id === 'kraken';
    K.add(ball(er, 24, 18), null, lit ? { color: lin(k.eye), look: LOOK.lit, rough: 0.1 } : { color: lin(k.eye), rough: 0.05, metal: id === 'flapjack' ? 0 : 0.35, look: LOOK.glass });
    if (id !== 'flapjack') { K.add(slit(er * 1.012, 0.74, 0.21), null, { color: 0x020202, rough: 0.05 }); K.add(ring(er * 0.86, er * 0.05, 30, 6), xf(0, 0, -er * 0.52), { color: lit ? 0x140600 : lin(0x5a3410), rough: 0.2 }); }
    else for (const [a, b, r] of [[-0.3, 0.4, 0.17], [0.3, -0.32, 0.08]]) K.add(ball(er * r, 10, 8), xf(er * a, er * b, -er * 0.84), { color: 0xffffff, rough: 0.2, glow: 0.3 });
    K.pop();
  }
  trim(K, id, f);
  const o = Kit.toGeometry(K.cur); o.setAttribute('aRest', o.attributes.position); heads.set(key, o); return o;
}

// Rings that light in turn, a crown of spines, gold bands: whatever sets this kind apart.
function trim(K, id, f) {
  const e = 0.003, land = (p, d) => { const q = p.clone(), n = new THREE.Vector3(); for (let i = 0; i < 24; i++) { const s = f(q.x, q.y, q.z); if (Math.abs(s) < 2e-4) break; q.addScaledVector(d, -s * 0.8); } n.set(f(q.x + e, q.y, q.z) - f(q.x - e, q.y, q.z), f(q.x, q.y + e, q.z) - f(q.x, q.y - e, q.z), f(q.x, q.y, q.z + e) - f(q.x, q.y, q.z - e)).normalize(); return { q, n }; };
  const C = new THREE.Vector3(0, 0.52, 0.09), spot = (yaw, up) => { const d = new THREE.Vector3(Math.sin(yaw) * Math.cos(up), Math.sin(up), -Math.cos(yaw) * Math.cos(up)); return land(C.clone().addScaledVector(d, 0.3), d); };
  if (id === 'ring') { // each ring follows the skin it lies on
    const at = [[0.55, 0.2, 0.034], [-0.5, 0.42, 0.03], [0.1, 0.72, 0.032], [1.35, 0.1, 0.036], [-1.3, 0.16, 0.034], [1.05, 0.75, 0.03], [-1.15, 0.85, 0.033], [2.15, 0.35, 0.036], [-2.1, 0.3, 0.034], [2.75, 0.0, 0.032], [-2.8, -0.1, 0.033], [0.0, 0.18, 0.022], [2.9, 0.62, 0.028]];
    at.forEach(([yaw, up, r], i) => { const { q, n } = spot(yaw, up), t = new THREE.Vector3(0, 1, 0).cross(n).normalize(), b = n.clone().cross(t), N = 22, put = (r0, r1, off, o) => { const p = [], nn = [], ix = [], uv = []; for (let j = 0; j < N; j++) for (const r2 of [r0, r1]) { const a = (j / N) * TAU, w = q.clone().addScaledVector(t, Math.cos(a) * r2).addScaledVector(b, Math.sin(a) * r2), l = land(w, n); p.push(...l.q.addScaledVector(l.n, off).toArray()); nn.push(...l.n.toArray()); uv.push(i / at.length, 0); } for (let j = 0; j < N; j++) { const a = j * 2, c = ((j + 1) % N) * 2; ix.push(a, a + 1, c, a + 1, c + 1, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); K.add(g, null, o); }; put(0.0005, r * 1.3, 0.0012, { color: lin(0x3a2410), rough: 0.35 }); put(r * 0.66, r, 0.0026, { color: lin(0x1e9bff), look: LOOK.lit }); });
  }
  if (id === 'kraken') {
    const spine = (l, r) => { const g = new THREE.CylinderGeometry(0.0006, r, l, 9, 6), p = g.attributes.position; g.translate(0, l / 2, 0); for (let i = 0; i < p.count; i++) { const h = p.getY(i) / l; p.setZ(i, p.getZ(i) + h * h * l * 0.42); } g.computeVertexNormals(); return g; };
    for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.36, back = Math.abs(i - 4) / 4, { q, n } = spot(a, 0.62 - back * 0.12), up = new THREE.Vector3(0, 1, 0).lerp(n, 0.55).normalize(), z = new THREE.Vector3(Math.sin(a) * 0.4, 0, 1).addScaledVector(up, -up.z).normalize(), x = up.clone().cross(z).normalize(); z.crossVectors(x, up); const m = new THREE.Matrix4().makeBasis(x, up, z).setPosition(q.addScaledVector(up, -0.012)); K.add(spine(0.15 - back * 0.055, 0.019), m, GOLD); }
    for (let i = 0; i < 6; i++) { const { q, n } = spot(Math.PI, 1.15 - i * 0.32), up = n.clone(), z = new THREE.Vector3(0, 0.25, 1).addScaledVector(up, -up.dot(new THREE.Vector3(0, 0.25, 1))).normalize(), x = up.clone().cross(z).normalize(); z.crossVectors(x, up); K.add(spine(0.075 - i * 0.006, 0.014), new THREE.Matrix4().makeBasis(x, up, z).setPosition(q.addScaledVector(up, -0.008)), GOLD); }
  }
}

// ---- eight arms -----------------------------------------------------------------------------------
// Each hangs along nine points. These are the right-hand four, front to back, measured from the waist.
const HANG = [
  [[0.245, 0.5, -0.195], [0.232, 0.415, -0.25], [0.185, 0.33, -0.272], [0.145, 0.235, -0.262], [0.135, 0.145, -0.248], [0.155, 0.065, -0.245], [0.205, 0.012, -0.255], [0.262, 0.005, -0.27]],
  [[0.318, 0.548, 0.0], [0.392, 0.5, -0.012], [0.438, 0.415, -0.018], [0.456, 0.315, -0.012], [0.462, 0.21, 0.0], [0.476, 0.11, 0.006], [0.51, 0.03, 0.0], [0.562, 0.0, -0.02]],
  [[0.235, 0.525, 0.218], [0.278, 0.445, 0.265], [0.305, 0.345, 0.29], [0.312, 0.23, 0.292], [0.306, 0.105, 0.282], [0.316, -0.015, 0.275], [0.355, -0.11, 0.28], [0.415, -0.145, 0.29]],
  [[0.085, 0.54, 0.302], [0.115, 0.45, 0.36], [0.135, 0.33, 0.372], [0.128, 0.2, 0.366], [0.106, 0.06, 0.352], [0.102, -0.08, 0.338], [0.132, -0.2, 0.335], [0.188, -0.265, 0.345]],
];
// The flapjack's open like an umbrella instead, with a gap at the front to see out of.
const BROLLY = [44, 86, 126, 163].map((d) => { const a = (d * Math.PI) / 180; return Array.from({ length: 8 }, (_, i) => { const s = (i + 1) / 8, f = d < 50 ? 0.56 : d < 90 ? 0.84 : 1, r = 0.25 + 0.27 * Math.sin(s * 1.5) * (d < 50 ? 0.4 : d > 150 ? 0.86 : 0.96); return [Math.sin(a) * r, 0.56 + 0.03 * Math.sin(s * 3) - 0.42 * f * s ** 1.55, -Math.cos(a) * r]; }); });
const N = 9, BODY = 21, TIP = 15, RINGS = BODY + TIP, SIDES = 9;
// The same arms thrown up and out, for a win.
const CHEER = FROM.map((th, k) => Array.from({ length: N - 1 }, (_, i) => { const s = (i + 1) / (N - 1), r = RIM + 0.07 + 0.42 * Math.sin(s * 2.15) * (k === 0 ? 0.95 : 1), y = 0.52 + 0.05 * Math.sin(s * 3) + s ** 1.7 * (0.74 - k * 0.07), a = th + (k === 0 ? 0.3 : 0); return [Math.sin(a) * r, y, -Math.cos(a) * r]; }));

// Everything on the arms is a point given by: which arm, how far along, the angle round it from the underside,
// how far out in arm radii, and a step along the arm. So bending the arms moves all of it together.
const plans = new Map();
function plan(id) {
  if (plans.has(id)) return plans.get(id);
  const k = KIND[id], A = { arm: [], ring: [], f: [], c: [], s: [], m: [], t: [], n: [], col: [], mat: [], uv: [], rest: [], ix: [] }, W = [], rad = [], len = [];
  const thick = 0.044 * k.thick, long = (id === 'flapjack' ? 0.56 : 0.92 * k.reach), tip = 0.21 * k.reach; for (let j = 0; j < RINGS; j++) { const u = j < BODY ? (j / (BODY - 1)) * long : long + ((j - BODY + 1) / TIP) * tip; len.push(u); rad.push(Math.max(0.0032, thick * (1 - (u / (long + tip)) ** 0.8 * 0.93))); }
  const C = new THREE.Color(), rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255], put = (arm, x, psi, m, t, nT, nD, nE, hex, look, rough, metal = 0, ph = 0) => {
    const j = Math.min(RINGS - 2, Math.floor(x)), i = A.arm.length, r = lerp(rad[j], rad[j + 1], x - j), y = lerp(len[j], len[j + 1], x - j) + t; A.arm.push(arm); A.ring.push(arm * RINGS + j); A.f.push(x - j); A.c.push(Math.cos(psi)); A.s.push(Math.sin(psi)); A.m.push(m); A.t.push(t); const l = L3(nT, nD, nE) || 1; A.n.push(nT / l, nD / l, nE / l); A.col.push(...rgb(hex), 0); A.mat.push(Math.round(rough * 255), Math.round(metal * 255), look * 16, 0); A.uv.push(ph, 0); A.rest.push(Math.cos(psi) * r * m + arm * 0.37, y, Math.sin(psi) * r * m); return i; };
  const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return (Math.round(lerp(p[0], q[0], t)) << 16) | (Math.round(lerp(p[1], q[1], t)) << 8) | Math.round(lerp(p[2], q[2], t)); }, lowC = lin(k.low), topC = lin(k.top), cup = lin(k.cup), along = (u) => { let j = 0; while (j < RINGS - 2 && len[j + 1] < u) j++; return j + clamp((u - len[j]) / (len[j + 1] - len[j]), 0, 1); };
  const band = (arm, x0, prof, hex, look, rough, metal, ph) => { const rows = prof.map(([t, m]) => { const r = []; for (let q = 0; q < SIDES; q++) r.push(put(arm, x0, (q / SIDES) * TAU, m, t, 0, 1, 0, hex, look, rough, metal, ph)); return r; }); for (let a = 0; a < rows.length - 1; a++) for (let q = 0; q < SIDES; q++) { const b = (q + 1) % SIDES; A.ix.push(rows[a][q], rows[a][b], rows[a + 1][q], rows[a][b], rows[a + 1][b], rows[a + 1][q]); } };
  for (let a = 0; a < 8; a++) {
    // The arm itself, paler underneath.
    const id0 = A.arm.length; for (let j = 0; j < RINGS; j++) for (let q = 0; q < SIDES; q++) { const psi = (q / SIDES) * TAU, un = sat(Math.cos(psi)); put(a, j, psi, 1 - 0.2 * un, 0, 0.05, 1, 0, mix(mix(topC, lowC, 1 - 0.7 * Math.sin(Math.min(1, (j / RINGS) * 1.25) * Math.PI) ** 0.8), cup, un * un * 0.65), LOOK.octopus, 0.4); }
    for (let j = 0; j < RINGS - 1; j++) for (let q = 0; q < SIDES; q++) { const b = (q + 1) % SIDES, o = id0 + j * SIDES; A.ix.push(o + q, o + b, o + SIDES + q, o + b, o + SIDES + b, o + SIDES + q); }
    const end = put(a, RINGS - 1, 0, 0, rad[RINGS - 1], 1, 0, 0, lowC, LOOK.octopus, 0.4), o = id0 + (RINGS - 1) * SIDES; for (let q = 0; q < SIDES; q++) A.ix.push(o + q, o + ((q + 1) % SIDES), end);
    // Two rows of suckers, smaller and closer toward the tip.
    let u = 0.05, row = 0; const total = long + tip; while (u < total * 0.95) { const x = along(u), j = Math.floor(x), r = lerp(rad[j], rad[Math.min(RINGS - 1, j + 1)], x - j), R = r * 0.42, side = (row % 2 ? -1 : 1) * 0.62, S = r > 0.02 ? 7 : 6, prof = [[1.05, -0.35, 0.3], [0.96, 0.34, 1], [0.6, 0.42, 0.9], [0.36, 0.06, 0.6]], rows = prof.map(([pr, h, up]) => { const l = []; for (let q = 0; q < S; q++) { const w = (q / S) * TAU, cx = Math.cos(w), cy = Math.sin(w), dir = pr > 0.7 ? 1 : -0.6; l.push(put(a, x, side + (cy * pr * R) / r, 0.86 + (h * R) / r, cx * pr * R, cx * (1 - up) * dir, up, cy * (1 - up) * dir, pr > 0.5 ? cup : mix(cup, topC, 0.55), k === KIND.kraken ? LOOK.lit : LOOK.plain, 0.4, 0, u / total + a * 0.13)); } return l; }), mid = put(a, x, side, 0.86 + 0.02, 0, 0, 1, 0, mix(cup, topC, 0.7), k === KIND.kraken ? LOOK.lit : LOOK.plain, 0.5, 0, u / total + a * 0.13); for (let p = 0; p < 3; p++) for (let q = 0; q < S; q++) { const b = (q + 1) % S; A.ix.push(rows[p][q], rows[p][b], rows[p + 1][q], rows[p][b], rows[p + 1][b], rows[p + 1][q]); } for (let q = 0; q < S; q++) A.ix.push(rows[3][q], rows[3][(q + 1) % S], mid); u += Math.max(0.0098, r * 0.6); row++; }
    if (id === 'kraken') for (const [u0, w] of [[0.13, 0.013], [0.3, 0.012], [0.47, 0.01], [0.63, 0.009]]) band(a, along(u0 * total), [[-w, 0.95], [-w * 0.8, 1.17], [w * 0.8, 1.17], [w, 0.95]], 0xffb23c, LOOK.gold, 0.2, 1);
    if (id === 'ring') for (let i = 0; i < 6; i++) { const x = along((0.1 + i * 0.135) * total), j = Math.floor(x), r = lerp(rad[j], rad[j + 1], x - j), R = r * 0.86, M = 16, disc = (r0, r1, m, hex, look, ph) => { const l = []; for (let q = 0; q < M; q++) for (const rr of [r0, r1]) { const w = (q / M) * TAU; l.push(put(a, x, Math.PI + (Math.sin(w) * rr) / r, m, Math.cos(w) * rr, 0, 1, 0, hex, look, 0.3, 0, ph)); } for (let q = 0; q < M; q++) { const p = q * 2, n = ((q + 1) % M) * 2; A.ix.push(l[p], l[n], l[p + 1], l[p + 1], l[n], l[n + 1]); } }; disc(0.0002, R * 1.3, 1.07, lin(0x3a2410), LOOK.plain, 0); disc(R * 0.6, R, 1.12, lin(0x1e9bff), LOOK.lit, i / 6 + a * 0.21); }
  }
  // Skin stretched between neighbouring arms, [arm, next arm, how far down, columns].
  if (k.web) { const pairs = id === 'flapjack' ? [[0, 1], [1, 2], [2, 3], [3, 7], [7, 6], [6, 5], [5, 4]] : [[2, 3], [3, 7], [7, 6]]; for (const [a, b] of pairs) { const J = id === 'flapjack' ? 25 : RINGS - 3, M = 7, base = A.arm.length + W.reduce((s, w) => s + w.J * w.M, 0); W.push({ a, b, J, M, base }); } }
  // Colours and pattern for the webs, which are worked out point by point as they move.
  const web = { col: [], mat: [], uv: [], rest: [], ix: [] }; for (const w of W) { for (let j = 0; j < w.J; j++) for (let m = 0; m < w.M; m++) { const u = j / (w.J - 1), e = 1 - Math.abs((m / (w.M - 1)) * 2 - 1), flap = id === 'flapjack'; C.setHex(flap ? mix(topC, lowC, 0.3 + 0.7 * u) : mix(mix(topC, lin(0xe0459a), sat(u * 1.6)), lin(0x49d0e0), smooth(0.55, 1, u) * (0.35 + 0.65 * e)), THREE.LinearSRGBColorSpace); const h = flap ? mix(topC, lowC, 0.3 + 0.7 * u) : mix(mix(topC, lin(0xe0459a), sat(u * 1.6)), lin(0x49d0e0), smooth(0.55, 1, u) * (0.35 + 0.65 * e)); web.col.push(...rgb(h), flap ? 0 : 46); web.mat.push(flap ? 110 : 60, 0, (flap ? LOOK.octopus : LOOK.pearl) * 16, 0); web.uv.push(m / (w.M - 1), flap ? 0 : 10 + u); web.rest.push(w.a * 0.4 + (m / (w.M - 1)) * 0.22, len[j], 0.5); } for (let j = 0; j < w.J - 1; j++) for (let m = 0; m < w.M - 1; m++) { const o = w.base + j * w.M + m; web.ix.push(o, o + 1, o + w.M, o + 1, o + w.M + 1, o + w.M); } }
  const P = { k, W, rad, len, n: A.arm.length, total: A.arm.length + web.uv.length / 2, ring: new Uint16Array(A.ring), f: new Float32Array(A.f), c: new Float32Array(A.c), s: new Float32Array(A.s), m: new Float32Array(A.m), t: new Float32Array(A.t), nn: new Float32Array(A.n), col: new Uint8Array([...A.col, ...web.col]), mat: new Uint8Array([...A.mat, ...web.mat]), uv: new Float32Array([...A.uv, ...web.uv]), rest: new Float32Array([...A.rest, ...web.rest]), ix: new Uint32Array([...A.ix, ...web.ix]) };
  plans.set(id, P); return P;
}

const V = new THREE.Vector3(), O = new THREE.Vector3(), Tt = new THREE.Vector3(), Vv = new THREE.Vector3(), Bb = new THREE.Vector3(), Q0 = new THREE.Vector3(), side3 = new THREE.Vector3(), MI = new THREE.Matrix4();
export class Octo {
  constructor(scene, id, h) {
    this.id = id; this.p = plan(id); const mat = material('octopus'), g = new THREE.BufferGeometry(), P = this.p; this.head = new THREE.Mesh(headOf(id, h), mat); this.head.matrixAutoUpdate = false;
    this.pos = new THREE.BufferAttribute(new Float32Array(P.total * 3), 3); this.nor = new THREE.BufferAttribute(new Float32Array(P.total * 3), 3); for (const a of [this.pos, this.nor]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('color', new THREE.BufferAttribute(P.col, 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(P.mat, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(P.uv, 2)); g.setAttribute('aRest', new THREE.BufferAttribute(P.rest, 3)); g.setIndex(new THREE.BufferAttribute(P.ix, 1));
    this.arms = new THREE.Mesh(g, mat); for (const m of [this.head, this.arms]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.visible = false; scene.add(m); }
    this.at = null; this.pt = new Float64Array(8 * N * 3); this.to = new Float64Array(8 * N * 3); const R = RINGS * 8; this.cx = new Float32Array(R * 3); this.tx = new Float32Array(R * 3); this.vx = new Float32Array(R * 3); this.bx = new Float32Array(R * 3); this.cheer = 0; this.on = false; this.seed = Array.from({ length: 8 }, (_, i) => rng(i * 77 + 5)() * 9);
  }
  free() { this.head.removeFromParent(); this.arms.removeFromParent(); this.arms.geometry.dispose(); }
  show(on) { this.on = on; this.head.visible = this.arms.visible = on; if (!on) this.at = null; }

  // helm, waist: where the helmet and the torso are. cheer: 0..1, arms thrown up. loose: how much they flail.
  update(dt, t, helm, waist, { cheer = 0, loose = 0 } = {}) {
    this.t0 = t; this.head.matrix.copy(helm); this.head.matrixWorldNeedsUpdate = true; const { p } = this, k = p.k, { pt, to } = this; this.cheer += (cheer - this.cheer) * (1 - Math.exp(-dt * 5)); O.setFromMatrixPosition(waist); const jump = !this.at || this.at.distanceTo(O) > 1.5; this.at = (this.at || new THREE.Vector3()).copy(O);
    for (let a = 0; a < 8; a++) {
      const q = a % 4, sd = a < 4 ? 1 : -1, th = FROM[q], sway = this.seed[a], up = this.cheer, w0 = a * N * 3;
      for (let i = 0; i < N; i++) {
        const o = w0 + i * 3, s = i / (N - 1); if (i === 0) { const r = root(th); V.set(r[0] * sd, r[1], r[2]).applyMatrix4(helm); } else {
          const flap = this.id === 'flapjack', h = (flap ? BROLLY : HANG)[q][i - 1], c = CHEER[q][i - 1], r = flap ? 1 : k.reach, bx = Math.sin(th) * RIM, bz = -Math.cos(th) * RIM, by = NECK + RIMY, hx = bx + (h[0] - bx) * (0.55 + 0.45 * r), hy = by + (h[1] - by) * r, hz = bz + (h[2] - bz) * (0.55 + 0.45 * r); V.set(lerp(hx, bx + (c[0] - bx) * r, up), lerp(hy, by + (c[1] - by) * r, up), lerp(hz, bz + (c[2] - bz) * r, up));
          // Never still: a slow wave runs down each arm, bigger toward the end.
          const am = (0.012 + 0.05 * s * s) * (1 + up * 1.4 + loose * 2.2), ph = t * (1.05 + up * 2.1 + loose * 3) + sway - s * 4.4, wv = Math.sin(ph) * am, wo = Math.cos(ph * 0.83 + 1.7) * am * 0.75; V.x += Math.cos(th) * wv + Math.sin(th) * Math.max(wo, -0.01); V.z += Math.sin(th) * wv - Math.cos(th) * Math.max(wo, -0.01); V.y += wo * 0.35 * s; V.x *= sd; V.applyMatrix4(waist);
          if (i === 1) { const f = 0.5; Q0.set(Math.sin(th) * (RIM + 0.05) * sd, RIMY - 0.05, -Math.cos(th) * (RIM + 0.05)).applyMatrix4(helm); V.lerp(Q0, f * (1 - up)); }
        }
        to[o] = V.x; to[o + 1] = V.y; to[o + 2] = V.z; const e = jump || i === 0 ? 1 : 1 - Math.exp(-dt * lerp(26, 5.5, s)); pt[o] += (V.x - pt[o]) * e; pt[o + 1] += (V.y - pt[o + 1]) * e; pt[o + 2] += (V.z - pt[o + 2]) * e;
      }
      for (let i = 1; i < N; i++) { const o = w0 + i * 3, L = L3(to[o] - to[o - 3], to[o + 1] - to[o - 2], to[o + 2] - to[o - 1]), x = pt[o] - pt[o - 3], y = pt[o + 1] - pt[o - 2], z = pt[o + 2] - pt[o - 1], d = L3(x, y, z) || 1, m = L / d; pt[o] = pt[o - 3] + x * m; pt[o + 1] = pt[o - 2] + y * m; pt[o + 2] = pt[o - 1] + z * m; }
      this.#bend(a, sd, th, t, waist);
    }
    this.#skin();
  }

  // Run a smooth line through an arm's points, then roll the tip up, keeping track of which way is under.
  #bend(a, sd, th, t, waist) {
    const { p, pt, cx, tx, vx, bx } = this, w0 = a * N * 3, r0 = a * RINGS * 3, up = this.cheer; Q0.set(Math.sin(th) * sd, 0, -Math.cos(th)).transformDirection(waist); side3.set(Math.cos(th) * sd, 0, Math.sin(th)).transformDirection(waist); const ox = Q0.x, oy = Q0.y, oz = Q0.z, lx = side3.x, ly = side3.y, lz = side3.z; let px = 0, py = 0, pz = 0;
    for (let j = 0; j < RINGS; j++) {
      const o = r0 + j * 3; let x, y, z;
      if (j < BODY) { const u = (j / (BODY - 1)) * (N - 1), i = Math.min(N - 2, Math.floor(u)), f = u - i, g = (n, c) => pt[w0 + clamp(n, 0, N - 1) * 3 + c], cr = (c) => { const A = g(i - 1, c), B = g(i, c), C = g(i + 1, c), D = g(i + 2, c); return B + 0.5 * f * (C - A + f * (2 * A - 5 * B + 4 * C - D + f * (3 * (B - C) + D - A))); }; x = cr(0); y = cr(1); z = cr(2); }
      else { // roll: turn a little further at every step, always toward the underside
        const u = (j - BODY + 1) / TIP, ds = p.len[j] - p.len[j - 1], turn = p.k.curl * (0.62 + 0.24 * Math.sin(t * 0.7 + this.seed[a])) * (0.22 + 0.62 * u); if (j === BODY) { Tt.set(tx[o - 3], tx[o - 2], tx[o - 1]); Vv.set(ox * 0.75 + lx * 0.25, oy + 0.62 - up * 1.9, oz * 0.75 + lz * 0.25).multiplyScalar(up > 0.5 ? 1 : 1); Vv.addScaledVector(Tt, -Vv.dot(Tt)).normalize(); } const c = Math.cos(turn), s = Math.sin(turn); Bb.copy(Tt); Tt.multiplyScalar(c).addScaledVector(Vv, s); Vv.multiplyScalar(c).addScaledVector(Bb, -s); x = px + Tt.x * ds; y = py + Tt.y * ds; z = pz + Tt.z * ds; }
      cx[o] = x; cx[o + 1] = y; cx[o + 2] = z; if (j) { let A = x - px, B = y - py, C = z - pz, d = L3(A, B, C) || 1; A /= d; B /= d; C /= d; tx[o] = A; tx[o + 1] = B; tx[o + 2] = C; if (j === 1) { tx[r0] = A; tx[r0 + 1] = B; tx[r0 + 2] = C; } } px = x; py = y; pz = z;
    }
    for (let j = 0; j < RINGS; j++) { // underside: against the body at the top, round the side, then inside the roll
      const o = r0 + j * 3, u = smooth(0.25, 0.95, j / BODY), a0 = (1 - u) * (1 - u), a1 = 2 * u * (1 - u) * 1.3, a2 = u * u; let x, y, z; if (j >= BODY) { const nx = tx[o] - tx[o - 3], ny = tx[o + 1] - tx[o - 2], nz = tx[o + 2] - tx[o - 1]; x = nx; y = ny; z = nz; } else { const ex = ox * 0.75 + lx * 0.25, ey = oy + 0.62 - up * 1.9, ez = oz * 0.75 + lz * 0.25; x = -ox * a0 + lx * a1 + ex * a2; y = -oy * a0 - 0.25 * a0 + ly * a1 + ey * a2; z = -oz * a0 + lz * a1 + ez * a2; }
      const T0 = tx[o], T1 = tx[o + 1], T2 = tx[o + 2]; let d = x * T0 + y * T1 + z * T2; x -= d * T0; y -= d * T1; z -= d * T2; d = L3(x, y, z); if (d < 1e-5) { x = vx[o - 3]; y = vx[o - 2]; z = vx[o - 1]; d = 1; } x /= d; y /= d; z /= d; vx[o] = x; vx[o + 1] = y; vx[o + 2] = z; bx[o] = T1 * z - T2 * y; bx[o + 1] = T2 * x - T0 * z; bx[o + 2] = T0 * y - T1 * x;
    }
  }
  // Hang every point of the mesh on the bent arms.
  #skin() {
    const { p, cx, tx, vx, bx } = this, A = this.pos.array, B = this.nor.array, { x: X, y: Y, z: Z } = this.at, { ring: R, f, c, s, m, t, nn, rad } = p; this.arms.position.copy(this.at);
    for (let i = 0, o = 0; i < p.n; i++, o += 3) {
      const j = R[i], a = j * 3, b = a + 3, u = f[i], v = 1 - u, jr = j % RINGS, r = (rad[jr] * v + rad[jr + 1] * u) * m[i], C = c[i], S = s[i], tt = t[i], T0 = tx[a] * v + tx[b] * u, T1 = tx[a + 1] * v + tx[b + 1] * u, T2 = tx[a + 2] * v + tx[b + 2] * u, V0 = vx[a] * v + vx[b] * u, V1 = vx[a + 1] * v + vx[b + 1] * u, V2 = vx[a + 2] * v + vx[b + 2] * u, B0 = bx[a] * v + bx[b] * u, B1 = bx[a + 1] * v + bx[b + 1] * u, B2 = bx[a + 2] * v + bx[b + 2] * u;
      const D0 = V0 * C + B0 * S, D1 = V1 * C + B1 * S, D2 = V2 * C + B2 * S, n0 = nn[o], n1 = nn[o + 1], n2 = nn[o + 2]; A[o] = cx[a] * v + cx[b] * u + T0 * tt + D0 * r - X; A[o + 1] = cx[a + 1] * v + cx[b + 1] * u + T1 * tt + D1 * r - Y; A[o + 2] = cx[a + 2] * v + cx[b + 2] * u + T2 * tt + D2 * r - Z;
      B[o] = T0 * n0 + D0 * n1 + (B0 * C - V0 * S) * n2; B[o + 1] = T1 * n0 + D1 * n1 + (B1 * C - V1 * S) * n2; B[o + 2] = T2 * n0 + D2 * n1 + (B2 * C - V2 * S) * n2;
    }
    const flap = this.id === 'flapjack'; for (const w of p.W) {
      const { J, M, base } = w, a = w.a * RINGS * 3, b = w.b * RINGS * 3; for (let j = 0; j < J; j++) for (let q = 0; q < M; q++) { const u = q / (M - 1), e = 4 * u * (1 - u), l = j / (J - 1), o = (base + j * M + q) * 3, ja = a + j * 3, jb = b + j * 3; let x = cx[ja] * (1 - u) + cx[jb] * u - X, y = cx[ja + 1] * (1 - u) + cx[jb + 1] * u - Y, z = cx[ja + 2] * (1 - u) + cx[jb + 2] * u - Z; const g = L3(cx[jb] - cx[ja], cx[jb + 1] - cx[ja + 1], cx[jb + 2] - cx[ja + 2]), h = Math.hypot(x, z) || 1, puff = flap ? 0.16 * g * e : 0.1 * g * e * Math.sin(l * 5 + this.t0 * 1.3), hem = flap ? -0.22 * g * e * l * l : -(0.15 + 0.2 * l) * g * e * l; A[o] = x + (x / h) * puff; A[o + 1] = y + hem; A[o + 2] = z + (z / h) * puff; }
      const at = (j, q) => (base + clamp(j, 0, J - 1) * M + clamp(q, 0, M - 1)) * 3; for (let j = 0; j < J; j++) for (let q = 0; q < M; q++) { const e = at(j, q + 1), f2 = at(j, q - 1), g = at(j + 1, q), h = at(j - 1, q), ax = A[e] - A[f2], ay = A[e + 1] - A[f2 + 1], az = A[e + 2] - A[f2 + 2], bx2 = A[g] - A[h], by = A[g + 1] - A[h + 1], bz = A[g + 2] - A[h + 2], nx = ay * bz - az * by, ny = az * bx2 - ax * bz, nz = ax * by - ay * bx2, d = L3(nx, ny, nz) || 1, o = at(j, q); B[o] = nx / d; B[o + 1] = ny / d; B[o + 2] = nz / d; }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
}

// ---- what you see of it yourself: gloves and sleeves to match, and an arm wound round yours -------------
export const gloves = (id) => { const { hand, suit } = KIND[id], dim = (hex, m) => { const f = (v) => Math.round(255 * Math.min(1, ((hex >> v & 255) / 255) ** 2.2 * m)); return (f(16) << 16) | (f(8) << 8) | f(0); }; return { glove: { color: dim(hand, 1), rough: 0.46, look: LOOK.rubber }, seam: id === 'kraken' ? GOLD : { color: dim(hand, 0.5), rough: 0.55, look: LOOK.rubber }, cloth: { color: dim(suit[1], 0.95), rough: 0.85, look: LOOK.rubber } }; };
// wide(y): radius of the sleeve y metres up from the wrist. from, to: where on it the arm starts and ends.
export function coil(K, id, wide, from, to, turns, phase) {
  const k = KIND[id], n = 88, S = 10, C = [], T = [], E = [], Ax = [], R = [], v = (...a) => new THREE.Vector3(...a), top = lin(k.top), low = lin(k.low), cup = lin(k.cup), lit = id === 'kraken';
  for (let i = 0; i <= n; i++) { const u = i / n, y = lerp(from, to, u + 0.03 * Math.sin(u * 9)), a = phase + u * turns * TAU, r = lerp(0.0195, 0.0036, u ** 0.9) * (0.7 + 0.3 * k.thick), l = wide(y) + r * 0.72 + 0.012 * smooth(0.93, 1, u); C.push(v(Math.cos(a) * l, y, Math.sin(a) * l)); E.push(v(Math.cos(a), 0, Math.sin(a))); R.push(r); }
  for (let i = 0; i <= n; i++) { const t = C[Math.min(n, i + 1)].clone().sub(C[Math.max(0, i - 1)]).normalize(); T.push(t); const x = t.clone().cross(E[i]).normalize(); if (x.y < 0) x.negate(); Ax.push(x); E[i] = x.clone().cross(t).normalize().multiplyScalar(Math.sign(x.clone().cross(t).dot(E[i])) || 1); }
  const p = [], nn = [], ix = []; for (let i = 0; i <= n; i++) for (let q = 0; q < S; q++) { const w = (q / S) * TAU, d = Ax[i].clone().multiplyScalar(Math.cos(w)).addScaledVector(E[i], Math.sin(w)); p.push(...C[i].clone().addScaledVector(d, R[i]).toArray()); nn.push(...d.toArray()); }
  const hand = Ax[0].clone().cross(E[0]).dot(T[0]) > 0; for (let i = 0; i < n; i++) for (let q = 0; q < S; q++) { const a = i * S + q, b = i * S + ((q + 1) % S); if (hand) ix.push(a, b, a + S, b, b + S, a + S); else ix.push(a, a + S, b, b, a + S, b + S); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setIndex(ix); K.add(g, null, { color: id === 'flapjack' ? low : mixed(top, low, 0.4), look: LOOK.octopus, rough: 0.4 }); K.add(ball(R[n], 8, 6), xf(...C[n].toArray()), { color: low, look: LOOK.octopus, rough: 0.4 });
  // Suckers on the side that faces you.
  let at = 1.5, row = 0; while (at < n - 1) { const i = Math.floor(at), r = R[i], d = Ax[i].clone().multiplyScalar(row % 2 ? 0.93 : 0.86).addScaledVector(E[i], row % 2 ? 0.52 : -0.3).normalize(), m = new THREE.Matrix4().compose(C[i].clone().addScaledVector(d, r * 0.9), new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), d), v(1, 1, 1).multiplyScalar(r * 0.44)); K.add(CUP, m, { color: cup, rough: 0.4, look: lit ? LOOK.lit : LOOK.plain, uv: [0, 0] }); const step = C[Math.min(n, i + 1)].distanceTo(C[i]) || 0.004; at += (r * 0.62) / step; row++; }
  const wrap = (i0, w, out, o) => { const a = Math.max(0, i0 - w), b = Math.min(n, i0 + w), q = [], qn = [], qi = [], c = b - a + 1; for (let i = a; i <= b; i++) for (let j = 0; j <= S; j++) { const t = (j / S) * TAU, d = Ax[i].clone().multiplyScalar(Math.cos(t)).addScaledVector(E[i], Math.sin(t)); q.push(...C[i].clone().addScaledVector(d, R[i] * out).toArray()); qn.push(...d.toArray()); } for (let i = 0; i < c - 1; i++) for (let j = 0; j < S; j++) { const e = i * (S + 1) + j; if (hand) qi.push(e, e + 1, e + S + 1, e + 1, e + S + 2, e + S + 1); else qi.push(e, e + S + 1, e + 1, e + 1, e + S + 1, e + S + 2); } const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); h.setAttribute('normal', new THREE.Float32BufferAttribute(qn, 3)); h.setIndex(qi); K.add(h, null, o); };
  if (id === 'kraken') for (const i of [10, 26, 41, 55, 68]) wrap(i, 1, 1.13, GOLD);
  if (id === 'ring') for (let i = 0; i < 9; i++) { const j = 6 + i * 9, r = R[j], c = C[j].clone(), d = Ax[j].clone().multiplyScalar(0.1).addScaledVector(E[j], 1).normalize(), side = d.clone().cross(T[j]).normalize(), put = (r0, r1, up, o) => { const q = [], qn = [], qi = [], u = [], M = 20; for (let a = 0; a < M; a++) for (const rr of [r0, r1]) { const w = (a / M) * TAU, s = (Math.sin(w) * rr) / r, e = d.clone().multiplyScalar(Math.cos(s)).addScaledVector(side, Math.sin(s)); q.push(...c.clone().addScaledVector(T[j], Math.cos(w) * rr).addScaledVector(e, r * up).toArray()); qn.push(...e.toArray()); u.push(i / 9, 0); } for (let a = 0; a < M; a++) { const x = a * 2, y = ((a + 1) % M) * 2; qi.push(x, x + 1, y, x + 1, y + 1, y, x, y, x + 1, x + 1, y, y + 1); } const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); h.setAttribute('normal', new THREE.Float32BufferAttribute(qn, 3)); h.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); h.setIndex(qi); K.add(h, null, o); }; put(0.0002, r * 1.15, 1.05, { color: lin(0x3a2410), rough: 0.35 }); put(r * 0.52, r * 0.9, 1.1, { color: lin(0x1e9bff), look: LOOK.lit }); }
  if (k.web) { // a frill along the edge, both faces
    const flap = id === 'flapjack', q = [], qn = [], u = [], qi = [], M = 5, last = n - 14; for (let i = 0; i <= last; i++) for (let j = 0; j < M; j++) { const w = j / (M - 1), len = (flap ? 0.03 : 0.036) * Math.sin(Math.PI * Math.min(1, (i / last) * 1.02)) ** 0.5, ruffle = Math.sin(i * (flap ? 0.62 : 0.5)) * 0.0085 * w, a = C[i].clone().addScaledVector(E[i], R[i] * 0.75 + len * w * 0.85).addScaledVector(Ax[i], len * w * 0.45 + ruffle); q.push(...a.toArray()); qn.push(...Ax[i].clone().multiplyScalar(0.85).addScaledVector(E[i], -0.45).addScaledVector(T[i], -Math.cos(i * 0.6) * 0.3 * w).normalize().toArray()); u.push(w, flap ? 0 : 10 + i / last); }
    for (let i = 0; i < last; i++) for (let j = 0; j < M - 1; j++) { const e = i * M + j; qi.push(e, e + 1, e + M, e + 1, e + M + 1, e + M); } const both2 = qi.slice(); for (let i = 0; i < qi.length; i += 3) both2.push(qi[i], qi[i + 2], qi[i + 1]); const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); h.setAttribute('normal', new THREE.Float32BufferAttribute(qn, 3)); h.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); h.setIndex(both2); K.add(h, null, flap ? { color: low, look: LOOK.octopus, rough: 0.45 } : { color: lin(0xd6409a), look: LOOK.pearl, rough: 0.22, glow: 0.16 });
  }
}
const mixed = (a, b, t) => { const f = (v) => Math.round(lerp((a >> v) & 255, (b >> v) & 255, t)); return (f(16) << 16) | (f(8) << 8) | f(0); };
const CUP = lathe([[0.001, 0.05], [0.34, 0.06], [0.6, 0.42], [0.95, 0.34], [1.02, -0.4]].reverse(), 12);
