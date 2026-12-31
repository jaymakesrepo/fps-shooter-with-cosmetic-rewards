// What is worth drawing. In the picture itself: whatever can be seen. In the shadows: whatever throws one where it can be seen.
// The rest of the bay, which is most of it, is left out, and the picture stays the same.
import * as THREE from 'three';
import { SUN } from './materials.js';

const F = new THREE.Frustum(), M = new THREE.Matrix4(), B = new THREE.Box3(), C = new THREE.Vector3(), AHEAD = new THREE.Vector3(), EYE = new THREE.Vector3();
const SOFT = 0.6;   // how far the soft edge of a shadow goes past the thing itself, at most
// sun: whose shadows. They come in two maps, one for close by and one for further off. low: the lowest ground there is. off: draw everything, for the tests.
export const sight = { sun: null, low: 0, off: false };
let on = false, first = true, whole = 1, asked = false, split = 0, fade = 0, end = 0;

// How far along the light something that reaches this high can throw its shadow.
export const fall = (top) => Math.max(0, top - sight.low) / SUN.y;

// Where you are looking from: once for every picture, before anything is put in it.
// The first picture takes everything, so that nothing has to be fetched in the middle of a dive.
// So does the first one of a dive, which nobody sees because the screen is still dark: whatever anybody may come to hold, once you ask for it.
export const bring = () => { asked = true; }, opening = () => first;
export function look(cam) {
  first = whole > 0 || asked; asked = false; on = !sight.off && whole-- <= 0; if (!on) return;
  F.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); cam.getWorldDirection(AHEAD); EYE.setFromMatrixPosition(cam.matrixWorld);
  const n = cam.near; end = Math.max(n, Math.min(sight.sun.shadow.camera.far, cam.far)); split = ((n + end) / 2 + n * Math.sqrt(end / n)) / 2; fade = split - 0.1 * (split - n);   // where one map gives way to the other, as in SunLightShadow.js
}

// r: how far it goes out from its middle. len: how far its shadow can go along the light.
// 1: it can be seen. 2: its shadow can fall where you see it close by. 4: the same, further off.
function where(x, y, z, r, len) {
  let seen = 1; const q = r + SOFT;
  for (const { normal: n, constant: c } of F.planes) { const at = n.x * x + n.y * y + n.z * z + c; if (at < -r) { seen = 0; if (at + Math.max(0, -n.dot(SUN)) * len < -q) return 0; } }
  const d = (x - EYE.x) * AHEAD.x + (y - EYE.y) * AHEAD.y + (z - EYE.z) * AHEAD.z, e = d - AHEAD.dot(SUN) * len, lo = Math.min(d, e) - q, hi = Math.max(d, e) + q;
  return seen + (lo < split ? 2 : 0) + (lo < end && hi > fade ? 4 : 0);
}
export const seen = (x, y, z, r) => !on || (where(x, y, z, r, 0) & 1) > 0;

// ---- many copies of one thing ------------------------------------------------------------------
// They are put down in three rounds: first those whose shadow can fall close by, then the rest of those you can see, then those that only throw a shadow far off.
// Everything drawn from them starts at the front and stops after the last one it needs.
export const GONE = 3, round = (x, y, z, r, len = fall(y + r)) => { if (!on) return 0; const k = where(x, y, z, r, len); return k & 2 ? 0 : k & 1 ? 1 : k ? 2 : GONE; };
export function crowd(m) {
  m.upTo = [0, 0, 0]; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.onBeforeShadow = (r, o, cam, light) => { m.count = m.upTo[light === sight.sun?.shadow.getCamera(0) ? 0 : 2]; }; m.onAfterShadow = () => { m.count = m.upTo[1]; }; return m;
}
// Copies of things that move, laid out one by one and then put down together. a, b: their two colours, for things that have them.
export class Layout {
  constructor() { this.n = 0; this.m = []; this.k = []; this.at = new Float32Array(16 * 256); this.hue = new Float32Array(6 * 256); }
  add(m, mat, k, a = null, b = a) {
    if (k === GONE) return; const i = this.n++; if (i * 16 >= this.at.length) for (const key of ['at', 'hue']) { const more = new Float32Array(this[key].length * 2); more.set(this[key]); this[key] = more; }
    this.m[i] = m; this.k[i] = k; mat.toArray(this.at, i * 16); if (a) for (let c = 0; c < 3; c++) { this.hue[i * 6 + c] = a[c]; this.hue[i * 6 + 3 + c] = b[c]; }
  }
  settle(all) {
    for (const m of all) m.count = 0;
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < this.n; i++) {
        if (this.k[i] !== k) continue; const m = this.m[i], j = m.count, P = m.instanceMatrix.array, { iTintA: A, iTintB: T } = m.geometry.attributes; if (j * 16 >= P.length) continue; m.count++;
        for (let c = 0; c < 16; c++) P[j * 16 + c] = this.at[i * 16 + c]; if (A) for (let c = 0; c < 3; c++) { A.array[j * 3 + c] = this.hue[i * 6 + c]; T.array[j * 3 + c] = this.hue[i * 6 + 3 + c]; }
      }
      for (const m of all) m.upTo[k] = m.count;
    }
    // In such a picture, things that nobody has or holds yet are there as well, but shrunk to nothing, so that they are sent with the rest.
    this.n = 0; for (const m of all) { if (first && !m.count) { m.instanceMatrix.array.fill(0, 0, 16); m.count = 1; m.upTo.fill(1); } m.visible = m.count > 0; m.count = m.upTo[1]; if (!m.visible) continue; m.instanceMatrix.needsUpdate = true; const { iTintA: A, iTintB: T } = m.geometry.attributes; if (A) A.needsUpdate = T.needsUpdate = true; }
  }
}
// Things that stand still in great numbers. Everyone's place and colour is kept, and those that are needed go to the front. sway: how far they move about.
const fields = [];
export function field(m, sway = 0) {
  const n = m.count, place = m.instanceMatrix.array.slice(), hue = m.instanceColor?.array.slice(), was = new Uint8Array(n), ball = []; crowd(m).upTo.fill(n); if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
  for (let i = 0; i < n; i++) { B.copy(m.geometry.boundingBox).applyMatrix4(M.fromArray(place, i * 16)); B.getCenter(C); ball.push([C.x, C.y, C.z, B.min.distanceTo(B.max) / 2 + sway, fall(B.max.y)]); }
  fields.push(() => {
    let same = true; for (let i = 0; i < n; i++) { const b = ball[i], k = round(b[0], b[1], b[2], b[3], b[4]); if (k !== was[i]) { was[i] = k; same = false; } } if (same) return;
    let j = 0; const P = m.instanceMatrix.array, H = m.instanceColor?.array; for (let k = 0; k < 3; k++) { for (let i = 0; i < n; i++) if (was[i] === k) { for (let c = 0; c < 16; c++) P[j * 16 + c] = place[i * 16 + c]; if (H) for (let c = 0; c < 3; c++) H[j * 3 + c] = hue[i * 3 + c]; j++; } m.upTo[k] = j; }
    m.count = m.upTo[1]; m.instanceMatrix.needsUpdate = true; if (H) m.instanceColor.needsUpdate = true;
  }); return m;
}
export const tend = () => { for (const f of fields) f(); };

// ---- one of a kind ----------------------------------------------------------------------------------
// Drawn into a map of shadows only if its own can fall where you see that map. ball: the part that throws it. top: how high that reaches, if it stays where it is.
export function spare(m, ball = m.boundingSphere, top = null) {
  m.intersectsFrustum = (f) => {
    if (!on && !sight.off) return true; if (!f.intersectsObject(m)) return false; const s = on && sight.sun.shadow, k = !s ? 0 : f === s.getFrustum(0) ? 2 : f === s.getFrustum(1) ? 4 : 0;
    if (!k) return true; const { center: c, radius: r } = ball; return (where(c.x, c.y, c.z, r, fall(top ?? c.y + r)) & k) > 0;
  }; return m;
}
// The smallest box round these corners, and a ball round the middle of it.
function hold(g, l) { const p = g.attributes.position, b = new THREE.Box3(); for (const i of l) b.expandByPoint(C.fromBufferAttribute(p, i)); const s = new THREE.Sphere(b.getCenter(new THREE.Vector3())); let r = 0; for (const i of l) r = Math.max(r, C.fromBufferAttribute(p, i).distanceToSquared(s.center)); s.radius = Math.sqrt(r); return [b, s]; }
// Something that never moves. If it is made to be seen from one side, a map of shadows takes only what is turned away from the light. Here that is always the same part, so no more than that is sent.
const E1 = new THREE.Vector3(), E2 = new THREE.Vector3();
export function still(m) {
  const g = m.geometry, p = g.attributes.position, all = g.index, ix = all.array, both = m.material.side === THREE.DoubleSide, l = both ? ix : [];
  if (!both) for (let i = 0; i < ix.length; i += 3) { C.fromBufferAttribute(p, ix[i]); E1.fromBufferAttribute(p, ix[i + 1]).sub(C); E2.fromBufferAttribute(p, ix[i + 2]).sub(C); E1.cross(E2); if (E1.dot(SUN) < 1e-3 * E1.length()) l.push(ix[i], ix[i + 1], ix[i + 2]); }
  m.castShadow = l.length > 0; if (!m.castShadow) return spare(m);
  const [box, ball] = hold(g, l); if (!both) { const dark = new THREE.BufferAttribute(new ix.constructor(l), 1); m.onBeforeShadow = () => { if (!sight.off) g.index = dark; }; m.onAfterShadow = () => { g.index = all; }; }
  return spare(m, ball, box.max.y);
}
// A mesh that goes all over the bay, cut into squares of the map so that the far ones can be left out. They share its points.
export function squares(g, side) {
  const p = g.attributes.position, ix = g.index.array, by = new Map();
  for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]], k = `${Math.floor((p.getX(a) + p.getX(b) + p.getX(c)) / 3 / side)},${Math.floor((p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3 / side)}`; if (!by.has(k)) by.set(k, []); by.get(k).push(a, b, c); }
  return [...by.values()].map((l) => { const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(new THREE.BufferAttribute(new ix.constructor(l), 1)); [o.boundingBox, o.boundingSphere] = hold(o, l); return o; });
}
