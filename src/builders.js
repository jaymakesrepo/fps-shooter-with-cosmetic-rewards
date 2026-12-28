// Reusable pieces the landmarks are made from: walls, houses, containers, corals, ropes.
import * as THREE from 'three';
import { ball, box, boulder, cyl, dome, lathe, LOOK, pill, rbox, ring, soften, SURF, tube, xf } from './kit.js';
import { TAU, lerp } from './util.js';

export const C = {
  oxide: 0x9c3d2a, hull: 0x1f4a57, cream: 0xece2cb, red: 0xd23a2c, blue: 0x2360a8, yellow: 0xf2b51f, white: 0xe6e2d6, teal: 0x2b8c80, orange: 0xdd7030,
  bone: 0xe8dcc2, rock: 0x7b7476, stone: 0xcfc4ac, wood: 0x8d6d4e, dark: 0x4c3a2c, brass: 0xd9a548, steel: 0x7f8a8c, iron: 0x3b3d40, rope: 0xc8b48c,
  pink: 0xf0487a, coralO: 0xff7a3c, violet: 0x8b55d4, sun: 0xffcf4a, blush: 0xf7a9b6, sea: 0x39b8a8,
};
const V3 = THREE.Vector3, UP = new V3(0, 1, 0);
export const brass = { color: C.brass, metal: 0.95, rough: 0.34, look: LOOK.plain };
export const iron = { color: C.iron, metal: 0.4, rough: 0.7, look: LOOK.paint };
export const timber = { color: C.wood, look: LOOK.wood, surf: SURF.wood };

export function between(a, b, r = 1) {
  const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A), L = d.length();
  return new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new V3(r, L, r));
}
// Round bar from a to b.
export const beam = (K, a, b, r, o, r2 = r, seg = 8) => K.add(cyl(1, r2 / r, 1, seg), between(a, b, r), o);
// Square plank from a to b with a given width and thickness, lying as flat as it can.
export function plank(K, a, b, w, t, o) {
  const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A), L = d.length();
  const m = new THREE.Matrix4().lookAt(new V3(), d.clone().negate(), UP);
  m.setPosition(A.add(B).multiplyScalar(0.5));
  K.add(box(w, t, L), m, { ...timber, uv: [0.5, L * 0.5], ...o });
}
export function rope(K, a, b, sag, r = 0.035, o = {}) {
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    pts.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]);
  }
  K.add(tube(pts, r, 14, 5), null, { color: C.rope, rough: 0.95, ...o });
  return pts;
}
export function railing(K, pts, h = 1, o = { color: C.white, metal: 0.2, look: LOOK.paint }) {
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    beam(K, p, [p[0], p[1] + h, p[2]], 0.035, o, 0.035, 6);
    if (i) for (const y of [h, h * 0.5]) beam(K, [pts[i - 1][0], pts[i - 1][1] + y, pts[i - 1][2]], [p[0], p[1] + y, p[2]], 0.026, o, 0.026, 6);
  }
}

// Wall along local +X with rectangular openings [x0,x1,y0,y1].
export function wall(K, len, h, t, holes, o) {
  const put = (x0, x1, y0, y1) => {
    if (x1 - x0 < 0.02 || y1 - y0 < 0.02) return;
    K.add(box(x1 - x0, y1 - y0, t), xf((x0 + x1) / 2, (y0 + y1) / 2, 0), { solid: true, uv: [x1 - x0, y1 - y0], ...o });
  };
  let x = 0;
  for (const [a, b, c, d] of [...holes].sort((p, q) => p[0] - q[0])) {
    put(x, a, 0, h); put(a, b, 0, c); put(a, b, d, h); x = b;
  }
  put(x, len, 0, h);
}
export function frame(K, x0, x1, y0, y1, t, o = { color: C.dark, look: LOOK.wood }) {
  const w = 0.12, d = t + 0.1;
  K.add(box(w, y1 - y0 + w, d), xf(x0, (y0 + y1) / 2, 0), o); K.add(box(w, y1 - y0 + w, d), xf(x1, (y0 + y1) / 2, 0), o);
  K.add(box(x1 - x0 + w * 2, w, d), xf((x0 + x1) / 2, y1, 0), o);
  if (y0 > 0.2) K.add(box(x1 - x0 + 0.34, w, d + 0.16), xf((x0 + x1) / 2, y0, 0), o);
}

// Gabled house, door in the +Z wall. opts: w,d,h,color,roof,open (no roof),floors
export function house(W, x, z, yaw, o) {
  const { K, T, r } = W, { w = 7, d = 6, h = 3, color = C.cream, roof = 0x9a4a36, open = false, floors = 1 } = o, t = 0.3, y = T.height(x, z) - 0.05, H = h * floors;
  const wo = { color, look: LOOK.plaster, rough: 0.92, surf: SURF.rock };
  K.push(xf(x, y - 0.3, z, 0, yaw));
  const lift = 0.3, dx = w * 0.5 + r.range(-0.9, 0.9);
  const doorW = 1.35, holesF = [[dx - doorW / 2, dx + doorW / 2, 0, 2.35 + lift]];
  for (const cx of [w * 0.17, w * 0.83]) holesF.push([cx - 0.55, cx + 0.55, 1.15 + lift, 2.25 + lift]);
  const side = [[d / 2 - 0.6, d / 2 + 0.6, 1.1 + lift, 2.2 + lift]];
  const back = [[w * 0.3 - 0.55, w * 0.3 + 0.55, 1.15 + lift, 2.25 + lift], [w * 0.68 - doorW / 2, w * 0.68 + doorW / 2, 0, 2.3 + lift]];
  const upper = (holes) => (floors > 1 ? holes.concat() : holes);
  const sides = [
    [xf(-w / 2, 0, d / 2), w, upper(holesF)], [xf(w / 2, 0, -d / 2, 0, Math.PI), w, upper(back)],
    [xf(w / 2 - t / 2, 0, d / 2 - t / 2, 0, Math.PI / 2), d - t, side], [xf(-w / 2 + t / 2, 0, -d / 2 + t / 2, 0, -Math.PI / 2), d - t, side],
  ];
  for (const [m, len, holes] of sides) {
    K.push(m);
    const top = open ? H * r.range(0.45, 0.8) : h + lift;
    wall(K, len, Math.max(top, 2.7), t, holes, wo);
    for (const q of holes) frame(K, q[0], q[1], q[2], q[3], t);
    if (floors > 1) {
      K.push(xf(0, h + lift, 0));
      const up = [[len * 0.28 - 0.5, len * 0.28 + 0.5, 0.95, 2.05], [len * 0.72 - 0.5, len * 0.72 + 0.5, 0.95, 2.05]];
      wall(K, len, h - 0.2, t, up, wo);
      for (const q of up) frame(K, q[0], q[1], q[2], q[3], t);
      K.pop();
    }
    K.pop();
  }
  const top = lift + (floors > 1 ? h * 2 - 0.2 : h);
  if (!open) {
    const rise = d * 0.36, a = Math.atan2(rise, d / 2), L = Math.hypot(rise, d / 2) + 0.55;
    for (const s of [1, -1]) {
      K.add(box(w + 0.7, 0.16, L), xf(0, top + rise / 2 - 0.1, (s * d) / 4 + s * 0.14, s * a), { color: roof, look: LOOK.tiles, rough: 0.8, uv: [(w + 0.7) / 0.42, L / 0.38], solid: true, surf: SURF.rock });
      const g = new THREE.BufferGeometry();
      const hw = (s * w) / 2 - s * 0.05;
      g.setAttribute('position', new THREE.Float32BufferAttribute(s > 0 ? [hw, top, d / 2, hw, top, -d / 2, hw, top + rise, 0] : [hw, top, -d / 2, hw, top, d / 2, hw, top + rise, 0], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, d, 0, d / 2, rise], 2));
      g.computeVertexNormals();
      K.add(g, null, { ...wo, solid: true });
    }
    K.add(cyl(0.12, 0.12, w + 0.75, 6), xf(0, top + rise - 0.02, 0, 0, 0, Math.PI / 2), { color: roof, look: LOOK.rock });
    K.add(box(0.75, 1.7, 0.75), xf(w * 0.28, top + rise * 0.75, -d * 0.18), { ...wo, solid: true });
    K.add(box(0.95, 0.18, 0.95), xf(w * 0.28, top + rise * 0.75 + 0.86, -d * 0.18), { color: C.stone, look: LOOK.plaster });
  }
  if (floors > 1) {
    // Upstairs, with a stair along the back wall.
    const fy = h + lift, fo = { ...timber, solid: true, uv: [w, d] };
    K.add(box(w - t * 2, 0.16, d - t * 2 - 1.5), xf(0, fy, 0.75), fo);
    K.add(box(w - t * 2 - 4.6, 0.16, 1.5), xf(-2.3, fy, -d / 2 + t + 0.75), fo);
    const run = 4.3;
    K.collide(box(Math.hypot(run, fy), 0.12, 1.3), xf(w / 2 - t - 0.3 - run / 2, fy / 2 + 0.03, -d / 2 + t + 0.72, 0, 0, Math.atan2(fy, run)), SURF.wood);
    for (let i = 0; i < 11; i++) K.add(box(0.42, 0.07, 1.25), xf(w / 2 - t - 0.3 - run + (i + 0.5) * (run / 11), (i + 1) * (fy / 11) - 0.02, -d / 2 + t + 0.72), timber);
  } else if (!open) {
    K.add(rbox(1.5, 0.08, 0.85, 0.02), xf(-w * 0.2, lift + 0.78, -d * 0.18), { ...timber, solid: true });
    K.add(box(1.3, 0.72, 0.6), xf(-w * 0.2, lift + 0.36, -d * 0.18), { color: C.dark, look: LOOK.wood, solid: true });
  }
  K.pop();
  T.stampBox(x, z, w / 2 + 0.2, d / 2 + 0.2, yaw, 0.45, 1.1);
  return { x, z, y: y, inside: [x - Math.cos(yaw) * w * 0.27 * -1, z + Math.sin(yaw) * w * 0.27 * -1], up: floors > 1 ? y + h : null };
}

// Freight container, 6.06 x 2.59 x 2.44. open: 1 = one end, 2 = both ends.
export function container(W, x, y, z, yaw, color, { open = 0, pitch = 0, roll = 0, name = null, stamp = true } = {}) {
  const { K } = W, L = 6.06, H = 2.59, D = 2.44;
  const side = { color, look: LOOK.corrugated, rough: 0.52, metal: 0.25, uv: [21, 1], surf: SURF.metal, solid: true }, rail = { color, look: LOOK.paint, rough: 0.55, metal: 0.3 };
  K.push(xf(x, y + H / 2, z, roll, yaw, pitch));
  if (!open) {
    K.add(box(L - 0.1, H - 0.1, D - 0.1), null, side);
  } else {
    for (const s of [1, -1]) K.add(box(L - 0.1, H - 0.1, 0.07), xf(0, 0, s * (D / 2 - 0.07)), side);
    K.add(box(L - 0.1, 0.07, D - 0.1), xf(0, H / 2 - 0.07, 0), side);
    K.add(box(L - 0.1, 0.09, D - 0.14), xf(0, -H / 2 + 0.09, 0), { ...timber, uv: [6, 4], solid: true });
    if (open === 1) K.add(box(0.07, H - 0.1, D - 0.1), xf(-L / 2 + 0.08, 0, 0), side);
    for (const s of open === 1 ? [1] : [1, -1]) for (const q of [1, -1]) {
      const a = q * W.r.range(0.25, 1.1);
      K.push(xf(s * L / 2, 0, q * (D / 2 - 0.03), 0, s > 0 ? -a * 1 : a, 0));
      K.add(box(0.06, H - 0.24, D / 2 - 0.08), xf(0, 0, -q * (D / 4 - 0.04) * -1, 0, 0, 0), { ...side, uv: [5, 1], solid: false });
      K.pop();
    }
  }
  for (const s of [1, -1]) for (const q of [1, -1]) {
    K.add(box(0.16, H, 0.16), xf(s * (L / 2 - 0.08), 0, q * (D / 2 - 0.08)), rail);
    K.add(box(L, 0.13, 0.12), xf(0, s * (H / 2 - 0.065), q * (D / 2 - 0.06)), rail);
    if (!open) K.add(cyl(0.022, 0.022, H - 0.2, 6), xf(L / 2 + 0.015, 0, q * 0.42 + s * 0.22), { color: 0xb8bcb8, metal: 0.7, rough: 0.4 });
  }
  for (const s of [1, -1]) K.add(box(0.12, 0.13, D), xf(s * (L / 2 - 0.06), H / 2 - 0.065, 0), rail);
  if (name) for (const s of [1, -1]) W.label(name, xf(s * 0.3, 0.42, s * (D / 2 + 0.012), 0, s > 0 ? 0 : Math.PI), 3.9, 0.95, 0xf3eee0);
  K.pop();
  if (stamp) W.T.stampBox(x, z, L / 2, D / 2, yaw, 0.62, 1.2);
}

export function barrel(W, x, y, z, color, tip = false, yaw = 0) {
  const g = lathe([[0, 0], [0.27, 0], [0.3, 0.04], [0.29, 0.28], [0.315, 0.3], [0.29, 0.32], [0.29, 0.58], [0.315, 0.6], [0.29, 0.62], [0.3, 0.86], [0.27, 0.9], [0, 0.88]], 14);
  W.K.add(g, tip ? xf(x, y + 0.3, z, Math.PI / 2, yaw) : xf(x, y, z), { color, look: LOOK.paint, rough: 0.55, metal: 0.3, solid: true, surf: SURF.metal });
  W.T.stamp(x, z, 0.35, 0.5);
}
export function crate(W, x, y, z, s = 1, yaw = 0, color = C.wood) {
  const { K } = W, b = 0.09 * s;
  K.push(xf(x, y + s / 2, z, 0, yaw));
  K.add(box(s * 0.94, s * 0.94, s * 0.94), null, { ...timber, color, uv: [1, 2], solid: true });
  for (const p of [1, -1]) for (const q of [1, -1]) {
    K.add(box(b, s, b), xf(p * (s / 2 - b / 2), 0, q * (s / 2 - b / 2)), { color: C.dark, look: LOOK.wood });
    K.add(box(s, b, b), xf(0, p * (s / 2 - b / 2), q * (s / 2 - b / 2)), { color: C.dark, look: LOOK.wood });
    K.add(box(b, b, s), xf(q * (s / 2 - b / 2), p * (s / 2 - b / 2), 0), { color: C.dark, look: LOOK.wood });
  }
  K.pop();
  W.T.stampBox(x, z, s / 2, s / 2, yaw, 0.55, 0.6);
}
export function buoy(W, x, z, color, s = 1) {
  const { K, T, r } = W, y = T.height(x, z);
  K.push(xf(x, y + 0.5 * s, z, r.range(-0.35, 0.35), r() * 6, r.range(-0.35, 0.35), s));
  K.add(ball(1, 18, 12), xf(0, 0.2, 0, 0, 0, 0, 1, 0.78, 1), { color, look: LOOK.paint, rough: 0.45, solid: true, surf: SURF.metal });
  K.add(cyl(1.03, 1.03, 0.16, 18), xf(0, 0.2, 0), { color: C.white, look: LOOK.paint });
  for (let i = 0; i < 4; i++) beam(K, [Math.cos(i * 1.57) * 0.6, 0.75, Math.sin(i * 1.57) * 0.6], [Math.cos(i * 1.57) * 0.14, 2.5, Math.sin(i * 1.57) * 0.14], 0.045, { color, look: LOOK.paint, metal: 0.3 });
  K.add(cyl(0.2, 0.2, 0.34, 10), xf(0, 2.62, 0), { color: 0xffe9a8, glow: 0.55 });
  K.add(cyl(0.3, 0.05, 0.16, 10), xf(0, 2.86, 0), { color, look: LOOK.paint });
  K.pop();
  T.stamp(x, z, s * 0.9, 0.55);
}
export function rowboat(W, x, y, z, yaw, color, roll = 0.2) {
  const { K } = W, nx = 12, ny = 5, pos = [], uv = [], ix = [];
  for (let s = -1; s <= 1; s += 2) for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
    const t = i / nx, v = j / ny, w = Math.sin(Math.PI * Math.pow(t, 0.72)) * 0.86 * (0.25 + 0.75 * Math.pow(v, 0.45)) + (t < 0.02 ? 0.5 * v : 0);
    pos.push((t - 0.45) * 4.4, v * 0.8 + Math.pow(Math.abs(t - 0.4), 2.4) * 1.5, s * w); uv.push(t * 4.4, v * 1.5);
  }
  for (let s = 0; s < 2; s++) for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const a = s * (nx + 1) * (ny + 1) + i * (ny + 1) + j, b = a + ny + 1;
    if (s) ix.push(a, b, a + 1, a + 1, b, b + 1); else ix.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  K.push(xf(x, y, z, roll, yaw, 0.04));
  K.add(g, null, { color, look: LOOK.wood, rough: 0.7, solid: true, surf: SURF.wood });
  for (const q of [-0.7, 0.35, 1.2]) K.add(box(0.26, 0.05, 1.45 - Math.abs(q) * 0.35), xf(q, 0.52, 0), timber);
  K.pop();
}

// ---- things that grow ---------------------------------------------------------
export function tableCoral(W, x, z, h, rad, color, collide = true) {
  const { K, T, r } = W, y = T.height(x, z) - 0.3;
  const stem = lathe([[0.9, 0], [0.5, 0.4], [0.34, h * 0.5], [0.42, h * 0.8], [rad * 0.45, h - 0.02], [0, h]].map(([a, b]) => [a * (0.7 + rad * 0.12), b]), 12);
  const top = lathe([[0, 0], [rad * 0.4, -0.02], [rad * 0.86, 0.12], [rad, 0.26], [rad * 0.98, 0.4], [rad * 0.8, 0.36], [rad * 0.35, 0.28], [0, 0.26]], 26);
  const p = top.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), q = 1 + Math.sin(a * 5 + x) * 0.06 + Math.sin(a * 11 + z) * 0.035; p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); }
  const m = xf(x, y, z, r.range(-0.05, 0.05), r() * 6, r.range(-0.05, 0.05));
  K.add(stem, m, { color, look: LOOK.coral, solid: collide, surf: SURF.coral });
  K.add(soften(top, 0.4), m.clone().multiply(xf(0, h - 0.1, 0)), { color, look: LOOK.coral, solid: collide, surf: SURF.coral });
  T.stamp(x, z, rad * 0.8, 0.42, 1.5); T.stamp(x, z, 0.8, 0.5);
}
export function tubeSponge(W, x, z, s, color) {
  const { K, T, r } = W, n = r.int(4, 8);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = r() * 0.55 * s, h = s * r.range(0.8, 2.1), q = s * r.range(0.16, 0.27), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    K.add(lathe([[q * 0.7, 0], [q * 0.85, h * 0.5], [q * 1.12, h * 0.96], [q * 1.05, h], [q * 0.8, h * 0.98], [q * 0.6, h * 0.7]], 10), xf(px, T.height(px, pz) - 0.12, pz, Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18), { color, look: LOOK.coral, solid: h > 1.2, surf: SURF.coral });
  }
  T.stamp(x, z, s * 0.6, 0.5);
}
export function brainCoral(W, x, z, s, color) {
  const g = boulder(W.T.noise, Math.floor(W.r() * 50), 3, 0.1, 0.78);
  W.K.add(g, xf(x, W.T.height(x, z) + s * 0.18, z, 0, W.r() * 6, 0, s), { color, look: LOOK.coral, solid: true, surf: SURF.coral });
  W.T.stamp(x, z, s, 0.6, 1.35);
}
export function staghorn(W, x, z, s, color, solid = false) {
  const { K, T, r } = W, y = T.height(x, z) - 0.15;
  const grow = (p, dir, len, rad, depth) => {
    const e = [p[0] + dir[0] * len, p[1] + dir[1] * len, p[2] + dir[2] * len], mid = [(p[0] + e[0]) / 2 + r.range(-0.1, 0.1) * len, (p[1] + e[1]) / 2, (p[2] + e[2]) / 2 + r.range(-0.1, 0.1) * len];
    K.add(tube([p, mid, e], (t) => rad * (1 - t * 0.38) * (t > 0.97 && depth === 0 ? 0.5 : 1), 3, 5), null, { color, look: LOOK.coral, solid: solid && depth > 1, surf: SURF.coral });
    if (!depth) return;
    const n = depth > 1 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28 + r() * 2, k = r.range(0.45, 0.8), d = [dir[0] + Math.cos(a) * k, dir[1] * 0.8 + 0.35, dir[2] + Math.sin(a) * k], l = Math.hypot(...d);
      grow(e, d.map((v) => v / l), len * r.range(0.62, 0.82), rad * 0.62, depth - 1);
    }
  };
  const n = 3;
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + r(); grow([x + Math.cos(a) * 0.15 * s, y, z + Math.sin(a) * 0.15 * s], [Math.cos(a) * 0.4, 0.88, Math.sin(a) * 0.4], s * 0.62, s * 0.13, 2); }
  T.stamp(x, z, s * 0.6, 0.5);
}
export function fanCoral(W, x, z, s, color) {
  const { K, T, r } = W, y = T.height(x, z) - 0.1, yaw = r() * 6.28;
  K.push(xf(x, y, z, r.range(-0.15, 0.15), yaw, 0));
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = lerp(-1.05, 1.05, i / (n - 1)), h = s * (1.5 + Math.cos(a) * 0.6 + r() * 0.25);
    K.add(tube([[0, 0, 0], [Math.sin(a) * h * 0.35, h * 0.42, 0.03], [Math.sin(a) * h * 0.72, h * (0.45 + 0.5 * Math.cos(a)), 0]], (t) => s * 0.045 * (1 - t * 0.7) + 0.008, 6, 4), null, { color, look: LOOK.coral });
  }
  for (const q of [0.45, 0.62, 0.8, 0.96]) K.add(tube([-0.95, -0.5, 0, 0.5, 0.95].map((a) => [Math.sin(a) * s * 1.45 * q, s * 1.9 * q * (0.42 + 0.55 * Math.cos(a)), 0]), s * 0.018 + 0.006, 12, 4), null, { color, look: LOOK.coral });
  K.pop();
}
export { ball, box, cyl, dome, pill, ring, TAU };
