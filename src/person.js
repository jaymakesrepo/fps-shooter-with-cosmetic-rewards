// A person in the game: one skin on its own bones, posed like the brass divers,
// with hair and cloth that swing behind the body and eyes that blink.
import * as THREE from 'three';
import { person, steps } from './cast.js';
import { material } from './materials.js';
import { BONE, LEAD } from './people.js';
import { spare } from './sight.js';
import { clamp } from './util.js';

const V = () => new THREE.Vector3(), A = new THREE.Matrix4(), B = new THREE.Matrix4(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = V(), T = V(), D = V(), E = V(), O = V(), ONE = new THREE.Vector3(1, 1, 1);
// Each is built once for each fineness, and shared by everybody who draws it.
const made = new Map(), begun = new Map(), key = (id, fine) => `${id}*${fine}`, keep = (k, s) => { s.inv = s.R.map((m) => m.clone().invert()); s.geometry.computeBoundingBox(); { const { min, max } = s.geometry.boundingBox, k = s.P.small || 1; s.tall = max.y * k; s.wide = Math.max(-min.x, max.x) * 2 * k; } made.set(k, s); return s; };
export const shape = (id, fine) => made.get(key(id, fine)) || keep(key(id, fine), person(id, fine));
// The same a step at a time, for when nothing may stop and wait for it. Gives nothing back until it is done.
export function bit(id, fine) { const k = key(id, fine); if (made.has(k)) return made.get(k); if (!begun.has(k)) begun.set(k, steps(id, fine)); const r = begun.get(k).next(); if (!r.done) return null; begun.delete(k); return keep(k, r.value); }
export const forget = (id, fine) => { const k = key(id, fine); made.get(k)?.geometry.dispose(); made.delete(k); begun.delete(k); };
// Bones that turn half as far as another: [bone, what it hangs from, what it follows].
const HALF = [[BONE.sho0, BONE.chest, BONE.uarm0], [BONE.sho1, BONE.chest, BONE.uarm1], [BONE.but0, BONE.hips, BONE.thigh0], [BONE.but1, BONE.hips, BONE.thigh1]];
// The bones go to the graphics chip as a small picture. There are a few, used in turn: written into while the chip still draws from it, one of them would stop an iPad until it had finished.
const TURNS = 4;
const LEGS = [[BONE.thigh0, BONE.shin0, 'thigh'], [BONE.thigh1, BONE.shin1, 'thigh'], [BONE.shin0, BONE.foot0, 'shin'], [BONE.shin1, BONE.foot1, 'shin']];

export class Person {
  constructor(parent, id, fine) {
    const s = shape(id, fine), n = LEAD + s.chains.reduce((k, c) => k + c.pts.length - 1, 0), size = Math.max(4, Math.ceil(Math.sqrt(n * 4) / 4) * 4), tex = (this.tex = Array.from({ length: TURNS }, () => { const t = new THREE.DataTexture(new Float32Array(size * size * 4), size, size, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }));
    this.id = id; this.s = s; this.P = s.P; this.turn = 0; this.w = Array.from({ length: LEAD }, () => new THREE.Matrix4()); this.at = null; this.blink = 1 + Math.random() * 3; this.shut = 0;
    this.chains = s.chains.map((c) => ({ ...c, pts: c.pts.map((p) => new THREE.Vector3(...p)), way: c.out && new THREE.Vector3(...c.out), f: V(), d: c.pts.map(V), p: c.pts.map(V), q: c.pts.map(V), len: c.pts.map((p, i) => (i ? Math.hypot(p[0] - c.pts[i - 1][0], p[1] - c.pts[i - 1][1], p[2] - c.pts[i - 1][2]) : 0)) }));
    // Cloth is strings side by side, each holding its neighbour's hand: [one, the next, how far apart they hang at each step down].
    this.cloth = this.chains.flatMap((c) => (c.next === undefined ? [] : [[c, this.chains[c.next], c.pts.map((p, i) => p.distanceTo(this.chains[c.next].pts[i]))]]));
    const m = (this.mesh = new THREE.SkinnedMesh(s.geometry, material('person'))); m.bindMode = 'detached'; m.skeleton = { bones: [], boneTexture: tex[0], update() {}, dispose() { for (const x of tex) x.dispose(); } }; m.boundingSphere = new THREE.Sphere(V(), 1.7); m.castShadow = m.receiveShadow = true; m.visible = false; parent.add(spare(m)); this.parent = parent; this.used = false;
  }
  free() { this.parent.remove(this.mesh); this.mesh.skeleton.dispose(); }
  set(bone, m) { this.w[bone].copy(m); }
  // The same person cut closer, one step each time this is called until they are.
  sharpen() { if (this.close) return; const s = bit(this.id, 1); if (s) { this.close = true; this.mesh.geometry = s.geometry; } }

  // Once every bone is in its place: the rest of the body follows. eyes: how far shut, 0 to 1.
  finish(dt, eyes = 0) {
    const { w, s } = this, h = w[BONE.hips].elements, sphere = this.mesh.boundingSphere, tex = this.tex[(this.turn = (this.turn + 1) % TURNS)], data = (this.data = tex.image.data); tex.needsUpdate = true; this.mesh.skeleton.boneTexture = tex;
    for (const [i, a, b] of HALF) { T.setFromMatrixPosition(w[b]); Q.setFromRotationMatrix(M.extractRotation(B.multiplyMatrices(w[a], M.multiplyMatrices(s.inv[a], s.R[i])))); Q2.setFromRotationMatrix(M.extractRotation(w[b])); w[i].compose(T, Q.slerp(Q2, 0.5), ONE); }
    this.blink -= dt; if (this.blink < 0) this.blink = 1.6 + Math.random() * 4.2; const lid = Math.max(eyes, this.blink < 0.17 ? Math.sin((this.blink / 0.17) * Math.PI) : 0); this.shut += (lid - this.shut) * Math.min(1, dt * 40);
    w[BONE.lids].multiplyMatrices(w[BONE.head], (s.flat ? M.makeScale(1, Math.max(0.07, 1 - this.shut), 1) : M.makeRotationX(-s.close * this.shut)).setPosition(0, this.P.eye[0], this.P.eye[1]));   // eyes that are only drawn on are pressed flat
    for (let i = 0; i < LEAD; i++) A.multiplyMatrices(w[i], s.inv[i]).toArray(data, i * 16);
    const far = !this.at || Math.hypot(this.at.x - h[12], this.at.y - h[13], this.at.z - h[14]) > 1.5; this.at = (this.at || V()).set(h[12], h[13], h[14]); for (const c of this.chains) this.#swing(c, dt, far); if (this.cloth.length && !far) this.#hold(); for (const c of this.chains) this.#write(c);
    sphere.center.set(h[12], h[13], h[14]);
  }

  // Out of the way of the legs: straight off the nearest one, leaning toward the outside, and over the top of a raised knee if it is a skirt.
  #clear(c, a) {
    const { w } = this; for (const [i0, i1, part] of LEGS) { E.setFromMatrixPosition(w[i0]); T.setFromMatrixPosition(w[i1]).sub(E); S.subVectors(a, E); const L = T.lengthSq(), k = clamp(S.dot(T) / L, 0, 1), r = c[part]; S.addScaledVector(T, -k); if (S.lengthSq() >= r * r) continue; T.divideScalar(Math.sqrt(L)); const flat = (1 - Math.abs(T.y)) * (1 - k ** 6); D.copy(c.f).addScaledVector(T, -c.f.dot(T)).multiplyScalar(0.7 * r); if (c.over) D.y += c.over * flat * r; else D.y -= 0.3 * flat * r; const out = S.dot(c.f); if (out < 0) S.addScaledVector(c.f, -out); S.add(D); const m = S.length() || 1; a.addScaledVector(S, Math.max(0, r - Math.max(0, out)) / m); }
  }
  // Hair and cloth: points on strings, pulled back toward where they hang at rest and pushed out of the legs.
  #swing(c, dt, fresh) {
    const { w, s } = this, { pts, p, q, len, soft = 0.12, carry = 0.86, weight = 5 } = c, n = pts.length; A.multiplyMatrices(w[c.on], s.inv[c.on]); O.copy(p[0]); T.copy(pts[0]).applyMatrix4(A);
    if (fresh || !c.on2) { c.on2 = true; for (let i = 0; i < n; i++) { p[i].copy(pts[i]).applyMatrix4(A); q[i].copy(p[i]); } } else {
      D.subVectors(T, O).multiplyScalar(carry); for (let i = 1; i < n; i++) { p[i].add(D); q[i].add(D); } p[0].copy(T); if (c.way) { c.f.copy(c.way).transformDirection(A); for (let i = 1; i < n; i++) c.d[i].subVectors(pts[i], pts[i - 1]).transformDirection(A); }
      const steps = clamp(Math.ceil(dt * 60), 1, 3), h = dt / steps, keep = 0.86 ** (h * 60);
      for (let k = 0; k < steps; k++) for (let i = 1; i < n; i++) {
        const a = p[i], b = q[i]; S.subVectors(a, b).multiplyScalar(keep); b.copy(a); a.add(S); a.y -= weight * h * h; T.copy(pts[i]).applyMatrix4(A); a.lerp(T, 1 - (1 - soft / (1 + (i - 1) * 0.35)) ** (h * 60));
        for (let turn = 0; turn < 2; turn++) { if (c.way) this.#clear(c, a); if (turn) break; this.#reach(c, i); }
      }
    }
  }
  // As far from the point before it as the string is long. Cloth can stand straight out over a knee, but never folds back up.
  #reach(c, i) { const a = c.p[i], b = c.p[i - 1], l = c.len[i]; S.subVectors(a, b); if (c.way) { const k = S.dot(c.d[i]); if (k < 0.2 * l) S.addScaledVector(c.d[i], 0.2 * l - k); } a.copy(b).addScaledVector(S, l / (S.length() || 1)); }
  // Neighbours in a piece of cloth: never much further apart than they hang, and never crossed.
  #hold() {
    for (let turn = 0; turn < 3; turn++) {
      for (const [a, b, rest] of this.cloth) for (let i = 1; i < rest.length; i++) { S.subVectors(b.p[i], a.p[i]); const d = S.length() || 1, r = rest[i], to = d > r * 1.22 ? r * 1.22 : d < r * 0.72 ? r * 0.72 : 0; if (to) { S.multiplyScalar(((d - to) / d) * 0.5); a.p[i].add(S); b.p[i].sub(S); } }
      for (const c of this.chains) if (c.way) for (let i = 1; i < c.p.length; i++) { this.#clear(c, c.p[i]); this.#reach(c, i); }
    }
  }
  #write(c) {
    const { pts, p, first } = c; Q2.setFromRotationMatrix(M.extractRotation(A.multiplyMatrices(this.w[c.on], this.s.inv[c.on])));
    for (let i = 0; i < pts.length - 1; i++) { S.subVectors(pts[i + 1], pts[i]).normalize().applyQuaternion(Q2); T.subVectors(p[i + 1], p[i]).normalize(); Q.setFromUnitVectors(S, T).multiply(Q2); M.compose(p[i], Q, ONE); B.makeTranslation(-pts[i].x, -pts[i].y, -pts[i].z); M.multiply(B).toArray(this.data, (first + i) * 16); }
  }
}
