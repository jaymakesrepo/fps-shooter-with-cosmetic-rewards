// Clay: soft shapes that melt into one another, and a skin grown over them.
// A shape is a function that says how far a point is from its surface, less than nothing inside.
import * as THREE from 'three';
import { clamp, lerp } from './util.js';

export const L3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
export const orb = (a, b, c, r) => (x, y, z) => L3(x - a, y - b, z - c) - r;
export const egg = (a, b, c, p, q, r, tilt = 0) => { const s = Math.sin(tilt), k = Math.cos(tilt); return (x, y, z) => { x -= a; y -= b; z -= c; const Y = y * k + z * s, Z = z * k - y * s, m = L3(x / p, Y / q, Z / r), n = L3(x / (p * p), Y / (q * q), Z / (r * r)); return n > 1e-6 ? (m * (m - 1)) / n : -Math.min(p, q, r); }; };
export const limb = (A, B, ra, rb) => { const u = B[0] - A[0], v = B[1] - A[1], w = B[2] - A[2], n = u * u + v * v + w * w; return (x, y, z) => { x -= A[0]; y -= A[1]; z -= A[2]; const t = clamp((x * u + y * v + z * w) / n, 0, 1); return L3(x - u * t, y - v * t, z - w * t) - lerp(ra, rb, t); }; };
export const melt = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const cut = (a, b, k) => -melt(-a, b, k);
export const both = (f) => (x, y, z) => f(Math.abs(x), y, z);

// Skin over a field: one point in every cell the surface crosses, then pulled exactly onto it.
export function grow(f, lo, hi, h) {
  const B = 4, n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h / B) * B + 1), [nx, ny, nz] = n, at = (i, j, k) => (k * ny + j) * nx + i, v = new Float32Array(nx * ny * nz), done = new Uint8Array(v.length), near = [], bx = (nx - 1) / B, by = (ny - 1) / B, bz = (nz - 1) / B, seen = new Uint8Array(bx * by * bz);
  const look = (i, j, k) => { if (i < 0 || j < 0 || k < 0 || i >= bx || j >= by || k >= bz) return; const o = (k * by + j) * bx + i; if (!seen[o]) { seen[o] = 1; near.push(i * B, j * B, k * B); } };
  for (let k = 0; k < bz; k++) for (let j = 0; j < by; j++) for (let i = 0; i < bx; i++) { const c = f(lo[0] + (i + 0.5) * B * h, lo[1] + (j + 0.5) * B * h, lo[2] + (k + 0.5) * B * h); if (Math.abs(c) < B * h * 0.9) look(i, j, k); for (let c2 = k * B; c2 < k * B + B; c2++) for (let b = j * B; b < j * B + B; b++) for (let a = i * B; a < i * B + B; a++) { const o = at(a, b, c2); if (!done[o]) v[o] = c; } }
  for (let q = 0; q < near.length; q += 3) {   // the list grows as the surface leads out of one block and into the next
    const [i0, j0, k0] = [near[q], near[q + 1], near[q + 2]]; for (let k = k0; k <= k0 + B; k++) for (let j = j0; j <= j0 + B; j++) for (let i = i0; i <= i0 + B; i++) { const o = at(i, j, k); if (!done[o]) { done[o] = 1; v[o] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h); } }
    for (let ax = 0; ax < 3; ax++) for (const side of [0, B]) { let on = 0, off = 0; for (let a = 0; a <= B; a++) for (let b = 0; b <= B; b++) { if (v[ax === 0 ? at(i0 + side, j0 + a, k0 + b) : ax === 1 ? at(i0 + a, j0 + side, k0 + b) : at(i0 + a, j0 + b, k0 + side)] < 0) on = 1; else off = 1; } if (on && off) { const d = side ? 1 : -1; look(i0 / B + (ax === 0 ? d : 0), j0 / B + (ax === 1 ? d : 0), k0 / B + (ax === 2 ? d : 0)); } }
  }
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
