// The seabed: one heightfield shared by rendering, movement, bullets and the chart.
import * as THREE from 'three';
import { clamp, distToLine, hyp, lerp, Noise, rng, sat, smooth } from './util.js';

export const SIZE = 400, CELLS = 320, STEP = SIZE / CELLS, HALF = SIZE / 2;
export const SEA = 34;        // height of the high-tide surface
export const R0 = 140;        // radius of dry ground when a match starts
const N = CELLS + 1;
const MAP = 1024;             // resolution of the painted ground map

export const PLACES = [
  { id: 'lantern', name: 'The Lantern', x: 6, z: -4, r: 26 },
  { id: 'meg', name: 'Rusty Meg', x: -72, z: 40, r: 34, flat: 30 },
  { id: 'ribs', name: 'The Ribcage', x: 60, z: 66, r: 24, flat: 14 },
  { id: 'coral', name: 'Coral Court', x: 80, z: -38, r: 27, flat: 12 },
  { id: 'kelp', name: 'Kelpwood', x: -68, z: -58, r: 30 },
  { id: 'street', name: 'Sunk Street', x: -6, z: 92, r: 27, flat: 27 },
  { id: 'boxes', name: 'Box Reef', x: 2, z: -92, r: 25, flat: 25 },
  { id: 'sub', name: 'Nettie', x: -114, z: -8, r: 19, flat: 17 },
  { id: 'pier', name: "Pier's End", x: 108, z: 20, r: 25, flat: 10 },
  { id: 'steps', name: 'Old Steps', x: 40, z: 25, r: 13, flat: 12 },
];
export const placeById = Object.fromEntries(PLACES.map((p) => [p.id, p]));

// The two gullies that give you somewhere to move out of sight.
const GUT = [[-160, -46], [-96, -33], [-46, -20], [-30, -40], [18, -53], [50, -68], [92, -86], [160, -100]];
const GUT2 = [[-34, 60], [-16, 47], [14, 47], [36, 44], [52, 38]];

// Blowholes: x, z, launch speed. The first throws you up to the lighthouse gallery.
export const VENTS = [[14.1, 1.4, 24.5], [-44, 24, 21], [64, 4, 21], [-24, -58, 22], [26, 72, 21], [44, -88, 21], [-92, -44, 21], [92, 58, 21]];

// Rusty Meg lies along this line; sand has drifted up against her port side.
export const MEG = { x: -72, z: 40, yaw: -0.93 };

export class Terrain {
  constructor(seed = 7) {
    this.noise = new Noise(seed);
    this.h = new Float32Array(N * N);
    this.pools = [];
    this.#shape();
    this.#paint();
  }

  #shape() {
    const { noise, h } = this;
    const raw = (x, z) => {
      let y = noise.fbm(x * 0.011 + 3.1, z * 0.011 - 1.7, 4) * 7;
      const w = noise.n2(x * 0.017 + 9, z * 0.017) * 16;
      const bar = Math.sin((x * 0.62 + z * 0.78 + w) * 0.085) * 0.5 + 0.5;
      y += bar * bar * 1.9 + noise.fbm(x * 0.06, z * 0.06, 3) * 0.9;
      const g = distToLine(x, z, GUT) + noise.n2(x * 0.09, z * 0.09) * 2.2;
      y -= smooth(12.5, 2.6, g) * 5;
      const g2 = distToLine(x, z, GUT2) + noise.n2(x * 0.1 + 4, z * 0.1) * 1.8;
      y -= smooth(9.5, 2.2, g2) * 3.2;
      return y;
    };
    for (const p of PLACES) p.y = raw(p.x, p.z);
    // Level ground under the built places.
    const lift = { street: 0.6, boxes: 0.4, meg: 0.2 };
    const at = (x, z) => {
      let y = raw(x, z);
      for (const p of PLACES) {
        if (!p.flat) continue;
        const d = hyp(x - p.x, z - p.z);
        if (d < p.flat + 14) y = lerp(y, p.y + (lift[p.id] || 0), smooth(p.flat + 13, p.flat, d));
      }
      // The Lantern stands on a rock mound with a level top.
      const L = PLACES[0], d = hyp(x - L.x, z - L.z), wob = noise.n2(x * 0.08 + 2, z * 0.08) * 3.2;
      const m = smooth(28, 9, d + wob * smooth(6, 14, d));
      y = lerp(y, L.y + 12, m);
      if (d > 8 && d < 27) y += Math.abs(noise.n2(x * 0.17, z * 0.17)) * 1.6 * smooth(8, 12, d) * smooth(27, 18, d);
      // Drifted sand against the wreck, high enough to walk up on deck.
      const c = Math.cos(MEG.yaw), s = Math.sin(MEG.yaw), dx = x - MEG.x, dz = z - MEG.z;
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      const drift = smooth(15, 3, Math.abs(lx + 13)) * smooth(21, 6.5, lz) * smooth(5.1, 6.4, lz);
      y += drift * 7.4;
      return y;
    };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] = at(i * STEP - HALF, j * STEP - HALF);

    // Tide pools: flat water sitting in shallow dips.
    const r = rng(91);
    const tries = 260;
    for (let k = 0; k < tries && this.pools.length < 34; k++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * 142, x = Math.cos(a) * d, z = Math.sin(a) * d, rad = r.range(3.2, 9.5);
      if (PLACES.some((p) => hyp(x - p.x, z - p.z) < (p.flat || p.r) * 0.95 + rad)) continue;
      if (this.pools.some((p) => hyp(x - p.x, z - p.z) < p.r + rad + 5)) continue;
      const e = 2.5, sl = Math.max(Math.abs(at(x + e, z) - at(x - e, z)), Math.abs(at(x, z + e) - at(x, z - e))) / (2 * e);
      if (sl > 0.2) continue;
      this.pools.push({ x, z, r: rad, y: 0 });
    }
    // A few by hand where they look good and make noise underfoot.
    for (const [x, z, rad] of [[-88, 8, 8], [30, 6, 6], [92, 50, 9], [-24, 74, 6], [96, -8, 8]]) this.pools.push({ x, z, r: rad, y: 0 });
    for (const [x, z] of VENTS) this.pools.push({ x, z, r: 1.35, y: 0, vent: true });
    for (const p of this.pools) {
      let lo = 1e9;
      for (let a = 0; a < 12; a++) lo = Math.min(lo, this.height(p.x + Math.cos(a / 1.91) * p.r, p.z + Math.sin(a / 1.91) * p.r));
      p.y = lo - 0.06;
      const e = Math.ceil((p.r * 2) / STEP), ci = Math.round((p.x + HALF) / STEP), cj = Math.round((p.z + HALF) / STEP);
      for (let j = Math.max(0, cj - e); j <= Math.min(N - 1, cj + e); j++)
        for (let i = Math.max(0, ci - e); i <= Math.min(N - 1, ci + e); i++) {
          const x = i * STEP - HALF, z = j * STEP - HALF, d = this.poolDist(p, x, z);
          const k2 = j * N + i;
          h[k2] = lerp(h[k2], p.y, p.vent ? smooth(3.6, 2.2, d) : smooth(1.75, 1.0, d));
        }
    }
  }

  // 0 at the middle of a pool, 1 at its shoreline.
  poolDist(p, x, z) {
    const wob = p.vent ? 1 : 1 + this.noise.n2(x * 0.17 + p.x, z * 0.17 - p.z) * 0.34;
    return hyp(x - p.x, z - p.z) / (p.r * wob);
  }

  height(x, z) {
    const fx = clamp((x + HALF) / STEP, 0, CELLS - 0.001), fz = clamp((z + HALF) / STEP, 0, CELLS - 0.001);
    const i = fx | 0, j = fz | 0, u = fx - i, w = fz - j, k = j * N + i, h = this.h;
    if (u + w < 1) return h[k] + u * (h[k + 1] - h[k]) + w * (h[k + N] - h[k]);
    const e = h[k + N + 1];
    return e + (1 - u) * (h[k + N] - e) + (1 - w) * (h[k + 1] - e);
  }
  normal(x, z, out) {
    const e = 0.7, a = this.height(x - e, z), b = this.height(x + e, z), c = this.height(x, z - e), d = this.height(x, z + e);
    const nx = a - b, nz = c - d, ny = 2 * e, l = Math.sqrt(nx * nx + ny * ny + nz * nz);
    out.x = nx / l; out.y = ny / l; out.z = nz / l;
    return out;
  }
  slope(x, z) {
    const e = 0.6;
    return hyp(this.height(x + e, z) - this.height(x - e, z), this.height(x, z + e) - this.height(x, z - e)) / (2 * e);
  }

  ray(ox, oy, oz, dx, dy, dz, max) {
    let t = 0, prev = 0, gap = oy - this.height(ox, oz);
    if (gap < 0) return 0;
    while (t < max) {
      if (dy > 0 && oy + dy * t > 24) return -1;
      const step = clamp(gap * 0.6, 0.25, 6);
      prev = t; t = Math.min(max, t + step);
      gap = oy + dy * t - this.height(ox + dx * t, oz + dz * t);
      if (gap < 0) {
        let a = prev, b = t;
        for (let i = 0; i < 9; i++) {
          const m = (a + b) / 2;
          if (oy + dy * m < this.height(ox + dx * m, oz + dz * m)) b = m; else a = m;
        }
        return b;
      }
    }
    return -1;
  }

  isPool(x, z) { return this.sample(x, z, 0) > 128; }
  sample(x, z, ch) {
    const i = clamp(((x + HALF) / SIZE) * MAP, 0, MAP - 1) | 0, j = clamp(((z + HALF) / SIZE) * MAP, 0, MAP - 1) | 0;
    return this.map[(j * MAP + i) * 4 + ch];
  }

  // Painted ground map. R pools, G contact shade, B rock, A weed.
  #paint() {
    const m = (this.map = new Uint8Array(MAP * MAP * 4)), { noise } = this;
    const L = PLACES[0], C = PLACES[3], K = PLACES[4];
    const coarse = 256, rock = new Float32Array(coarse * coarse), weed = new Float32Array(coarse * coarse);
    for (let j = 0; j < coarse; j++) for (let i = 0; i < coarse; i++) {
      const x = ((i + 0.5) / coarse - 0.5) * SIZE, z = ((j + 0.5) / coarse - 0.5) * SIZE;
      const n = noise.fbm(x * 0.035 + 5, z * 0.035, 3);
      let rk = smooth(0.62, 0.95, this.slope(x, z) + n * 0.25);
      rk = Math.max(rk, smooth(27, 19, hyp(x - L.x, z - L.z) + n * 9), smooth(0.36, 0.55, n));
      rk = Math.max(rk, smooth(30, 12, hyp(x - C.x, z - C.z)) * 0.75);
      rock[j * coarse + i] = rk;
      weed[j * coarse + i] = sat(smooth(0.05, 0.42, noise.fbm(x * 0.05 - 8, z * 0.05 + 2, 3)) * 0.6 + smooth(34, 12, hyp(x - K.x, z - K.z)) * 0.9);
    }
    const up = (a, i, j) => {
      const fx = clamp(((i + 0.5) / MAP) * coarse - 0.5, 0, coarse - 1.001), fz = clamp(((j + 0.5) / MAP) * coarse - 0.5, 0, coarse - 1.001);
      const x = fx | 0, z = fz | 0, u = fx - x, w = fz - z, k = z * coarse + x;
      return (a[k] * (1 - u) + a[k + 1] * u) * (1 - w) + (a[k + coarse] * (1 - u) + a[k + coarse + 1] * u) * w;
    };
    for (let j = 0; j < MAP; j++) for (let i = 0; i < MAP; i++) {
      const o = (j * MAP + i) * 4;
      m[o] = 0; m[o + 1] = 255;
      m[o + 2] = up(rock, i, j) * 255;
      m[o + 3] = up(weed, i, j) * 255;
    }
    const px = SIZE / MAP;
    for (const p of this.pools) {
      const e = Math.ceil((p.r * 2.6) / px), ci = ((p.x + HALF) / px) | 0, cj = ((p.z + HALF) / px) | 0;
      for (let j = Math.max(0, cj - e); j < Math.min(MAP, cj + e); j++) for (let i = Math.max(0, ci - e); i < Math.min(MAP, ci + e); i++) {
        const x = (i + 0.5) * px - HALF, z = (j + 0.5) * px - HALF;
        const d = this.poolDist(p, x, z), o = (j * MAP + i) * 4;
        m[o] = Math.max(m[o], sat(0.5 + (1.04 - d) * 0.75) * 255);
      }
    }
  }

  // Darken the ground where something stands on it.
  stamp(x, z, r, k = 0.6, soft = 1.6) {
    const px = SIZE / MAP, R = r * soft + 0.6, e = Math.ceil(R / px), ci = ((x + HALF) / px) | 0, cj = ((z + HALF) / px) | 0;
    for (let j = Math.max(0, cj - e); j < Math.min(MAP, cj + e + 1); j++) for (let i = Math.max(0, ci - e); i < Math.min(MAP, ci + e + 1); i++) {
      const d = hyp((i + 0.5) * px - HALF - x, (j + 0.5) * px - HALF - z), o = (j * MAP + i) * 4 + 1;
      this.map[o] *= 1 - k * smooth(R, r * 0.55, d);
    }
  }
  stampBox(x, z, hw, hd, yaw, k = 0.6, soft = 1.3) {
    const px = SIZE / MAP, R = hyp(hw, hd) + soft, e = Math.ceil(R / px), ci = ((x + HALF) / px) | 0, cj = ((z + HALF) / px) | 0;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (let j = Math.max(0, cj - e); j < Math.min(MAP, cj + e + 1); j++) for (let i = Math.max(0, ci - e); i < Math.min(MAP, ci + e + 1); i++) {
      const dx = (i + 0.5) * px - HALF - x, dz = (j + 0.5) * px - HALF - z;
      const qx = Math.max(0, Math.abs(dx * c - dz * s) - hw), qz = Math.max(0, Math.abs(dx * s + dz * c) - hd), o = (j * MAP + i) * 4 + 1;
      this.map[o] *= 1 - k * smooth(soft, 0, hyp(qx, qz));
    }
  }

  textures() {
    const t = new THREE.DataTexture(this.map, MAP, MAP, THREE.RGBAFormat);
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    const hf = new Uint16Array(N * N);
    for (let i = 0; i < hf.length; i++) hf[i] = THREE.DataUtils.toHalfFloat(this.h[i]);
    const ht = new THREE.DataTexture(hf, N, N, THREE.RedFormat, THREE.HalfFloatType);
    ht.magFilter = ht.minFilter = THREE.LinearFilter; ht.needsUpdate = true;
    return { map: t, height: ht };
  }

  // Split into tiles so most of it can be skipped when off screen.
  meshes(material, tiles = 8) {
    const out = [], per = CELLS / tiles, h = this.h;
    for (let tz = 0; tz < tiles; tz++) for (let tx = 0; tx < tiles; tx++) {
      const n = per + 1, p = new Float32Array(n * n * 3), q = new Float32Array(n * n * 3), ix = [];
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const gi = tx * per + i, gj = tz * per + j, k = gj * N + gi, o = (j * n + i) * 3;
        p[o] = gi * STEP - HALF; p[o + 1] = h[k]; p[o + 2] = gj * STEP - HALF;
        const l = h[gj * N + Math.max(0, gi - 1)], r = h[gj * N + Math.min(CELLS, gi + 1)];
        const u = h[Math.max(0, gj - 1) * N + gi], d = h[Math.min(CELLS, gj + 1) * N + gi];
        const nx = l - r, nz = u - d, ny = 2 * STEP, ln = Math.sqrt(nx * nx + ny * ny + nz * nz);
        q[o] = nx / ln; q[o + 1] = ny / ln; q[o + 2] = nz / ln;
        if (i < per && j < per) { const a = j * n + i; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(q, 3));
      g.setIndex(ix);
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, material);
      mesh.receiveShadow = true; mesh.castShadow = true;
      out.push(mesh);
    }
    return out;
  }
}
