// Geometry kit: every solid thing in the game is assembled from these shapes and
// merged into a few big meshes that share one material.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';

// Surface looks understood by the shared material (see materials.js).
export const LOOK = {
  plain: 0, rock: 1, paint: 2, wood: 3, bone: 4, plaster: 5, coral: 6, corrugated: 7,
  tiles: 8, gold: 9, rainbow: 10, glass: 11, rubber: 12, pearl: 13, octopus: 14, lit: 15,
  skin: 20, cloth: 21, knit: 22, hair: 23, check: 24, jelly: 25,   // people, and what they wear
  frost: 16, bloom: 17, lagoon: 18, lantern: 19, taffy: 26, thunder: 27, starfall: 28, ember: 29,   // one for each season. 31 is the highest there can be
};
// Surface ids used for footsteps and bullet impacts.
export const SURF = { sand: 0, rock: 1, metal: 2, wood: 3, bone: 4, coral: 5, water: 6, wall: 7 };

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
const v = new THREE.Vector3(), n3 = new THREE.Matrix3(), C1 = new THREE.Color(), C2 = new THREE.Color();

export const xf = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz));

export class Kit {
  constructor() {
    this.parts = new Map();
    this.tri = [];
    this.tsurf = [];
    this.stack = [new THREE.Matrix4()];
    this.into('main');
  }
  into(name) {
    if (!this.parts.has(name)) this.parts.set(name, { p: [], n: [], c: [], m: [], u: [], i: [] });
    this.cur = this.parts.get(name);
    return this;
  }
  push(m) { this.stack.push(this.top.clone().multiply(m)); return this; }
  pop() { this.stack.pop(); return this; }
  get top() { return this.stack[this.stack.length - 1]; }

  // o: color, color2 (gradient up local y), rough, metal, look, tint (0|1|2), glow, uv:[su,sv], solid, surf, hide
  add(geo, m, o = {}) {
    M.copy(this.top);
    if (m) M.multiply(m);
    n3.getNormalMatrix(M);
    const flip = M.determinant() < 0;
    const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv;
    const d = this.cur, base = d.p.length / 3, cnt = pos.count;
    const r = Math.round((o.rough ?? 0.7) * 255), mt = Math.round((o.metal ?? 0) * 255);
    const lk = (o.look ?? 0) * 8, tn = Math.round(((o.tint ?? 0) / 2) * 255), gl = Math.round((o.glow ?? 0) * 255);
    C1.set(o.color ?? 0xffffff).convertLinearToSRGB();
    let y0 = 0, y1 = 1;
    if (o.color2 !== undefined) {
      C2.set(o.color2).convertLinearToSRGB();
      geo.computeBoundingBox(); y0 = geo.boundingBox.min.y; y1 = geo.boundingBox.max.y;
    }
    const [su, sv] = o.uv ?? [1, 1];
    if (!o.hide) {
      for (let i = 0; i < cnt; i++) {
        v.fromBufferAttribute(pos, i);
        const ly = v.y;
        v.applyMatrix4(M);
        d.p.push(v.x, v.y, v.z);
        v.fromBufferAttribute(nor, i).applyMatrix3(n3).normalize();
        d.n.push(v.x, v.y, v.z);
        let cr = C1.r, cg = C1.g, cb = C1.b;
        if (o.color2 !== undefined) {
          const t = (ly - y0) / (y1 - y0 || 1);
          cr += (C2.r - cr) * t; cg += (C2.g - cg) * t; cb += (C2.b - cb) * t;
        }
        d.c.push(Math.round(cr * 255), Math.round(cg * 255), Math.round(cb * 255), gl);
        d.m.push(r, mt, lk, tn);
        d.u.push(uv ? uv.getX(i) * su : 0, uv ? uv.getY(i) * sv : 0);
      }
      const ix = geo.index;
      const tc = ix ? ix.count : cnt;
      for (let i = 0; i < tc; i += 3) {
        const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2;
        if (flip) d.i.push(base + a, base + c, base + b);
        else d.i.push(base + a, base + b, base + c);
      }
    }
    if (o.solid) this.collide(geo, m, o.surf ?? SURF.rock);
    return this;
  }

  // Collision only: the triangles go into the BVH but are never drawn.
  collide(geo, m, surf) {
    M.copy(this.top);
    if (m) M.multiply(m);
    const pos = geo.attributes.position, ix = geo.index, tc = ix ? ix.count : pos.count;
    for (let i = 0; i < tc; i++) {
      v.fromBufferAttribute(pos, ix ? ix.getX(i) : i).applyMatrix4(M);
      this.tri.push(v.x, v.y, v.z);
      if (i % 3 === 2) this.tsurf.push(surf);
    }
    return this;
  }

  // Several parts made into one.
  static join(L) { const o = { p: [], n: [], c: [], m: [], u: [], i: [] }; for (const d of L) { const k = o.p.length / 3; for (const q of ['p', 'n', 'c', 'm', 'u']) for (const x of d[q]) o[q].push(x); for (const x of d.i) o.i.push(x + k); } return o; }
  static toGeometry(d) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(d.n, 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(d.c), 4, true));
    g.setAttribute('aMat', new THREE.BufferAttribute(new Uint8Array(d.m), 4, true));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(d.u, 2));
    g.setIndex(d.p.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(d.i), 1) : new THREE.BufferAttribute(new Uint16Array(d.i), 1));
    g.computeBoundingSphere();
    return g;
  }
  geometry(name = 'main') { return Kit.toGeometry(this.parts.get(name)); }
}

// ---- cached primitive shapes -------------------------------------------------
const cache = new Map();
const memo = (k, f) => { let g = cache.get(k); if (!g) cache.set(k, (g = f())); return g; };

export const box = (w, h, d) => memo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
export const rbox = (w, h, d, r = 0.02, s = 1) =>
  memo(`r${w},${h},${d},${r},${s}`, () => weld(new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01))));
export const cyl = (r0, r1, h, seg = 12, open = false) => memo(`c${r0},${r1},${h},${seg},${open}`, () => new THREE.CylinderGeometry(r1, r0, h, seg, 1, open));
export const ball = (r, w = 14, h = 10) => memo(`s${r},${w},${h}`, () => new THREE.SphereGeometry(r, w, h));
export const dome = (r, w = 16, h = 8, a = Math.PI / 2) => memo(`d${r},${w},${h},${a}`, () => new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, a));
export const pill = (r, l, seg = 10) => memo(`p${r},${l},${seg}`, () => new THREE.CapsuleGeometry(r, l, 4, seg));
export const ring = (r, t, seg = 24, ts = 8, arc = Math.PI * 2) => memo(`t${r},${t},${seg},${ts},${arc}`, () => new THREE.TorusGeometry(r, t, ts, seg, arc));
export const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

export function tube(pts, r, seg = 24, rs = 7, closed = false) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed);
  const g = new THREE.TubeGeometry(c, seg, 1, rs, closed);
  // Taper: r may be a number or a function of t in 0..1.
  const pos = g.attributes.position, nor = g.attributes.normal;
  for (let i = 0; i <= seg; i++) {
    const rad = typeof r === 'function' ? r(i / seg) : r;
    for (let j = 0; j <= rs; j++) {
      const k = i * (rs + 1) + j;
      pos.setXYZ(k, pos.getX(k) + nor.getX(k) * (rad - 1), pos.getY(k) + nor.getY(k) * (rad - 1), pos.getZ(k) + nor.getZ(k) * (rad - 1));
    }
  }
  return g;
}

// Side profile [[forward, up], ...] pushed out sideways with a bevel. Forward becomes -Z.
export function profile(pts, width, bevel = 0.006, holes = []) {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) sh.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const b = Math.min(bevel, width / 2.2);
  const g = new THREE.ExtrudeGeometry(sh, { depth: width - b * 2, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 6, steps: 1 });
  g.translate(0, 0, -(width - b * 2) / 2);
  g.rotateY(Math.PI / 2);
  return soften(g, 0.62);
}

// Recompute normals, smoothing only across edges flatter than the given cosine.
export function soften(g, cos = 0.7) {
  const s = g.index ? g.toNonIndexed() : g;
  s.computeVertexNormals();
  const p = s.attributes.position, n = s.attributes.normal, map = new Map();
  const key = (i) => `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i); if (!map.has(k)) map.set(k, []); map.get(k).push(i); }
  const src = n.array.slice();
  for (const l of map.values()) for (const i of l) {
    let x = 0, y = 0, z = 0;
    const ax = src[i * 3], ay = src[i * 3 + 1], az = src[i * 3 + 2];
    for (const j of l) {
      const bx = src[j * 3], by = src[j * 3 + 1], bz = src[j * 3 + 2];
      if (ax * bx + ay * by + az * bz > cos) { x += bx; y += by; z += bz; }
    }
    const q = Math.hypot(x, y, z) || 1;
    n.setXYZ(i, x / q, y / q, z / q);
  }
  return weld(s);
}

// Share identical corners so the shape costs less to draw.
function weld(g) {
  const names = Object.keys(g.attributes), map = new Map(), out = names.map(() => []), ix = [];
  const cnt = g.attributes.position.count;
  for (let i = 0; i < cnt; i++) {
    let k = '';
    for (const nm of names) { const a = g.attributes[nm]; for (let c = 0; c < a.itemSize; c++) k += Math.round(a.array[i * a.itemSize + c] * 1e3) + ','; }
    let id = map.get(k);
    if (id === undefined) {
      id = map.size; map.set(k, id);
      names.forEach((nm, q) => { const a = g.attributes[nm]; for (let c = 0; c < a.itemSize; c++) out[q].push(a.array[i * a.itemSize + c]); });
    }
    ix.push(id);
  }
  const r = new THREE.BufferGeometry();
  names.forEach((nm, q) => r.setAttribute(nm, new THREE.Float32BufferAttribute(out[q], g.attributes[nm].itemSize)));
  r.setIndex(ix);
  return r;
}

// Lumpy stone made from an icosphere pushed around by noise.
export function boulder(noise, seed, detail = 2, rough = 0.35, squash = 0.7) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('uv');
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = noise.fbm(v.x * 1.3 + seed * 7.1, v.y * 1.3 + v.z * 1.1 - seed * 3.3, 3);
    const b = noise.n2(v.z * 1.7 - seed * 5.7, v.x * 1.1 + v.y * 1.9 + seed);
    const k = 1 + rough * (a * 1.6 + b * 0.5);
    v.multiplyScalar(k);
    // Planed-off faces make it read as rock and not as a blob.
    const f = noise.p[(seed * 13) & 255] / 255;
    if (v.y > 0.55 + f * 0.25) v.y = 0.55 + f * 0.25 + (v.y - 0.55 - f * 0.25) * 0.25;
    if (v.x > 0.72) v.x = 0.72 + (v.x - 0.72) * 0.3;
    if (v.z < -0.7) v.z = -0.7 + (v.z + 0.7) * 0.3;
    p.setXYZ(i, v.x, v.y * squash, v.z);
  }
  return soften(g, 0.82);
}
