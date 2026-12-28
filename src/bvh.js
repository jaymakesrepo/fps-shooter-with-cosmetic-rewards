// Triangle BVH for the fixed world. Serves bullets, line of sight and capsule movement.

const EPS = 1e-9;

export class BVH {
  // tris: 9 floats per triangle. surf: one surface id per triangle.
  constructor(tris, surf) {
    const n = (this.n = tris.length / 9);
    const idx = new Uint32Array(n);
    const cen = new Float32Array(n * 3);
    const bb = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      idx[i] = i;
      const o = i * 9;
      for (let k = 0; k < 3; k++) {
        const a = tris[o + k], b = tris[o + 3 + k], c = tris[o + 6 + k];
        const lo = Math.min(a, b, c), hi = Math.max(a, b, c);
        bb[i * 6 + k] = lo;
        bb[i * 6 + 3 + k] = hi;
        cen[i * 3 + k] = (lo + hi) * 0.5;
      }
    }
    const max = Math.max(1, n * 2);
    this.box = new Float32Array(max * 6);
    this.right = new Int32Array(max);   // right child, or first triangle for a leaf
    this.count = new Int32Array(max);   // triangles in a leaf, 0 for a branch
    let nodes = 0;
    const build = (s, e) => {
      const id = nodes++;
      const B = this.box, o = id * 6;
      let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
      let cx0 = 1e9, cy0 = 1e9, cz0 = 1e9, cx1 = -1e9, cy1 = -1e9, cz1 = -1e9;
      for (let i = s; i < e; i++) {
        const t = idx[i], b = t * 6, c = t * 3;
        if (bb[b] < x0) x0 = bb[b];
        if (bb[b + 1] < y0) y0 = bb[b + 1];
        if (bb[b + 2] < z0) z0 = bb[b + 2];
        if (bb[b + 3] > x1) x1 = bb[b + 3];
        if (bb[b + 4] > y1) y1 = bb[b + 4];
        if (bb[b + 5] > z1) z1 = bb[b + 5];
        if (cen[c] < cx0) cx0 = cen[c]; if (cen[c] > cx1) cx1 = cen[c];
        if (cen[c + 1] < cy0) cy0 = cen[c + 1]; if (cen[c + 1] > cy1) cy1 = cen[c + 1];
        if (cen[c + 2] < cz0) cz0 = cen[c + 2]; if (cen[c + 2] > cz1) cz1 = cen[c + 2];
      }
      B[o] = x0; B[o + 1] = y0; B[o + 2] = z0; B[o + 3] = x1; B[o + 4] = y1; B[o + 5] = z1;
      const len = e - s;
      if (len <= 4) { this.right[id] = s; this.count[id] = len; return id; }
      const ex = cx1 - cx0, ey = cy1 - cy0, ez = cz1 - cz0;
      const ax = ex > ey && ex > ez ? 0 : ey > ez ? 1 : 2;
      const mid0 = ax === 0 ? (cx0 + cx1) / 2 : ax === 1 ? (cy0 + cy1) / 2 : (cz0 + cz1) / 2;
      let i = s, j = e - 1;
      while (i <= j) {
        if (cen[idx[i] * 3 + ax] < mid0) i++;
        else { const t = idx[i]; idx[i] = idx[j]; idx[j] = t; j--; }
      }
      let m = i;
      if (m - s < len * 0.1 || e - m < len * 0.1) {
        const part = Array.from(idx.subarray(s, e)).sort((p, q) => cen[p * 3 + ax] - cen[q * 3 + ax]);
        idx.set(part, s);
        m = s + (len >> 1);
      }
      build(s, m);
      this.right[id] = build(m, e);
      this.count[id] = 0;
      return id;
    };
    if (n) build(0, n);
    // Reorder triangles so leaves are contiguous.
    this.t = new Float32Array(n * 9);
    this.s = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      this.t.set(tris.subarray(idx[i] * 9, idx[i] * 9 + 9), i * 9);
      this.s[i] = surf[idx[i]];
    }
    this.stack = new Int32Array(128);
  }

  // Nearest hit along a ray. Fills out {t,nx,ny,nz,surf} and returns true, or returns false.
  ray(ox, oy, oz, dx, dy, dz, max, out) {
    if (!this.n) return false;
    const ix = 1 / (Math.abs(dx) < EPS ? EPS : dx), iy = 1 / (Math.abs(dy) < EPS ? EPS : dy), iz = 1 / (Math.abs(dz) < EPS ? EPS : dz);
    const B = this.box, T = this.t, st = this.stack;
    let sp = 0, best = max, hit = -1;
    st[sp++] = 0;
    while (sp) {
      const id = st[--sp], o = id * 6;
      let t1 = (B[o] - ox) * ix, t2 = (B[o + 3] - ox) * ix;
      let lo = t1 < t2 ? t1 : t2, hi = t1 < t2 ? t2 : t1;
      t1 = (B[o + 1] - oy) * iy; t2 = (B[o + 4] - oy) * iy;
      if (t1 > t2) { const q = t1; t1 = t2; t2 = q; }
      if (t1 > lo) lo = t1; if (t2 < hi) hi = t2;
      t1 = (B[o + 2] - oz) * iz; t2 = (B[o + 5] - oz) * iz;
      if (t1 > t2) { const q = t1; t1 = t2; t2 = q; }
      if (t1 > lo) lo = t1; if (t2 < hi) hi = t2;
      if (hi < 0 || lo > hi || lo > best) continue;
      const c = this.count[id];
      if (!c) { st[sp++] = this.right[id]; st[sp++] = id + 1; continue; }
      const s = this.right[id];
      for (let i = s; i < s + c; i++) {
        const k = i * 9;
        const ax = T[k], ay = T[k + 1], az = T[k + 2];
        const e1x = T[k + 3] - ax, e1y = T[k + 4] - ay, e1z = T[k + 5] - az;
        const e2x = T[k + 6] - ax, e2y = T[k + 7] - ay, e2z = T[k + 8] - az;
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
        const det = e1x * px + e1y * py + e1z * pz;
        if (det > -1e-10 && det < 1e-10) continue;
        const inv = 1 / det;
        const tx = ox - ax, ty = oy - ay, tz = oz - az;
        const u = (tx * px + ty * py + tz * pz) * inv;
        if (u < -1e-5 || u > 1.00001) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
        const v = (dx * qx + dy * qy + dz * qz) * inv;
        if (v < -1e-5 || u + v > 1.00001) continue;
        const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
        if (t > 1e-4 && t < best) { best = t; hit = i; }
      }
    }
    if (hit < 0) return false;
    if (out) {
      const k = hit * 9;
      const e1x = T[k + 3] - T[k], e1y = T[k + 4] - T[k + 1], e1z = T[k + 5] - T[k + 2];
      const e2x = T[k + 6] - T[k], e2y = T[k + 7] - T[k + 1], e2z = T[k + 8] - T[k + 2];
      let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
      let l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      if (nx * dx + ny * dy + nz * dz > 0) l = -l;
      out.t = best; out.nx = nx / l; out.ny = ny / l; out.nz = nz / l; out.surf = this.s[hit];
    }
    return true;
  }

  // Calls cb(triangleIndex) for each triangle whose box overlaps the given box. Return true from cb to stop.
  query(x0, y0, z0, x1, y1, z1, cb) {
    if (!this.n) return false;
    const B = this.box, T = this.t, st = this.stack;
    let sp = 0;
    st[sp++] = 0;
    while (sp) {
      const id = st[--sp], o = id * 6;
      if (B[o] > x1 || B[o + 3] < x0 || B[o + 1] > y1 || B[o + 4] < y0 || B[o + 2] > z1 || B[o + 5] < z0) continue;
      const c = this.count[id];
      if (!c) { st[sp++] = this.right[id]; st[sp++] = id + 1; continue; }
      const s = this.right[id];
      for (let i = s; i < s + c; i++) {
        const k = i * 9;
        const ax = T[k], bx = T[k + 3], cx = T[k + 6];
        if ((ax < x0 && bx < x0 && cx < x0) || (ax > x1 && bx > x1 && cx > x1)) continue;
        const ay = T[k + 1], by = T[k + 4], cy = T[k + 7];
        if ((ay < y0 && by < y0 && cy < y0) || (ay > y1 && by > y1 && cy > y1)) continue;
        const az = T[k + 2], bz = T[k + 5], cz = T[k + 8];
        if ((az < z0 && bz < z0 && cz < z0) || (az > z1 && bz > z1 && cz > z1)) continue;
        if (cb(i)) return true;
      }
    }
    return false;
  }

  any(x0, y0, z0, x1, y1, z1) {
    return this.query(x0, y0, z0, x1, y1, z1, yes);
  }
}
const yes = () => true;

// Closest points between an upright segment (x, y0..y1, z) and a triangle.
// Writes [segY, qx, qy, qz, distSq] into R.
export const R = new Float64Array(5);
export function segTri(x, y0, y1, z, T, k) {
  const ax = T[k], ay = T[k + 1], az = T[k + 2];
  const bx = T[k + 3], by = T[k + 4], bz = T[k + 5];
  const cx = T[k + 6], cy = T[k + 7], cz = T[k + 8];
  R[4] = 1e18;
  // Does the segment pass straight through the face?
  const e1x = bx - ax, e1z = bz - az, e2x = cx - ax, e2z = cz - az;
  const den = e1x * e2z - e1z * e2x;
  if (den > 1e-9 || den < -1e-9) {
    const px = x - ax, pz = z - az;
    const u = (px * e2z - pz * e2x) / den, v = (e1x * pz - e1z * px) / den;
    if (u >= 0 && v >= 0 && u + v <= 1) {
      const y = ay + (by - ay) * u + (cy - ay) * v;
      if (y >= y0 && y <= y1) { R[0] = y; R[1] = x; R[2] = y; R[3] = z; R[4] = 0; return; }
    }
  }
  ptTri(x, y0, z, ax, ay, az, bx, by, bz, cx, cy, cz);
  ptTri(x, y1, z, ax, ay, az, bx, by, bz, cx, cy, cz);
  segEdge(x, y0, y1, z, ax, ay, az, bx, by, bz);
  segEdge(x, y0, y1, z, bx, by, bz, cx, cy, cz);
  segEdge(x, y0, y1, z, cx, cy, cz, ax, ay, az);
}

function keep(sy, x, z, qx, qy, qz) {
  const dx = x - qx, dy = sy - qy, dz = z - qz, d = dx * dx + dy * dy + dz * dz;
  if (d < R[4]) { R[0] = sy; R[1] = qx; R[2] = qy; R[3] = qz; R[4] = d; }
}

function segEdge(x, y0, y1, z, ax, ay, az, bx, by, bz) {
  // Upright segment P(s) = (x, y0 + s*h, z), edge Q(t) = a + t*d.
  const h = y1 - y0, dx = bx - ax, dy = by - ay, dz = bz - az;
  const rx = x - ax, ry = y0 - ay, rz = z - az;
  const a = h * h, e = dx * dx + dy * dy + dz * dz, f = dx * rx + dy * ry + dz * rz;
  let s = 0, t = 0;
  if (e < 1e-12) { s = a > 0 ? cl(-(h * ry) / a) : 0; } else {
    const c = h * ry;
    if (a < 1e-12) t = cl(f / e);
    else {
      const b = h * dy, den = a * e - b * b;
      s = den > 1e-12 ? cl((b * f - c * e) / den) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = cl(-c / a); } else if (t > 1) { t = 1; s = cl((b - c) / a); }
    }
  }
  keep(y0 + s * h, x, z, ax + dx * t, ay + dy * t, az + dz * t);
}
const cl = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

function ptTri(px, py, pz, ax, ay, az, bx, by, bz, cx, cy, cz) {
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  if (d1 <= 0 && d2 <= 0) return keep(py, px, pz, ax, ay, az);
  const bpx = px - bx, bpy = py - by, bpz = pz - bz;
  const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) return keep(py, px, pz, bx, by, bz);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return keep(py, px, pz, ax + abx * v, ay + aby * v, az + abz * v); }
  const cpx = px - cx, cpy = py - cy, cpz = pz - cz;
  const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) return keep(py, px, pz, cx, cy, cz);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return keep(py, px, pz, ax + acx * w, ay + acy * w, az + acz * w); }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const w = (d4 - d3) / (d4 - d3 + (d5 - d6));
    return keep(py, px, pz, bx + (cx - bx) * w, by + (cy - by) * w, bz + (cz - bz) * w);
  }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den;
  keep(py, px, pz, ax + abx * v + acx * w, ay + aby * v + acy * w, az + abz * v + acz * w);
}
