// Third person: where the camera sits behind your shoulder, and what you are really aiming at from there.
import * as THREE from 'three';
import { personOf } from './data.js';
import { eyeOf } from './game.js';
import { clamp, damp, easeInOut, lerp } from './util.js';

const V = () => new THREE.Vector3(), F = V(), R = V(), P = V(), D = V(), W = V();
const PAD = 0.24, ROOM = 0.2;   // how far it keeps off whatever is behind it, and beside it
const CLOSE = 0.78;             // nearer to your own head than this, and you are not drawn: you would only be in the way
const TIME = 0.22;              // seconds from your eyes to your shoulder, or back

export class Shoulder {
  constructor() { this.at = V(); this.seat = V(); this.aim = { yaw: 0, pitch: 0 }; this.reset(); }
  // out: 0 is looking through your own eyes, 1 is all the way behind you. at once, if need be.
  reset(out = 0) { this.out = out; this.side = this.back = this.line = 1; this.far = this.show = 0; this.shut = false; }
  get eyes() { return this.out < 0.5; }
  get body() { return this.far > CLOSE; }

  // One frame. eye: where the camera would be in first person. want: do you want to see yourself. With no time passing it only looks again, for when you have turned.
  // show: you are doing something worth seeing, so you stand in the middle of the picture, head to foot.
  step(g, a, eye, dt, want, show = false) {
    this.show = damp(this.show, show ? 1 : 0, 7, dt);
    const to = want ? 1 : 0; this.out = to > this.out ? Math.min(to, this.out + dt / TIME) : Math.max(to, this.out - dt / TIME); if (!this.out) { this.far = 0; this.shut = false; a.aim = null; this.at.copy(eye); return this.at; }
    this.#sit(g, a, eye, dt); this.at.lerpVectors(eye, this.seat, easeInOut(this.out)); this.far = this.at.distanceTo(eye); this.#look(g, a); a.aim = this.aim; return this.at;
  }
  // Out to the side first, and then back, as far as there is room. It comes in at once, and goes out again gently.
  #sit(g, a, eye, dt) {
    const e = easeInOut(a.ads), c = Math.cos(a.pitch), short = 1 - (personOf(a.skin)?.small || 1), side = (lerp(0.62, 0.5, e) - short * 0.1) * (1 - this.show * 0.9), back = lerp(2.75, 1.7, e) - short * 0.7 + this.show * 1.15, up = 0.2 + (1 - this.side) * 0.36 - e * 0.06, room = (k, want) => Math.min(want, dt ? damp(k, want, 5, dt) : k);
    F.set(-Math.sin(a.yaw) * c, Math.sin(a.pitch), -Math.cos(a.yaw) * c); R.set(Math.cos(a.yaw), 0, -Math.sin(a.yaw)); P.copy(eye); P.y += 0.08 - short * 1.3 - this.show * 0.6 * (1 - short);
    D.set(R.x * side, up, R.z * side); let l = D.length(); D.divideScalar(l); this.side = room(this.side, this.#reach(g, l) / l); P.addScaledVector(D, l * this.side);
    D.copy(F).negate(); this.back = room(this.back, this.#reach(g, back) / back); P.addScaledVector(D, back * this.back);
    // Nothing may come between the glass and your eye: stand off whatever is right beside it.
    for (const [x, y, z] of [[R.x, 0, R.z], [-R.x, 0, -R.z], [0, 1, 0], [0, -1, 0]]) { const h = g.trace(P.x, P.y, P.z, x, y, z, ROOM, null, false, false); if (h) { const k = ROOM - h.t; P.x -= x * k; P.y -= y * k; P.z -= z * k; } }
    P.y = Math.max(P.y, g.T.height(P.x, P.z) + ROOM);
    // And straight from your head to the glass there must be nothing either, not even a mast.
    D.subVectors(P, eye); l = D.length() || 1; D.divideScalar(l); const h = g.trace(eye.x, eye.y, eye.z, D.x, D.y, D.z, l, null, false, false); this.line = room(this.line, h ? clamp((h.t - 0.1) / l, 0.02, 1) : 1); this.seat.copy(eye).addScaledVector(D, l * this.line);
  }
  #reach(g, l) { const h = g.trace(P.x, P.y, P.z, D.x, D.y, D.z, l + PAD, null, false, false); return h ? clamp(h.t - PAD, 0.02, l) : l; }
  // The cross is in the middle of the picture, but a shot leaves from your eyes: find what is under the cross, and point your gun at that.
  #look(g, a) {
    const y = eyeOf(a), c = this.at, s = Math.max(0, (a.x - c.x) * F.x + (y - c.y) * F.y + (a.z - c.z) * F.z) + 0.4; W.copy(c).addScaledVector(F, s); const h = g.trace(W.x, W.y, W.z, F.x, F.y, F.z, 260, a); W.addScaledVector(F, Math.max(1, h ? h.t : 160));
    const x = W.x - a.x, z = W.z - a.z, v = W.y - y; this.aim.yaw = Math.atan2(-x, -z); this.aim.pitch = clamp(Math.atan2(v, Math.hypot(x, z)), -1.5, 1.5); this.dist = Math.hypot(x, v, z);
  }
  // You land right in front of your bell, so it would fill the picture: a bell between the camera and you is left out of it.
  bells(list, eye) {
    const c = this.at, x = eye.x - c.x, z = eye.z - c.z, l = x * x + z * z; for (const { bell: b } of list) { if (!b) continue; const k = l ? clamp(((b.x - c.x) * x + (b.z - c.z) * z) / l, 0, 1) : 0; b.clear = this.out > 0 && !b.falling && c.y < b.y + 3.4 && Math.hypot(b.x - c.x - x * k, b.z - c.z - z * k) < 1.55; }
  }
  // h: what the shot would really meet. Is that something else, close by, that you can see past but not shoot past?
  check(h) { this.shut = !!h && this.out > 0.5 && h.what !== 'actor' && h.t < this.dist - 0.7; return this.shut; }
}
