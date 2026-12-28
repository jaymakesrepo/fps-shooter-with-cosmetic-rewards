// Small maths, random and noise helpers shared by every module.

export const TAU = Math.PI * 2;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
// Frame-rate independent easing towards a target.
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angDiff = (a, b) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};
export const dampAng = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
export const hyp = (x, z) => Math.sqrt(x * x + z * z);
export const easeOut = (t) => 1 - (1 - t) ** 3;
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// Seeded random: r() in [0,1), plus a few helpers hung off it.
export function rng(seed) {
  let s = seed >>> 0;
  const r = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (a, b) => a + (b - a) * r();
  r.int = (a, b) => Math.floor(a + (b - a + 1) * r());
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.sign = () => (r() < 0.5 ? -1 : 1);
  r.shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  r.weighted = (pairs) => {
    let t = 0;
    for (const p of pairs) t += p[1];
    let x = r() * t;
    for (const p of pairs) if ((x -= p[1]) <= 0) return p[0];
    return pairs[pairs.length - 1][0];
  };
  return r;
}

// Gradient noise in 2D. Pass a period to make it tile.
export class Noise {
  constructor(seed) {
    const r = rng(seed);
    this.p = new Uint8Array(512);
    const a = [...Array(256).keys()];
    r.shuffle(a);
    for (let i = 0; i < 512; i++) this.p[i] = a[i & 255];
    this.gx = new Float32Array(256);
    this.gy = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const t = (i / 256) * TAU;
      this.gx[i] = Math.cos(t);
      this.gy[i] = Math.sin(t);
    }
  }
  n2(x, y, per = 0) {
    let xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    let x1 = xi + 1, y1 = yi + 1;
    if (per) {
      xi = ((xi % per) + per) % per; yi = ((yi % per) + per) % per;
      x1 = ((x1 % per) + per) % per; y1 = ((y1 % per) + per) % per;
    }
    const p = this.p, gx = this.gx, gy = this.gy;
    xi &= 255; yi &= 255; x1 &= 255; y1 &= 255;
    const a = p[p[xi] + yi], b = p[p[x1] + yi], c = p[p[xi] + y1], d = p[p[x1] + y1];
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
    const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const A = gx[a] * fx + gy[a] * fy;
    const B = gx[b] * (fx - 1) + gy[b] * fy;
    const C = gx[c] * fx + gy[c] * (fy - 1);
    const D = gx[d] * (fx - 1) + gy[d] * (fy - 1);
    return (A + (B - A) * u + (C + (D - C) * u - (A + (B - A) * u)) * v) * 1.5;
  }
  fbm(x, y, oct = 4, per = 0) {
    let s = 0, a = 0.5, f = 1;
    for (let i = 0; i < oct; i++) {
      s += a * this.n2(x * f, y * f, per ? per * f : 0);
      a *= 0.5; f *= 2;
    }
    return s;
  }
}

// Distance from a point to a polyline [[x,z],...] in the ground plane.
export function distToLine(x, z, pts) {
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const dx = bx - ax, dz = bz - az;
    const t = sat(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    const d = hyp(x - ax - dx * t, z - az - dz * t);
    if (d < best) best = d;
  }
  return best;
}
