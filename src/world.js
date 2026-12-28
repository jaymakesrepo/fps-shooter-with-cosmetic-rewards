// The map: ten landmarks and everything scattered between them.
import * as THREE from 'three';
import { BVH } from './bvh.js';
import { ball, barrel, beam, box, brainCoral, brass, buoy, C, container, crate, cyl, dome, fanCoral, frame, house, iron, plank, railing, ring, rope, rowboat, staghorn, tableCoral, timber, tubeSponge, wall } from './builders.js';
import { boulder, Kit, lathe, LOOK, profile, rbox, SURF, tube, xf } from './kit.js';
import { MEG, placeById as P, PLACES, VENTS } from './terrain.js';
import { distToLine, hyp, lerp, rng, smooth, TAU } from './util.js';

export class World {
  constructor(T) {
    this.T = T; this.K = new Kit(); this.r = rng(2024);
    this.chests = [];   // possible chest positions {x,y,z,yaw}
    this.spots = [];    // possible floor loot positions
    this.vents = [];    // blowholes {x,y,z,power}
    this.flags = [];    // cloth signal flags
    this.kelp = [];     // kelp stalks
    this.tufts = [];    // low weed
    this.labels = [];   // painted lettering
    this.lamp = null;
    const steps = [this.lantern, this.meg, this.ribs, this.coral, this.kelpwood, this.street, this.boxes, this.sub, this.pier, this.steps, this.between, this.scatter];
    for (const s of steps) s.call(this);
    this.bvh = new BVH(new Float32Array(this.K.tri), new Uint8Array(this.K.tsurf));
  }

  chest(x, z, yaw = 0, y = this.T.height(x, z)) { this.chests.push({ x, y, z, yaw }); }
  spot(x, z, y = this.T.height(x, z)) { this.spots.push({ x, y, z }); }
  label(text, m, w, h, color) { this.labels.push({ text, m: this.K.top.clone().multiply(m), w, h, color }); }
  bunting(a, b, sag, n) {
    const pts = rope(this.K, a, b, sag, 0.022);
    const yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.6) / n * 8, k = Math.min(7, t | 0), f = t - k;
      this.flags.push({ x: lerp(pts[k][0], pts[k + 1][0], f), y: lerp(pts[k][1], pts[k + 1][1], f), z: lerp(pts[k][2], pts[k + 1][2], f), yaw, s: 0.62, id: this.r.int(0, 25) });
    }
  }

  // A lighthouse built to stand clear of the highest tide.
  lantern() {
    const { K, T, r } = this, L = P.lantern, y = T.height(L.x, L.z) - 0.1;
    K.into('lantern').push(xf(L.x, y, L.z));
    const R = (h) => 3.7 - h * 0.062, H = 23, bands = 6;
    for (let i = 0; i < bands; i++) {
      const a = (i * H) / bands, b = ((i + 1) * H) / bands;
      K.add(lathe([[R(a), a], [R(b), b]], 28), null, { color: i % 2 ? C.red : C.white, look: LOOK.plaster, rough: 0.7, solid: true, surf: SURF.rock });
    }
    K.add(cyl(4.6, 4.3, 0.9, 28), xf(0, 0.35, 0), { color: C.stone, look: LOOK.rock, solid: true });
    // Gallery half way up: reached by riding the blowhole.
    const G = 13.4;
    K.add(cyl(6.1, 6.1, 0.3, 32), xf(0, G - 0.15, 0), { color: C.stone, look: LOOK.plaster, solid: true });
    K.add(cyl(3.2, 5.9, 1.7, 28, true), xf(0, G - 1.15, 0), { color: C.white, look: LOOK.plaster });
    const rail = [];
    for (let i = 0; i <= 20; i++) { const a = (i / 20) * TAU; rail.push([Math.cos(a) * 5.9, G, Math.sin(a) * 5.9]); }
    railing(K, rail, 1.05, brass);
    // Lamp room.
    K.add(cyl(3.5, 3.5, 0.3, 28), xf(0, H, 0), { color: C.stone, look: LOOK.plaster, solid: true });
    K.add(cyl(1.75, 1.75, 2.6, 20, true), xf(0, H + 1.4, 0), { color: 0xfff0c0, glow: 0.62 });
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; beam(K, [Math.cos(a) * 2, H, Math.sin(a) * 2], [Math.cos(a) * 2, H + 2.8, Math.sin(a) * 2], 0.06, brass); }
    K.add(lathe([[2.7, 0], [2.6, 0.2], [1.9, 1.1], [0.7, 1.7], [0.3, 1.9], [0.34, 2.3], [0, 2.5]], 24), xf(0, H + 2.7, 0), { color: C.red, look: LOOK.paint, rough: 0.45, metal: 0.2 });
    beam(K, [0, H + 5, 0], [0, H + 7, 0], 0.05, brass);
    const lamp = []; for (let i = 0; i <= 16; i++) { const a = (i / 16) * TAU; lamp.push([Math.cos(a) * 3.35, H + 0.15, Math.sin(a) * 3.35]); }
    railing(K, lamp, 0.9);
    this.lamp = { x: L.x, y: y + H + 1.4, z: L.z };
    // Door, steps and slit windows.
    for (const a of [0.4, 2.5, 4.6]) for (const h of [5, 9.4, 17]) K.add(rbox(0.7, 1.3, 0.35, 0.05), xf(Math.sin(a) * R(h), h, Math.cos(a) * R(h), 0, a), { color: 0x1a2c30, look: LOOK.glass });
    K.push(xf(Math.sin(2.2) * 3.62, 0.8, Math.cos(2.2) * 3.62, 0, 2.2));
    K.add(rbox(1.5, 2.4, 0.35, 0.05), xf(0, 1.2, 0.02), { color: C.teal, look: LOOK.wood, uv: [0.5, 3] });
    K.add(rbox(1.9, 0.25, 0.8, 0.04), xf(0, 2.55, 0.2), brass);
    K.pop();
    K.pop();
    T.stamp(L.x, L.z, 4.4, 0.6, 1.4);
    this.chest(L.x + 4.9, L.z + 1, -1.2, y + G);
    this.spot(L.x - 4.6, L.z - 2, y + G); this.spot(L.x - 3, L.z + 4, y + G);
    this.chest(L.x - 6.2, L.z + 4.2, 2.2);
    this.spot(L.x + 7.4, L.z - 2); this.spot(L.x - 2, L.z - 7.2); this.spot(L.x + 2, L.z + 8);
    // Boulders shoulder their way out of the mound.
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + r() * 0.2, d = r.range(11, 25);
      if (Math.abs(Math.sin(a * 2 + 0.6)) < 0.33) continue;   // leave four ways up
      this.rock(L.x + Math.cos(a) * d, L.z + Math.sin(a) * d, r.range(1, 2.7));
    }
    crate(this, L.x - 7.4, T.height(L.x - 7.4, L.z - 0.5), L.z - 0.5, 1.1, 0.4); crate(this, L.x + 0.5, T.height(L.x + 0.5, L.z - 7.6), L.z - 7.6, 0.9, 1);
  }

  // Freighter broken across the middle. You can walk into both holds.
  meg() {
    const { K, T, r } = this, g = T.height(MEG.x, MEG.z);
    K.into('meg').push(xf(MEG.x, g, MEG.z, 0, MEG.yaw));
    const beamAt = (x) => (x > 13 ? 5.4 * Math.pow(Math.max(0, 1 - Math.pow((x - 13) / 19.5, 2.1)), 0.62) : x < -24 ? 5.4 * (1 - Math.pow((-24 - x) / 14, 2) * 0.9) : 5.4);
    const topAt = (x) => 8.5 + (x > 10 ? Math.pow((x - 10) / 22, 1.7) * 2.6 : 0) + (x < -22 ? Math.pow((-22 - x) / 10, 2) * 0.9 : 0);
    const half = (x, y) => { const t = Math.max(0, Math.min(1, (y + 1.4) / 9.9)); const k = 1 - Math.pow(1 - t, 5) * 0.62; return beamAt(x) * (x > 13 ? lerp(1 - ((x - 13) / 19) * 0.55, 1, Math.pow(t, 0.8)) : 1) * k; };
    const shell = (x0, x1, y0, y1f, nx, ny, o, tear, skip) => {
      for (const s of [1, -1]) {
        const pos = [], uv = [], ix = [];
        for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
          let x = lerp(x0, x1, i / nx); const y1 = typeof y1f === 'function' ? y1f(x) : y1f, y = lerp(y0, y1, j / ny);
          if (tear && ((tear < 0 && i === nx) || (tear > 0 && i === 0))) x += (T.noise.n2(y * 0.9 + s * 3, x0) + 0.35 * T.noise.n2(y * 2.7, s + x0)) * 1.7;
          pos.push(x, y, s * half(x, y)); uv.push(x, y);
        }
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
          const x = lerp(x0, x1, (i + 0.5) / nx); if (skip && skip(x, s, j)) continue;
          const a = i * (ny + 1) + j, b = a + ny + 1;
          if (s > 0) ix.push(a, b, a + 1, a + 1, b, b + 1); else ix.push(a, a + 1, b, a + 1, b + 1, b);
        }
        const q = new THREE.BufferGeometry();
        q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(ix); q.computeVertexNormals();
        K.add(q, null, { look: LOOK.paint, rough: 0.6, metal: 0.25, solid: true, surf: SURF.metal, ...o });
      }
    };
    const DECK = 7.4;
    const slab = (pts, y, t, holes, o) => {
      const sh = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
      for (const h of holes || []) sh.holes.push(new THREE.Path(h.map(([a, b]) => new THREE.Vector2(a, b))));
      const e = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }); e.rotateX(Math.PI / 2);
      K.add(e, xf(0, y, 0), { ...timber, color: 0x8b7058, solid: true, uv: [1, 2], ...o });
    };
    const outline = (x0, x1, n = 10) => { const a = [], b = []; for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), w = half(x, DECK) - 0.03; a.push([x, w]); b.unshift([x, -w]); } return a.concat(b); };
    const rect = (x0, x1, z) => [[x0, -z], [x0, z], [x1, z], [x1, -z]];
    const ribsAt = (xs) => { for (const x of xs) for (const s of [1, -1]) K.add(tube([-0.6, 1.2, 3, 5, 7.2].map((y) => [x, y, s * (half(x, y) - 0.12)]), 0.11, 8, 5), null, { color: 0x6b3a2c, look: LOOK.paint, rough: 0.8 }); };

    // Stern half.
    const gate = (x, s, j) => s > 0 && x > -15.4 && x < -10.6 && j >= 3;
    shell(-32, -4.5, -1.4, 3.1, 14, 4, { color: C.oxide }, -1);
    shell(-32, -4.5, 3.1, 3.5, 14, 1, { color: C.cream }, -1);
    shell(-32, -4.5, 3.5, topAt, 14, 5, { color: C.hull }, -1, gate);
    ribsAt([-29, -26, -23, -20, -17, -14, -11, -8]);
    const stern = new THREE.Shape(); stern.moveTo(-half(-32, -1.4), -1.4); for (let i = 0; i <= 6; i++) { const y = lerp(-1.4, topAt(-32), i / 6); stern.lineTo(half(-32, y), y); } for (let i = 6; i >= 0; i--) { const y = lerp(-1.4, topAt(-32), i / 6); stern.lineTo(-half(-32, y), y); }
    K.add(new THREE.ShapeGeometry(stern), xf(-32, 0, 0, 0, -Math.PI / 2), { color: C.hull, look: LOOK.paint, rough: 0.6, solid: true, surf: SURF.metal });
    slab(outline(-32, -5.4), DECK, 0.2, [rect(-12, -7.5, 2.1)]);
    K.add(box(4.4, 0.16, 3.4), xf(-13, DECK - 0.07, 6.5), { ...timber, solid: true, uv: [4, 4] });
    for (const [a, b] of [[[-12, -2.1], [-7.5, -2.1]], [[-12, 2.1], [-7.5, 2.1]], [[-12, -2.1], [-12, 2.1]], [[-7.5, -2.1], [-7.5, 2.1]]]) K.add(box(Math.abs(b[0] - a[0]) || 0.16, 0.45, Math.abs(b[1] - a[1]) || 0.16), xf((a[0] + b[0]) / 2, DECK + 0.2, (a[1] + b[1]) / 2), { ...iron, solid: true, surf: SURF.metal });
    // Deckhouse you can enter, with the bridge above it.
    const wo = { color: C.cream, look: LOOK.paint, rough: 0.6, surf: SURF.metal };
    K.push(xf(-24.6, DECK, 0));
    K.push(xf(4.6, 0, 3.7, 0, Math.PI / 2)); wall(K, 7.4, 2.7, 0.14, [[2.9, 4.4, 0, 2.2]], wo); frame(K, 2.9, 4.4, 0, 2.2, 0.14, iron); K.pop();
    K.push(xf(-4.6, 0, 3.7, 0, Math.PI / 2)); wall(K, 7.4, 2.7, 0.14, [[1.2, 2.2, 1, 1.9], [5, 6, 1, 1.9]], wo); K.pop();
    for (const s of [1, -1]) { K.push(xf(-4.6, 0, s * 3.7)); wall(K, 9.2, 2.7, 0.14, s > 0 ? [[1.4, 2.4, 1.05, 1.9], [4, 5, 1.05, 1.9], [6.4, 7.8, 0, 2.2]] : [[1.4, 2.4, 1.05, 1.9], [4, 5, 1.05, 1.9], [6.8, 7.8, 1.05, 1.9]], wo); K.pop(); }
    K.add(box(10.2, 0.16, 8.6), xf(0, 2.78, 0), { ...wo, color: 0xc9bfa6, solid: true });
    K.add(box(6.4, 2.5, 6), xf(-0.6, 4.1, 0), { ...wo, solid: true });
    K.add(box(6.55, 0.85, 5), xf(-0.6, 4.55, 0), { color: 0x14262b, look: LOOK.glass }); K.add(box(5.4, 0.85, 6.12), xf(-0.6, 4.55, 0), { color: 0x14262b, look: LOOK.glass });
    K.add(box(7.4, 0.16, 9.4), xf(-0.6, 5.42, 0), { ...wo, color: 0xc9bfa6, solid: true });
    K.add(cyl(1.15, 1.0, 3.6, 18), xf(-3, 7.1, 0, 0, 0, 0.12), { color: C.yellow, look: LOOK.paint, rough: 0.5, solid: true }); K.add(cyl(1.13, 1.1, 0.7, 18), xf(-3.16, 8.4, 0, 0, 0, 0.12), { color: C.hull, look: LOOK.paint });
    beam(K, [1.2, 5.4, 0], [1.2, 10.8, 0], 0.13, iron, 0.07); beam(K, [1.2, 9, -1.5], [1.2, 9, 1.5], 0.05, iron); K.add(box(0.2, 0.25, 1.9), xf(1.4, 8.2, 0), { color: C.white });
    railing(K, [[4.9, 2.86, -4.1], [2.5, 2.86, -4.1], [0, 2.86, -4.1], [-2.5, 2.86, -4.1], [-4.9, 2.86, -4.1]]); railing(K, [[4.9, 2.86, 4.1], [2.5, 2.86, 4.1], [0, 2.86, 4.1], [-2.5, 2.86, 4.1], [-4.9, 2.86, 4.1]]);
    railing(K, [[4.9, 2.86, -4.1], [4.9, 2.86, -1.4], [4.9, 2.86, 1.4], [4.9, 2.86, 4.1]]);
    K.pop();
    beam(K, [-16.8, DECK, -3], [-16.8, DECK + 0.95, -3], 0.35, iron, 0.42, 10); beam(K, [-6.4, DECK - 0.2, 0], [-6.4, DECK + 9.5, 0], 0.24, { color: C.yellow, look: LOOK.paint, solid: true, surf: SURF.metal }, 0.16, 10);
    beam(K, [-6.4, DECK + 2, 0], [4.8, DECK + 7.2, 1.6], 0.17, { color: C.yellow, look: LOOK.paint }, 0.1, 8); rope(K, [-6.4, DECK + 9.4, 0], [4.8, DECK + 7.2, 1.6], 0.2, 0.03); rope(K, [4.7, DECK + 7.1, 1.6], [4.7, 1.8, 1.6], 0, 0.035);
    this.bunting([-6.4, DECK + 9.3, 0], [-23.4, DECK + 10.6, 0], 1.6, 15);
    // Hold: crates, barrels and a chest at the dark end.
    crate(this, -20, -0.05, -2.6, 1.3, 0.2); crate(this, -21.4, -0.05, -2.2, 1.1, 0.5); crate(this, -20.2, 1.25, -2.5, 0.9, 0.9); crate(this, -13, -0.05, 3, 1.2, 0.1);
    this.local(-24.5, 0, 0.4, 1.57, 'chest'); this.local(-15, 0, -2.6, 0, 'spot'); this.local(-9, 0, 2, 0, 'spot');
    this.local(-27.2, DECK, -1.6, 1.57, 'chest'); this.local(-14, DECK, 1, 0, 'spot'); this.local(-19, DECK, -3.6, 0, 'spot');

    // Bow half, slumped over a little.
    K.push(xf(5, 0, 0.6, 0.06, 0.13, 0.02)).push(xf(-5, 0, 0));
    shell(4.5, 32.3, -1.4, 3.1, 15, 4, { color: C.oxide }, 1); shell(4.5, 32.3, 3.1, 3.5, 15, 1, { color: C.cream }, 1); shell(4.5, 32.3, 3.5, topAt, 15, 4, { color: C.hull }, 1);
    ribsAt([8, 11, 14, 17, 20, 23]);
    slab(outline(5.6, 24.5), DECK, 0.2, [rect(13.2, 20.6, 1.7)]);
    slab(outline(23.2, 31.6, 7), DECK + 1.5, 0.2, []); K.add(box(0.15, 1.6, half(23.3, DECK) * 2), xf(23.2, DECK + 0.75, 0), { color: C.cream, look: LOOK.paint, solid: true, surf: SURF.metal });
    K.collide(box(2.6, 0.1, 1.8), xf(22.1, DECK + 0.72, 2.6, 0, 0, 0.6), SURF.metal); for (let i = 0; i < 5; i++) K.add(box(0.42, 0.07, 1.6), xf(21.2 + i * 0.42, DECK + 0.25 + i * 0.3, 2.6), iron);
    // Fallen deck plate makes a ramp up through the hatch.
    const rl = Math.hypot(14.6, DECK), ra = Math.atan2(DECK, 14.6); K.add(box(rl, 0.16, 2.9), xf(5.95 + 7.3, DECK / 2 - 0.1, 0, 0, 0, ra), { ...iron, color: 0x7d5a48, solid: true, surf: SURF.metal, uv: [8, 2] });
    for (let i = 1; i < 14; i++) K.add(box(0.07, 0.07, 2.8), xf(5.95 + i * 1.04, i * 1.04 * Math.tan(ra) + 0.02, 0, 0, 0, ra), iron);
    beam(K, [27.6, DECK + 1.4, 0], [27.6, DECK + 8.5, 0], 0.17, { color: C.yellow, look: LOOK.paint }, 0.1, 8); K.add(cyl(0.55, 0.55, 1.5, 12), xf(25.4, DECK + 2, 0, Math.PI / 2), { ...iron, solid: true, surf: SURF.metal });
    for (const s of [1, -1]) this.label('MARGARET', xf(10.4, 6.2, s * (half(10.4, 6.6) + 0.05), 0, s > 0 ? 0 : Math.PI), 5.6, 1.15, 0xf3eee0);
    railing(K, [[23.4, DECK + 1.5, -3.6], [23.4, DECK + 1.5, -1.2]]);
    this.local(21.5, 0, -1.8, -1.57, 'chest'); this.local(9, 0, 2.5, 0, 'spot'); this.local(10, DECK, -3.4, 0, 'spot'); this.local(28.4, DECK + 1.5, 0.2, -1.57, 'chest'); this.local(11, DECK, 3.4, 0, 'spot');
    crate(this, 22.2, DECK, -2.9, 1, 0.1);
    K.pop().pop();
    // Anchor chain and spilled cargo.
    K.pop();
    const spill = [[-52, 46, 0.4, C.red, 0, 'OONA LINE'], [-47, 56, 1.3, C.blue, 2], [-60, 30, -0.7, C.yellow, 0, 'TIDEWAY'], [-84, 60, 0.2, C.teal, 1], [-98, 38, 1.1, C.orange, 0, 'KETTLE & CO'], [-66, 72, 2.2, C.white, 0, 'OONA LINE']];
    for (const [x, z, yaw, c, open, name] of spill) container(this, x, T.height(x, z) - 0.35, z, yaw, c, { open, roll: r.range(-0.08, 0.08), pitch: r.range(-0.06, 0.06), name });
    this.chest(-47, 56, 1.3); this.spot(-84, 60); this.spot(-60, 26.5); this.spot(-100, 42);
    T.stampBox(MEG.x, MEG.z, 32, 5.6, MEG.yaw, 0.42, 2.4);
    const c = Math.cos(MEG.yaw), s = Math.sin(MEG.yaw); void c; void s;
  }
  // Record a chest or spot given in the kit's current local space.
  local(x, y, z, yaw, kind) {
    const v = new THREE.Vector3(x, y, z).applyMatrix4(this.K.top), f = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).transformDirection(this.K.top);
    if (kind === 'chest') this.chests.push({ x: v.x, y: v.y, z: v.z, yaw: Math.atan2(f.x, f.z) }); else this.spots.push({ x: v.x, y: v.y, z: v.z });
  }

  // Bones of something that did not make it back to deep water.
  ribs() {
    const { K, T } = this, B = P.ribs, y = T.height(B.x, B.z) - 0.2, o = { color: C.bone, look: LOOK.bone, rough: 0.6, solid: true, surf: SURF.bone };
    K.into('ribs').push(xf(B.x, y, B.z, 0, 0.62));
    const back = (t) => [lerp(-20, 11, t), 1 + Math.sin(Math.min(1, t * 1.12) * 1.9) * 6.4, Math.sin(t * 3) * 0.7];
    for (let i = 0; i < 25; i++) {
      const t = i / 24, p = back(t), s = 0.32 + Math.sin(Math.min(1, t * 1.15) * 2) * 0.42;
      K.add(cyl(s, s * 0.92, 0.95, 10), xf(p[0], p[1], p[2], 0, 0, Math.PI / 2 - (t < 0.4 ? 0.35 : 0)), o);
      K.add(rbox(0.32, s * 1.9, 0.16, 0.05), xf(p[0] - 0.2, p[1] + s * 1.35, p[2], 0, 0, 0.35), { ...o, solid: false }); K.add(rbox(0.3, 0.14, s * 3.4, 0.05), xf(p[0], p[1] + 0.05, p[2]), { ...o, solid: false });
    }
    for (let i = 0; i < 12; i++) {
      const t = lerp(0.34, 0.97, i / 11), p = back(t), w = 2.4 + Math.sin(((i + 1.4) / 13) * Math.PI) * 2.9, lean = (0.5 - i / 11) * 1.4;
      for (const s of [1, -1]) {
        if ((i === 4 && s > 0) || (i === 9 && s < 0)) { K.add(tube([[p[0], p[1], p[2]], [p[0] - 0.1, p[1] + 0.3, p[2] + s * 1.2], [p[0] - 0.4, p[1] - 0.7, p[2] + s * 2.4]], (q) => 0.26 - q * 0.1, 8, 7), null, o); continue; }
        K.add(tube([[p[0], p[1], p[2]], [p[0] - 0.1, p[1] + 0.35, p[2] + s * w * 0.45], [p[0] - 0.3 + lean * 0.3, p[1] * 0.78, p[2] + s * w * 0.93], [p[0] - 0.6 + lean * 0.7, p[1] * 0.4, p[2] + s * w], [p[0] - 0.8 + lean, -0.5, p[2] + s * w * 0.72]], (q) => 0.29 * (1 - q * 0.45), 16, 7), null, o);
      }
    }
    // Skull and jaws.
    K.push(xf(12.4, 0, 0.3, 0, 0.1));
    K.add(ball(1, 18, 12), xf(1.6, 3.5, 0, 0, 0, -0.25, 2.9, 1.9, 2.5), o);
    K.add(tube([[2.6, 4.2, 0], [6, 4.4, 0], [10, 3, 0], [14.5, 0.5, 0]], (t) => 1.25 * (1 - t * 0.78), 16, 10), null, o);
    for (const s of [1, -1]) {
      K.add(tube([[2, 3, s * 1.7], [5.5, 2.9, s * 2.5], [10, 1.8, s * 1.9], [14.7, 0.25, s * 0.3]], (t) => 0.5 * (1 - t * 0.6), 16, 7), null, o);
      K.add(tube([[-0.4, 0.5, s * 2.7], [4, 0.35, s * 4.4], [9.5, 0.3, s * 3.9], [14.6, 0.3, s * 1.1]], (t) => 0.42 * (1 - t * 0.5), 18, 7), null, o);
      K.add(ball(0.62, 10, 8), xf(1.2, 3.4, s * 2.35), { color: 0x2a221c, look: LOOK.bone });
    }
    K.pop();
    this.local(-2, 0.2, 0, 0.3, 'chest'); this.local(7.5, 0.2, -1, 2, 'spot'); this.local(-10, 0.2, 1, 0, 'spot'); this.local(17, 0.2, 0.4, 0, 'spot'); this.local(3, 0.2, 7.5, 0, 'spot');
    K.pop();
    for (let i = 0; i < 9; i++) { const x = lerp(-18, 10, i / 8); T.stamp(B.x + x * Math.cos(0.62), B.z - x * Math.sin(0.62), 3.6, 0.22, 1.3); }
    this.chest(B.x + 17, B.z - 4, 1); this.spot(B.x - 14, B.z + 14);
    for (const [dx, dz, s] of [[12, 13, 2.2], [-15, -6, 2], [2, -13, 1.7], [-8, 17, 2.4], [20, 6, 1.6]]) this.rock(B.x + dx, B.z + dz, s);
  }

  coral() {
    const { T, r, K } = this, Q = P.coral, pal = [C.pink, C.coralO, C.violet, C.sun, C.blush, C.sea];
    K.into('coral');
    // Tables stepped so you can climb from one to the next.
    const tables = [[0, 0, 5.2, 4.6, C.pink], [-6.4, 1.5, 3.7, 3.3, C.violet], [-9.4, -4, 2.2, 2.6, C.coralO], [5.4, -5.5, 3.9, 3.4, C.blush], [8.6, 0.6, 2.5, 2.7, C.sun], [3, 9, 3.1, 3.2, C.coralO], [-3, 12.4, 1.7, 2.3, C.pink], [-14, 6, 2.9, 3, C.sea], [15, -9, 3.2, 3.1, C.violet], [-4, -13, 2.6, 2.9, C.sun], [17, 9, 2.1, 2.7, C.pink]];
    for (const [dx, dz, h, rad, c] of tables) tableCoral(this, Q.x + dx, Q.z + dz, h, rad, c);
    this.chest(Q.x + 0.4, Q.z + 0.2, 0.5, T.height(Q.x, Q.z) - 0.3 + 5.2 + 0.18);
    const used = tables.map(([a, b]) => [a, b, 1.6]);
    const place = (n, rad, f) => { for (let i = 0, t = 0; i < n && t < 400; t++) { const a = r() * TAU, d = Math.sqrt(r()) * 26, x = Math.cos(a) * d, z = Math.sin(a) * d; if (used.some((u) => hyp(u[0] - x, u[1] - z) < u[2] + rad)) continue; used.push([x, z, rad]); f(Q.x + x, Q.z + z); i++; } };
    place(9, 1.9, (x, z) => brainCoral(this, x, z, r.range(1.1, 2.1), r.pick([C.sea, C.sun, C.blush, C.coralO])));
    place(7, 1.6, (x, z) => staghorn(this, x, z, r.range(1.7, 2.9), r.pick([C.coralO, C.violet, C.pink, C.sun]), true));
    place(13, 0.9, (x, z) => tubeSponge(this, x, z, r.range(0.8, 1.7), r.pick(pal)));
    place(14, 0.8, (x, z) => fanCoral(this, x, z, r.range(0.8, 1.6), r.pick([C.violet, C.pink, C.coralO])));
    place(22, 0.5, (x, z) => staghorn(this, x, z, r.range(0.6, 1.1), r.pick(pal)));
    this.chest(Q.x - 4, Q.z + 5.5, 2); this.chest(Q.x + 11, Q.z - 4.4, 4); this.spot(Q.x - 9.5, Q.z + 1); this.spot(Q.x + 3, Q.z - 11); this.spot(Q.x + 9, Q.z + 9); this.spot(Q.x + 20, Q.z - 2);
  }

  kelpwood() {
    const { T, r, K } = this, Q = P.kelp;
    K.into('kelp');
    for (let i = 0, t = 0; i < 330 && t < 3000; t++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 32, x = Q.x + Math.cos(a) * d, z = Q.z + Math.sin(a) * d;
      if (T.noise.n2(x * 0.09, z * 0.09) < -0.16 || T.isPool(x, z)) continue;
      this.kelp.push({ x, z, y: T.height(x, z) - 0.1, h: r.range(6, 13.5), s: r.range(0.8, 1.25), yaw: r() * TAU, k: r() }); i++;
    }
    for (const [dx, dz, s] of [[-6, 4, 2.6], [9, -8, 3.1], [-15, -10, 2.4], [14, 9, 2.2], [2, 17, 2.7], [-20, 8, 2], [4, -20, 2.4], [20, -3, 1.9], [-7, -19, 2]]) this.rock(Q.x + dx, Q.z + dz, s);
    // A plane's worth of old fishing gear snagged in the middle.
    rowboat(this, Q.x + 1, T.height(Q.x + 1, Q.z + 1), Q.z + 1, 0.8, C.teal, 0.28);
    this.chest(Q.x + 3.6, Q.z - 1.2, 1); this.chest(Q.x - 13, Q.z + 2, 5); this.chest(Q.x + 10, Q.z - 14, 3);
    for (const [a, b] of [[-3, -9], [12, 2], [-9, 12], [-20, -4], [18, 14], [6, 9]]) this.spot(Q.x + a, Q.z + b);
    for (const [a, b] of [[7, 5], [-10, -3], [2, -12]]) crate(this, Q.x + a, T.height(Q.x + a, Q.z + b), Q.z + b, r.range(0.9, 1.2), r() * 3);
  }

  street() {
    const { K, T, r } = this, S = P.street, X = S.x, Z = S.z;
    K.into('street');
    const paints = [0xf0cf8e, 0xa9cfd6, 0xf0a890, 0xe9e2cf, 0xb8c9a4, 0xe7b7c1], roofs = [0x9a4a36, 0x4c6573, 0x7a4d5c];
    const H = [
      [-19, -9.5, 0.04, { w: 7.4, d: 6.2, color: paints[0], roof: roofs[0] }], [-8.4, -10, -0.05, { w: 8, d: 6.6, color: paints[1], roof: roofs[1], floors: 2, h: 2.9 }],
      [3.6, -9.6, 0.03, { w: 7, d: 6, color: paints[2], roof: roofs[2] }], [15, -9.8, 0.1, { w: 7.6, d: 6.4, color: paints[3], open: true }],
      [-17.5, 9.4, Math.PI + 0.05, { w: 7.8, d: 6.2, color: paints[4], roof: roofs[2] }], [6.6, 9.8, Math.PI - 0.05, { w: 8.2, d: 6.6, color: paints[5], roof: roofs[0], floors: 2, h: 2.9 }], [18, 9.2, Math.PI + 0.12, { w: 6.6, d: 6, color: paints[0], roof: roofs[1] }],
    ];
    for (const [dx, dz, yaw, o] of H) {
      const h = house(this, X + dx, Z + dz, yaw, o), lx = (o.w || 7) * 0.3, lz = -(o.d || 6) * 0.24, c = Math.cos(yaw), s = Math.sin(yaw);
      const at = (a, b) => [X + dx + a * c + b * s, Z + dz - a * s + b * c];
      if (o.floors > 1) { const q = at(-lx, 0.6); this.chest(q[0], q[1], yaw + 1.57, h.up + 0.14); const e = at(lx * 0.4, 1.2); this.spot(e[0], e[1], h.up + 0.14); const d = at(-lx * 0.6, 0.8); this.spot(d[0], d[1]); } else { const q = at(lx, lz); this.chest(q[0], q[1], yaw - 0.7); const e = at(-lx, 1.2); this.spot(e[0], e[1]); }
    }
    // Bell tower: the thing you see from everywhere on the south side.
    const bx = X - 5, bz = Z + 10, by = T.height(bx, bz) - 0.2, o = { color: C.stone, look: LOOK.plaster, surf: SURF.rock };
    K.push(xf(bx, by, bz));
    for (const [m, holes] of [[xf(-2.1, 0, -2.1), [[1.4, 2.8, 0, 2.5]]], [xf(2.1, 0, 2.1, 0, Math.PI), []], [xf(2.1, 0, -2.1, 0, -Math.PI / 2), [[1.7, 2.5, 5, 6.6]]], [xf(-2.1, 0, 2.1, 0, Math.PI / 2), [[1.7, 2.5, 5, 6.6]]]]) { K.push(m); wall(K, 4.2, 10.4, 0.4, holes, o); K.pop(); }
    K.add(box(4.9, 0.35, 4.9), xf(0, 10.5, 0), { ...o, solid: true });
    for (const a of [1, -1]) for (const b of [1, -1]) K.add(box(0.7, 2.6, 0.7), xf(a * 1.75, 11.9, b * 1.75), { ...o, solid: true });
    K.add(box(4.7, 0.3, 4.7), xf(0, 13.3, 0), { ...o, solid: true }); K.add(cyl(3.35, 0.05, 3.4, 4), xf(0, 15.1, 0, 0, Math.PI / 4), { color: roofs[1], look: LOOK.tiles, uv: [14, 9], solid: true });
    K.add(lathe([[0.82, 0], [0.7, 0.16], [0.52, 0.7], [0.42, 1.05], [0.16, 1.2], [0, 1.22]], 18), xf(0, 11.4, 0, 0.12), { ...brass, solid: true }); beam(K, [-1.6, 12.75, 0], [1.6, 12.75, 0], 0.1, timber); beam(K, [0, 16.7, 0], [0, 18.4, 0], 0.04, brass); K.add(box(0.9, 0.3, 0.04), xf(0.45, 18, 0), brass);
    K.pop();
    T.stampBox(bx, bz, 2.2, 2.2, 0, 0.6, 1.3); this.chest(bx, bz + 0.7, Math.PI);
    // Street furniture.
    for (const [a, b] of [[-12, -4.2], [0, 4.4], [11, -4.3], [22, 3.6]]) { const x = X + a, z = Z + b, y = T.height(x, z), t = r.range(-0.12, 0.12); K.push(xf(x, y - 0.3, z, t, r() * 6, t)); K.add(cyl(0.2, 0.09, 0.9, 10), xf(0, 0.45, 0), { ...iron, solid: true }); beam(K, [0, 0.5, 0], [0, 4.4, 0], 0.075, iron); K.add(rbox(0.42, 0.55, 0.42, 0.04), xf(0, 4.6, 0), { color: 0xffe2a0, glow: 0.42 }); K.add(cyl(0.38, 0.05, 0.3, 4), xf(0, 5, 0, 0, 0.78), iron); K.pop(); }
    K.push(xf(X + 0.5, T.height(X + 0.5, Z - 0.2), Z - 0.2)); K.add(lathe([[1.75, 0], [1.75, 0.8], [1.5, 0.86], [1.42, 0.3], [0, 0.28]], 20), null, { ...o, solid: true }); K.add(lathe([[0.4, 0], [0.24, 0.5], [0.2, 1.5], [0.75, 1.75], [0.7, 1.9], [0, 1.85]], 14), xf(0, 0.25, 0), { ...o, solid: true }); K.pop(); T.stamp(X + 0.5, Z - 0.2, 1.8, 0.5, 1.3);
    rowboat(this, X - 19.4, T.height(X - 19, Z - 9.5) + 4.1, Z - 8.1, 0.35, C.red, 0.5);
    crate(this, X - 13.4, T.height(X - 13.4, Z + 5), Z + 5, 1.1, 0.3); crate(this, X + 12.2, T.height(X + 12, Z + 5.2), Z + 5.2, 1.2, 0.1); crate(this, X + 12.4, T.height(X + 12, Z + 5.2) + 1.2, Z + 5.2, 0.8, 0.6);
    barrel(this, X - 2.6, T.height(X - 2.6, Z - 5.4), Z - 5.4, C.blue); barrel(this, X - 1.9, T.height(X - 1.9, Z - 5.8), Z - 5.8, C.orange); barrel(this, X + 9.6, T.height(X + 9.6, Z - 4), Z - 4, C.yellow, true, 0.7);
    const gy = T.height(X, Z);
    this.bunting([X - 12, gy + 3.8, Z - 4.2], [X, gy + 3.9, Z + 4.4], 0.8, 12); this.bunting([X, gy + 3.9, Z + 4.4], [X + 11, gy + 3.8, Z - 4.3], 0.8, 11); this.bunting([X + 11, gy + 3.8, Z - 4.3], [X + 22, gy + 3.7, Z + 3.6], 0.8, 11);
    this.spot(X - 22, Z); this.spot(X + 7, Z + 1); this.spot(X + 23, Z - 3); this.spot(X - 6, Z - 1);
  }

  boxes() {
    const { K, T, r } = this, B = P.boxes, H = 2.59, g = T.height(B.x, B.z) - 0.15;
    K.into('boxes');
    const list = [
      [-14, -10, 0.05, 0, C.red, 0, 'TIDEWAY'], [-14, -10, 0.08, 1, C.blue, 0], [-6.8, -11, 0.0, 0, C.yellow, 0, 'KETTLE & CO'], [-15, -2, 1.5, 0, C.teal, 2], [1.6, -10.4, 0.16, 0, C.white, 0, 'OONA LINE'], [1.6, -10.4, 0.16, 1, C.red, 1],
      [10.4, -9, -0.42, 0, C.orange, 1], [15, -1, 1.57, 0, C.blue, 0, 'OONA LINE'], [15, -1, 1.6, 1, C.yellow, 0, 'TIDEWAY'], [13.6, 6.4, 1.45, 0, C.red, 0], [3.8, 1.4, 0.1, 0, C.blue, 2], [3.8, 1.4, 0.05, 1, C.white, 0, 'KETTLE & CO'], [3.4, 1.8, 0.3, 2, C.orange, 0],
      [-5, -3.4, 1.3, 0, C.orange, 0, 'TIDEWAY'], [-12.6, 7, -0.2, 0, C.white, 1], [-3.6, 9, 0, 0, C.red, 0, 'OONA LINE'], [-3.6, 9, 0.02, 1, C.teal, 0], [6.4, 12.4, 0.3, 0, C.yellow, 2], [-11, 14.4, 0.6, 0, C.blue, 0], [20.6, 11, 0.9, 0, C.teal, 0], [-21, 3, 1.2, 0, C.yellow, 1],
    ];
    for (const [dx, dz, yaw, lv, c, open, name] of list) container(this, B.x + dx, g + lv * H, B.z + dz, yaw, c, { open, name, stamp: lv === 0 });
    // Slid-off containers lean into ramps.
    container(this, B.x - 8.2, g + 1.22, B.z - 6.6, -0.62, C.white, { pitch: 0.415 }); container(this, B.x + 3.4, g + 1.22, B.z + 7.1, -0.08, C.orange, { pitch: -0.43 });
    for (const [a, b, s, y] of [[-10.4, -7.6, 1.25, 0], [9, 4.8, 1.3, 0], [9.2, 3.6, 1, 0], [-1, -7, 1.2, 0], [-7.4, 6, 1.15, 0], [18.2, 5, 1.2, 0], [0.6, 4.6, 1.2, H]]) crate(this, B.x + a, g + 0.1 + y, B.z + b, s, r() * 1.5);
    for (const [a, b, c] of [[-9.8, 2.6, C.blue], [-9, 2.2, C.orange], [10, 0.6, C.yellow], [0, 15.6, C.red], [0.8, 15.9, C.blue]]) barrel(this, B.x + a, g + 0.1, B.z + b, c);
    // Gantry crane straddling the lot.
    const o = { color: C.yellow, look: LOOK.paint, rough: 0.5, metal: 0.25, solid: true, surf: SURF.metal };
    K.push(xf(B.x, g, B.z, 0, 0.08));
    for (const x of [-18.5, 18.5]) { for (const z of [-6.5, 6.5]) beam(K, [x, -0.5, z], [x * 0.985, 13.6, z * 0.42], 0.36, o, 0.3, 8); beam(K, [x, 4.5, -5.3], [x, 4.5, 5.3], 0.2, { ...o, solid: false }); beam(K, [x, 9, -4], [x, 9, 4], 0.2, { ...o, solid: false }); K.add(box(1.1, 1, 15), xf(x, 0.2, 0), o); }
    for (const z of [-2.7, 2.7]) { K.add(box(39, 0.85, 0.45), xf(0, 13.9, z), { ...o, uv: [20, 1] }); for (let i = -9; i < 9; i++) beam(K, [i * 2.05, 14.3, z], [(i + 0.5) * 2.05, 15.3, z], 0.07, { ...o, solid: false }, 0.07, 5), beam(K, [(i + 0.5) * 2.05, 15.3, z], [(i + 1) * 2.05, 14.3, z], 0.07, { ...o, solid: false }, 0.07, 5); beam(K, [-18.5, 15.3, z], [18.5, 15.3, z], 0.09, { ...o, solid: false }); }
    K.add(box(3.2, 1.3, 6), xf(-6, 14.7, 0), { color: C.hull, look: LOOK.paint, solid: true }); K.add(box(1.9, 2, 1.9), xf(-6, 12.3, 3.3), { color: C.white, look: LOOK.paint }); K.add(box(1.95, 0.9, 1.95), xf(-6, 12.4, 3.32), { color: 0x14262b, look: LOOK.glass });
    for (const s of [1, -1]) for (const q of [1, -1]) rope(K, [-6 + s, 14, q], [-6 + s * 2.6, 9.7, q * 1.05], 0, 0.035, { color: 0x222222 });
    K.pop();
    container(this, B.x - 6, g + 7.1, B.z + 0.4, 0.08, C.teal, { stamp: false, name: 'TIDEWAY' });
    this.bunting([B.x - 18, g + 13.6, B.z + 2.6], [B.x - 31, g + 0.6, B.z + 9], 0.6, 13); this.bunting([B.x + 18, g + 13.6, B.z + 2.6], [B.x + 31, g + 0.6, B.z + 9], 0.6, 13);
    this.chest(B.x + 3.2, B.z + 1.4, 1.6, g + 0.15); this.chest(B.x + 0.4, B.z - 10.6, 1.6, g + H + 0.15); this.chest(B.x - 15, B.z - 1.2, 0, g + 0.15); this.chest(B.x - 14, B.z + 7.3, -1.7, g + 0.15); this.chest(B.x + 15, B.z - 1, 0, g + H * 2);
    for (const [a, b] of [[6.4, 12.4], [10.4, -9], [-21, 3], [0, -2], [9, 9.4], [-8, 11], [-1, -14], [18, -7]]) this.spot(B.x + a, B.z + b, g + 0.2);
  }

  // Small submarine on her keel, torn open at the bow.
  sub() {
    const { K, T } = this, S = P.sub, y = T.height(S.x, S.z), R = 2.95, cy = 1.95, o = { look: LOOK.paint, rough: 0.55, metal: 0.3, solid: true, surf: SURF.metal };
    K.into('sub').push(xf(S.x, y, S.z, 0, 0.5));
    const NA = 26, NX = 22, x0 = -15, x1 = 13;
    const tear = (i, a) => { const x = lerp(x0, x1, (i + 0.5) / NX), t = ((a + 0.5) / NA) * TAU, up = Math.sin(t), out = Math.cos(t); if (i === NX - 1 && (a * 7) % 5 > 1) return true; if (i === NX - 2 && (a * 3) % 7 > 4) return true; return x > -4.4 && x < 0.6 && out > 0.42 && up < 0.52 + ((a * 5 + i * 3) % 4) * 0.06; };
    for (const band of [0, 1]) {
      const pos = [], uv = [], ix = [];
      for (let i = 0; i <= NX; i++) for (let a = 0; a <= NA; a++) { const t = (a / NA) * TAU, x = lerp(x0, x1, i / NX); pos.push(x, cy + Math.sin(t) * R, Math.cos(t) * R); uv.push(x, (a / NA) * 18); }
      for (let i = 0; i < NX; i++) for (let a = 0; a < NA; a++) { const up = Math.sin(((a + 0.5) / NA) * TAU) > 0.05; if ((band === 0) === up || tear(i, a)) continue; const p = i * (NA + 1) + a, q = p + NA + 1; ix.push(p, p + 1, q, p + 1, q + 1, q); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
      K.add(g, null, { ...o, color: band ? 0x8fa39b : C.oxide });
    }
    K.add(tube([[x0, cy, 0], [-18, cy + 0.1, 0], [-21.5, cy + 0.5, 0], [-23.6, cy + 0.8, 0]], (t) => lerp(R, 0.3, t * t * 0.7 + t * 0.3), 10, NA), null, { ...o, color: 0x8fa39b });
    for (const [a, h] of [[0, 3.1], [Math.PI / 2, 2.9], [Math.PI, 2.6], [-Math.PI / 2, 2.9]]) K.add(profile([[-0.4, 0], [2.2, 0], [1.7, h], [0.3, h]], 0.2, 0.05), xf(-20.4, cy + 0.45, 0, 0, Math.PI / 2, 0).multiply(xf(0, 0, 0, 0, 0, a)), { ...o, color: C.oxide, solid: false });
    for (let i = 0; i < 4; i++) K.add(rbox(0.12, 1.5, 0.5, 0.04), xf(-24, cy + 0.8, 0, i * 1.57 + 0.4, 0, 0).multiply(xf(0, 0.85, 0, 0, 0.5, 0)), brass);
    for (let i = 0; i < 12; i++) { const x = lerp(-14.2, 11.8, i / 11); if (x > -4.6 && x < 0.8) continue; K.add(ring(R - 0.12, 0.09, 26, 5), xf(x, cy, 0, 0, Math.PI / 2), { ...o, color: 0x5d6d68, solid: false }); }
    // Tower and deck.
    const tw = new THREE.Shape(); tw.absellipse(0, 0, 2.7, 0.95, 0, TAU); const tg = new THREE.ExtrudeGeometry(tw, { depth: 3, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2, curveSegments: 14 }); tg.rotateX(-Math.PI / 2);
    K.add(tg, xf(-1.2, cy + R - 0.35, 0), { ...o, color: 0x8fa39b }); K.add(box(17, 0.12, 1.5), xf(-1, cy + R + 0.02, 0), { ...timber, uv: [17, 3], solid: true });
    K.add(box(1.1, 0.1, 5), xf(-0.4, cy + R + 1.7, 0), { ...o, color: 0x8fa39b }); beam(K, [-0.6, cy + R + 2.6, 0], [-0.6, cy + R + 5, 0], 0.11, brass); beam(K, [-0.6, cy + R + 4.9, 0], [-0.1, cy + R + 4.9, 0], 0.12, brass); beam(K, [-1.6, cy + R + 2.6, 0.2], [-1.6, cy + R + 4.2, 0.2], 0.08, iron);
    this.label('NETTIE', xf(-1.2, cy + R + 1.2, 1.09), 2.7, 0.75, 0xf3eee0); this.label('NETTIE', xf(-1.2, cy + R + 1.2, -1.09, 0, Math.PI), 2.7, 0.75, 0xf3eee0);
    // Inside: bulkhead, bunks, pipes, lamps that somehow still work.
    K.push(xf(-9, 0, 2.6, 0, Math.PI / 2)); wall(K, 5.2, 4.4, 0.12, [[2, 3.2, 0, 2.3]], { ...o, color: 0xd8cfae }); K.pop();
    for (const s of [1, -1]) { beam(K, [-14, 3.9, s * 1.7], [12, 3.9, s * 1.7], 0.07, brass); K.add(box(2, 0.12, 0.8), xf(-12.2, 0.7, s * 1.95), { ...timber, solid: true }); K.add(box(2, 0.12, 0.8), xf(-12.2, 1.7, s * 2.15), timber); }
    for (const x of [-12, -6.4, 4, 9]) K.add(rbox(0.5, 0.12, 0.22, 0.04), xf(x, cy + R - 0.35, 0), { color: 0xffd9a0, glow: 0.6 });
    K.add(cyl(0.3, 0.3, 3.6, 12), xf(6, 0.5, 1.7, 0, 0, Math.PI / 2), { ...o, color: C.teal }); K.add(dome(0.3, 12, 6), xf(7.8, 0.5, 1.7, 0, 0, -Math.PI / 2), { ...o, color: C.red, solid: false });
    this.local(-13.2, 0.05, 0, 1.57, 'chest'); this.local(8.6, 0.05, -1, 0, 'spot'); this.local(-6.4, 0.05, 1, 0, 'spot'); this.local(2.4, 0.05, 5.4, 0, 'spot'); this.local(4, 0.05, -6, 2, 'chest');
    K.pop();
    T.stampBox(S.x, S.z, 16, 2.6, 0.5, 0.5, 1.8);
    for (const [a, b, s] of [[-4, 11, 2.4], [12, -9, 2], [16, 6, 1.7], [-13, -12, 2.6]]) this.rock(S.x + a, S.z + b, s);
  }

  pier() {
    const { K, T, r } = this, Q = P.pier, z = Q.z, base = T.height(Q.x - 14, z), H = base + 5.8, x0 = 92, x1 = 141;
    K.into('pier');
    const deck = { ...timber, color: 0x9a7a5a, solid: true };
    K.add(box(x1 - x0, 0.22, 4.8), xf((x0 + x1) / 2, H - 0.11, z), { ...deck, uv: [2, 1] });
    for (let x = x0; x < x1; x += 0.52) K.add(box(0.44, 0.08, 5), xf(x + 0.25, H + 0.02 + r.range(-0.012, 0.012), z, 0, r.range(-0.012, 0.012), 0), { ...timber, color: r.pick([0x9a7a5a, 0x8d6d4e, 0xa88a68]), uv: [0.5, 2.4] });
    for (let x = x0 + 1; x <= x1; x += 6) for (const s of [1, -1]) { const g = T.height(x, z + s * 2.2) - 0.8; beam(K, [x, g, z + s * 2.35], [x, H + 1.15, z + s * 2.2], 0.23, { ...timber, color: C.dark, solid: true }, 0.2, 9); if (s > 0) { beam(K, [x, g + 1.6, z + 2.2], [x, H - 0.5, z - 2.2], 0.09, { ...timber, color: C.dark }); beam(K, [x, g + 1.6, z - 2.2], [x, H - 0.5, z + 2.2], 0.09, { ...timber, color: C.dark }); } T.stamp(x, z + s * 2.3, 0.35, 0.55); if (x < x1 - 6) rope(K, [x, H + 0.95, z + s * 2.2], [x + 6, H + 0.95, z + s * 2.2], 0.28, 0.035); }
    // Gangway down to the sand.
    const ex = 75.5, ey = T.height(ex, z) - 0.05, run = x0 - ex, rise = H - ey, a = Math.atan2(rise, run), L = Math.hypot(run, rise) + 0.3;
    K.add(box(L, 0.18, 2.8), xf((ex + x0) / 2, (ey + H) / 2 - 0.08, z, 0, 0, a), { ...deck, uv: [1, 3] });
    for (let i = 1; i < 30; i++) K.add(box(0.07, 0.06, 2.6), xf(ex + (run * i) / 30, ey + (rise * i) / 30 + 0.04, z, 0, 0, a), timber);
    for (const f of [0.35, 0.7]) for (const s of [1, -1]) { const x = ex + run * f, y = ey + rise * f; beam(K, [x, T.height(x, z) - 0.5, z + s * 1.3], [x, y, z + s * 1.3], 0.15, { ...timber, color: C.dark, solid: true }); }
    // Net loft at the far end.
    K.push(xf(127, H + 0.06, z)); const wo = { ...timber, color: 0x5f8f92, uv: [1, 4] };
    K.push(xf(-3, 0, 2.1)); wall(K, 6, 2.7, 0.14, [[3.8, 5, 0.9, 1.9]], wo); K.pop(); K.push(xf(-3, 0, -2.1)); wall(K, 6, 2.7, 0.14, [[1.2, 2.4, 0.9, 1.9]], wo); K.pop();
    K.push(xf(-3, 0, 2.1, 0, Math.PI / 2)); wall(K, 4.2, 2.7, 0.14, [[1.4, 2.8, 0, 2.2]], wo); frame(K, 1.4, 2.8, 0, 2.2, 0.14); K.pop(); K.push(xf(3, 0, 2.1, 0, Math.PI / 2)); wall(K, 4.2, 2.7, 0.14, [[1.4, 2.8, 0, 2.2]], wo); K.pop();
    for (const s of [1, -1]) K.add(box(7, 0.13, 2.9), xf(0, 3.25, s * 1.2, s * 0.46), { color: 0x4c6573, look: LOOK.tiles, uv: [16, 7], solid: true, surf: SURF.wood }); K.pop();
    this.label('PIERS END', xf(124, H + 2.45, z + 0, 0, -Math.PI / 2), 2.6, 0.5, 0xf3eee0);
    crate(this, 98, H + 0.05, z - 1.6, 1, 0.2); crate(this, 99.2, H + 0.05, z - 1.7, 0.8, 0.7); crate(this, 113, H + 0.05, z + 1.6, 1.1, 0); crate(this, 113.1, H + 1.15, z + 1.6, 0.8, 0.4); barrel(this, 106, H + 0.05, z - 1.8, C.red); barrel(this, 106.8, H + 0.05, z - 1.9, C.yellow);
    beam(K, [118, H, z - 1.8], [118, H + 6, z - 1.8], 0.2, { color: C.red, look: LOOK.paint, solid: true, surf: SURF.metal }, 0.15); beam(K, [118, H + 5.4, z - 1.8], [118, H + 6.6, z - 6.8], 0.14, { color: C.red, look: LOOK.paint }, 0.08); rope(K, [118, H + 6.5, z - 6.7], [118, T.height(118, z - 6.7) + 1.4, z - 6.7], 0, 0.03);
    this.bunting([118, H + 5.9, z - 1.8], [x0 + 1, H + 1.1, z - 2.2], 1.6, 17); this.bunting([118, H + 5.9, z - 1.8], [139, H + 1.1, z - 2.2], 1.2, 14);
    rowboat(this, 100, T.height(100, 30), 30, 0.5, C.blue, 0.3); rowboat(this, 88, T.height(88, 9), 9, 2.2, C.yellow, -0.35); rowboat(this, 116, T.height(116, z + 1) + 0.1, z + 1, 1.2, C.white, 0.15); buoy(this, 96, 38, C.red, 1.2); buoy(this, 122, 34, C.yellow, 1); buoy(this, 84, 28, C.teal, 0.8);
    this.chest(127.6, z, -1.57, H + 0.08); this.chest(134.6, z, -1.57, H + 0.08); this.chest(104, z + 0.4, 0.6); this.chest(113.5, z - 7.4, 2); for (const [x, q, y] of [[110, 0.5, H], [96, 1, H], [121, 1.4, H], [94, -6, 0], [106, 7, 0], [88, 0, 0], [101, 13, 0]]) this.spot(x, z + q, y ? y + 0.08 : undefined);
  }

  steps() {
    const { K, T, r } = this, S = P.steps, y = T.height(S.x, S.z) - 0.5, o = { color: C.stone, look: LOOK.rock, rough: 0.85, solid: true, surf: SURF.rock };
    K.into('steps').push(xf(S.x, y, S.z, 0, 0.35));
    for (let i = 0; i < 4; i++) K.add(rbox(17 - i * 1.3, 0.42, 13 - i * 1.3, 0.05), xf(0, 0.42 * (i + 0.5), 0), o);
    const top = 1.68, col = (x, z, h, cap = true) => { K.add(lathe([[0.66, 0], [0.66, 0.2], [0.52, 0.34], [0.5, 0.4], [0.43, h]], 14), xf(x, top, z), o); for (let i = 0; i < 9; i++) K.add(cyl(0.055, 0.05, h - 0.5, 5), xf(x + Math.cos((i / 9) * TAU) * 0.47, top + h / 2 + 0.2, z + Math.sin((i / 9) * TAU) * 0.47), { ...o, solid: false }); if (cap) { K.add(cyl(0.45, 0.72, 0.4, 14), xf(x, top + h + 0.2, z), o); K.add(rbox(1.6, 0.3, 1.6, 0.04), xf(x, top + h + 0.5, z), o); } };
    const xs = [-5.2, -1.75, 1.75, 5.2]; for (const x of xs) { col(x, -3.6, x > 4 ? 2.4 : 5.2, x < 4); col(x, 3.6, x < -4 ? 3.1 : x > 1 && x < 2 ? 1.4 : 5.2, !(x < -4 || (x > 1 && x < 2))); }
    K.add(rbox(8.5, 0.75, 1.25, 0.05), xf(-1.75, top + 6.2, -3.6), o); K.add(rbox(4.2, 0.6, 1.2, 0.05), xf(-0.2, top + 0.3, 1.1, 0, 0.5, 0), o);
    for (const [x, z, a] of [[8.8, 5.5, 0.6], [10.4, 3.4, 1.1], [7, 8.4, 0.2]]) K.add(cyl(0.47, 0.45, 1.7, 14), xf(x, 0.95, z, Math.PI / 2, a), o);
    this.local(-3.6, top, 0.2, 0.4, 'chest'); this.local(3.5, top, -1.5, 0, 'spot'); this.local(4.6, top, 1.6, 0, 'spot'); this.local(-9.6, 0.6, 4, 0, 'spot'); this.local(10.4, 0.6, -5, 2, 'chest');
    K.pop(); T.stampBox(S.x, S.z, 8.5, 6.5, 0.35, 0.5, 1.6);
  }

  vent(x, z, power) {
    const { K, T, r } = this, y = T.height(x, z);
    this.vents.push({ x, y, z, power, r: 1.15 });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + r() * 0.3, s = r.range(0.45, 0.8), px = x + Math.cos(a) * 1.7, pz = z + Math.sin(a) * 1.7; K.add(boulder(T.noise, i + 3, 1, 0.3, 0.6), xf(px, T.height(px, pz) + 0.02, pz, 0, r() * 6, 0, s, s * 0.7, s), { color: 0x8b8a86, look: LOOK.rock, solid: i % 3 !== 0, surf: SURF.rock }); }
    T.stamp(x, z, 1.7, 0.45);
  }

  rock(x, z, s, color = C.rock, tall = 1) {
    const { K, T, r } = this; this.shapes ||= Array.from({ length: 9 }, (_, i) => boulder(T.noise, i * 3 + 1, 2, 0.42, 0.72));
    K.add(this.shapes[r.int(0, 8)], xf(x, T.height(x, z) + s * 0.16 * tall, z, r.range(-0.2, 0.2), r() * TAU, r.range(-0.2, 0.2), s, s * tall * r.range(0.8, 1.15), s * r.range(0.8, 1.15)), { color, look: LOOK.rock, rough: 0.85, solid: true, surf: SURF.rock });
    T.stamp(x, z, s * 0.95, 0.6, 1.45);
  }

  // Landmarks on the way from one place to another.
  between() {
    const { K, T, r } = this;
    K.into('mid');
    // The great anchor.
    const ax = -34, az = 10, ay = T.height(ax, az) - 0.7, o = { color: 0x6c5a52, look: LOOK.paint, rough: 0.7, metal: 0.3, solid: true, surf: SURF.metal };
    K.push(xf(ax, ay, az, 0.32, 0.9, 0.42));
    beam(K, [0, 0.4, 0], [0, 9.2, 0], 0.46, o, 0.34, 10); beam(K, [0, 8, -3], [0, 8, 3], 0.24, o, 0.2, 9); K.add(ring(0.85, 0.17, 20, 8), xf(0, 10, 0, 0, 0.4), o);
    K.add(tube([[-4, 3.2, 0], [-3, 1.1, 0], [0, 0.2, 0], [3, 1.1, 0], [4, 3.2, 0]], 0.42, 20, 9), null, o);
    for (const s of [1, -1]) K.add(profile([[-1, -0.9], [1, -0.9], [0, 1.4]], 0.32, 0.08), xf(s * 3.9, 2.9, 0, 0, 0, s * -0.5), o);
    K.pop();
    for (let i = 0; i < 13; i++) { const t = i / 12, x = ax + 4 + i * 1.12, z = az + 5 + Math.sin(i * 0.6) * 1.6; K.add(ring(0.52, 0.14, 14, 7), xf(x, T.height(x, z) + 0.12, z, i % 2 ? 0.2 : 1.35, 0.4 + t, 0, 1.25, 0.85, 1), o); }
    T.stamp(ax, az, 3.4, 0.5); this.chest(ax + 3.4, az - 2.6, 1); this.spot(ax - 4, az + 3);
    // Sea stacks.
    for (const [x, z, s, n] of [[46, -16, 5.2, 3], [-48, -2, 4.2, 2], [-22, -72, 5.6, 3], [116, -62, 6, 3], [-106, 74, 5.6, 3], [30, 116, 5, 3], [-104, -90, 6, 3], [98, 88, 5.4, 3], [36, -108, 4.6, 2], [-126, 28, 5, 3], [-36, 112, 4.6, 2], [68, 24, 4, 2]]) {
      let y = T.height(x, z) - 1, w = s;
      for (let i = 0; i < n; i++) { K.add(boulder(T.noise, Math.floor(r() * 80), 3, 0.38, 1), xf(x + r.range(-0.6, 0.6), y + w * 0.75, z + r.range(-0.6, 0.6), r.range(-0.15, 0.15), r() * 6, r.range(-0.15, 0.15), w, w * 1.15, w * 0.94), { color: 0x857b78, look: LOOK.rock, rough: 0.88, solid: true, surf: SURF.rock }); y += w * 1.15; w *= 0.76; }
      T.stamp(x, z, s * 0.95, 0.65, 1.4); this.spot(x + s + 1.6, z + 1);
    }
    // Ways across the gully.
    for (const [x, z, yaw, L] of [[-68, -27, 1.35, 26], [2, -50, 1.45, 25], [70, -77, 1.1, 26]]) {
      const c = Math.cos(yaw), s = Math.sin(yaw), ax2 = x - (c * L) / 2, az2 = z + (s * L) / 2, bx = x + (c * L) / 2, bz = z - (s * L) / 2, ya = T.height(ax2, az2) + 0.05, yb = T.height(bx, bz) + 0.05;
      K.push(new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(ax2 - bx, ya - yb, az2 - bz), new THREE.Vector3(0, 1, 0)).setPosition(x, (ya + yb) / 2, z));
      K.add(box(2.3, 0.18, L), null, { ...timber, solid: true, uv: [2, 1] });
      for (let i = 0; i < L * 1.7; i++) K.add(box(2.5, 0.07, 0.48), xf(0, 0.1, -L / 2 + (i + 0.5) / 1.7, 0, r.range(-0.03, 0.03)), { ...timber, color: r.pick([0x9a7a5a, 0x8d6d4e, 0x7c6148]), uv: [2.5, 0.5] });
      for (const q of [1, -1]) for (const e of [-0.46, -0.15, 0.15, 0.46]) beam(K, [q * 1.2, -3, e * L], [q * 1.2, 0.95, e * L], 0.09, { ...timber, color: C.dark }); K.pop();
      for (const q of [1, -1]) { const ox = s * q * 1.2, oz = c * q * 1.2; rope(K, [ax2 + ox, ya + 0.9, az2 + oz], [bx + ox, yb + 0.9, bz + oz], 0.3, 0.03); }
      this.spot(x, z, (ya + yb) / 2 + 0.15);
    }
    for (const [x, z, p] of VENTS) this.vent(x, z, p);
    for (const [x, z, c, s] of [[24, 34, C.red, 1.3], [-14, 62, C.yellow, 1.2], [52, -34, C.teal, 1.4], [-40, -34, C.red, 1.2], [-86, 84, C.yellow, 1.3], [118, -18, C.red, 1.3], [16, -26, C.yellow, 1.1], [-62, 2, C.teal, 1.2], [76, 100, C.red, 1.2], [-44, -112, C.yellow, 1.3]]) buoy(this, x, z, c, s);
    for (const [x, z, yaw, c, op] of [[-20, 24, 0.6, C.orange, 2], [34, -40, 1.9, C.blue, 0], [104, -88, 0.4, C.red, 1], [-84, -98, 2.4, C.yellow, 0], [48, 98, 1.1, C.teal, 1], [-124, 52, 0.3, C.white, 0], [60, -4, 2.8, C.red, 1]]) { container(this, x, T.height(x, z) - 0.4, z, yaw, c, { open: op, roll: r.range(-0.12, 0.12), pitch: r.range(-0.08, 0.08), name: r.pick(['OONA LINE', 'TIDEWAY', 'KETTLE & CO']) }); if (op) this.chest(x, z, yaw + 1.57, T.height(x, z) - 0.2); else this.spot(x + 3.4, z + 2.2); }
    // A bronze diver, waist deep, still pointing at the horizon.
    { const x = -10, z = 30, y = T.height(x, z), b = { color: 0x5f8f80, look: LOOK.rock, rough: 0.55, metal: 0.35, solid: true, surf: SURF.metal }; K.push(xf(x, y - 0.6, z, 0.1, 2.5, 0.12)); K.add(cyl(1.25, 1.05, 3.2, 14), xf(0, 1.4, 0), b); K.add(ball(1.12, 18, 14), xf(0, 4, 0), b); K.add(ring(0.62, 0.14, 18, 8), xf(0, 4.05, 0.92), b); K.add(ball(0.5, 12, 10), xf(0, 4.05, 0.74), { color: 0x10201f, look: LOOK.glass }); K.add(ring(1.02, 0.2, 20, 8), xf(0, 3.05, 0, Math.PI / 2), b); beam(K, [1, 2.7, 0], [2.6, 3.7, 1.2], 0.36, b, 0.3); beam(K, [2.6, 3.7, 1.2], [4.1, 4.8, 2.6], 0.3, b, 0.24); beam(K, [-1, 2.7, 0], [-1.7, 1.2, 0.5], 0.36, b, 0.3); K.pop(); T.stamp(x, z, 1.6, 0.6); this.chest(x + 3, z + 1.4, 2); }
  }

  scatter() {
    const { T, r, K } = this, used = [];
    K.into('rocks0');
    const free = (x, z, m) => !VENTS.some((v) => hyp(v[0] - x, v[1] - z) < 4 + m) && !PLACES.some((p) => hyp(x - p.x, z - p.z) < (p.flat ? p.flat * 0.97 : p.r) + m) && !this.vents.some((v) => hyp(v.x - x, v.z - z) < 5 + m) && !this.chests.some((c) => hyp(c.x - x, c.z - z) < 2.2 + m) && !used.some((u) => hyp(u[0] - x, u[1] - z) < u[2] + m);
    let n = 0;
    for (let t = 0; t < 4000 && n < 210; t++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 150, x = Math.cos(a) * d, z = Math.sin(a) * d, s = r() < 0.22 ? r.range(1.8, 3.4) : r.range(0.45, 1.6);
      if (!free(x, z, s + 1.2)) continue;
      K.into('rocks' + ((x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)));
      used.push([x, z, s + (s > 1.7 ? 4 : 1.5)]); this.rock(x, z, s, r.pick([C.rock, 0x857b78, 0x6b6468])); n++;
      if (s > 1.7) { for (let i = 0; i < r.int(1, 3); i++) { const b = r() * TAU, q = s * r.range(1.1, 1.6); this.rock(x + Math.cos(b) * q, z + Math.sin(b) * q, s * r.range(0.25, 0.5)); } if (r() < 0.22) this.spot(x + s + 0.9, z + 0.6); }
    }
    // Stray corals, posts and barrels so the flats never feel empty.
    const pal = [C.pink, C.coralO, C.violet, C.sun, C.sea];
    for (let t = 0, i = 0; t < 2000 && i < 64; t++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 146, x = Math.cos(a) * d, z = Math.sin(a) * d; if (!free(x, z, 1.2)) continue; i++;
      K.into('rocks' + ((x > 0 ? 1 : 0) + (z > 0 ? 2 : 0))); used.push([x, z, 1.5]); const k = r();
      if (k < 0.24) brainCoral(this, x, z, r.range(0.6, 1.3), r.pick(pal)); else if (k < 0.5) staghorn(this, x, z, r.range(0.7, 1.5), r.pick(pal)); else if (k < 0.66) tubeSponge(this, x, z, r.range(0.7, 1.2), r.pick(pal)); else if (k < 0.78) fanCoral(this, x, z, r.range(0.7, 1.2), r.pick(pal)); else if (k < 0.9) { const y = T.height(x, z); for (let j = 0; j < 4; j++) { const px = x + j * 1.7, pz = z + Math.sin(j) * 0.4, h = r.range(0.7, 2.6); beam(K, [px, T.height(px, pz) - 0.4, pz], [px + r.range(-0.2, 0.2), y + h, pz], 0.16, { ...timber, color: C.dark, solid: true }, 0.12); } } else barrel(this, x, T.height(x, z) - 0.05, z, r.pick([C.red, C.blue, C.yellow]), r() < 0.6, r() * 6);
    }
    // Weed thick round the pools, thin elsewhere.
    for (const p of T.pools) for (let i = 0; i < 16; i++) { const a = r() * TAU, d = p.r * r.range(0.85, 1.5), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; this.tufts.push({ x, z, y: T.height(x, z), s: r.range(0.5, 1.2), yaw: r() * TAU, k: r() }); }
    for (let i = 0; i < 1100; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 148, x = Math.cos(a) * d, z = Math.sin(a) * d; if (T.sample(x, z, 3) < 90 || T.isPool(x, z)) continue; this.tufts.push({ x, z, y: T.height(x, z), s: r.range(0.45, 1.1), yaw: r() * TAU, k: r() }); }
    for (let i = 0; i < 5; i++) { const q = P.kelp; for (let j = 0; j < 60; j++) { const a = r() * TAU, d = Math.sqrt(r()) * 31, x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d; this.tufts.push({ x, z, y: T.height(x, z), s: r.range(0.8, 1.6), yaw: r() * TAU, k: r() }); } }
    // A few more places to find things out on the open sand.
    for (let i = 0, t = 0; i < 26 && t < 900; t++) { const a = r() * TAU, d = Math.sqrt(r()) * 128, x = Math.cos(a) * d, z = Math.sin(a) * d; if (!free(x, z, 1)) continue; used.push([x, z, 6]); this.spot(x, z); i++; }
    void distToLine; void smooth;
  }
}
