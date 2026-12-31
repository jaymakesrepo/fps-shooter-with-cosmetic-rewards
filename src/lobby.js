// The lobby: you, and your crew if you dive with one, standing in the bay while you make up your mind. A match between bots goes on behind you.
import * as THREE from 'three';
import { personOf, PRIZE } from './data.js';
import { Actor } from './game.js';
import { JIGS } from './jigs.js';
import { between, easy, MOVES } from './moves.js';
import { angDiff, damp, hyp, lerp } from './util.js';

const V = new THREE.Vector3();
// Where you stand, and which way it is from there to the camera. The whole bay lies behind you.
export const SPOT = { x: 77.3, z: 45.8, to: 0.27 };
const CLEAR = 15;                                          // nobody from the match comes nearer than this
const PLACE = [[-1.05, 0.62], [1.2, 0.44], [0.58, 1.3]];     // your crew: metres to the right of you as the camera sees it, and behind you
const EASY = Math.PI / 180;

const figure = (id) => { const f = Object.assign(new Actor(id, '', 19), { state: 'live', knife: '', easyT: id * 7.3, w: 0, wait: 0, until: 0, mates: [] }); f.pose = () => { const e = easy(f.easyT); if (f.w < 0.004) return e; const p = MOVES[f.move].pose(f.moveT); return f.w > 0.996 ? p : between(e, { ...p, rx: angDiff(0, p.rx), ry: angDiff(0, p.ry), rz: angDiff(0, p.rz) }, f.w); }; return f; };

export class Lobby {
  constructor() { this.you = figure(901); this.crew = [902, 903, 904].map(figure); this.seed = 1; this.on = false; this.turn = this.v = this.idle = 0; this.held = null; this.g = null; this.all = []; this.key = ''; this.room = 0; this.next(); }
  // The next dive is drawn beforehand, so that the crew you see here is the one that dives with you.
  next() { this.seed = (Math.random() * 1e9) | 0; }

  // who: { skin, mates: [{ name, skin, suitId }] or nobody }. g: the match behind you.
  dress(who, g) {
    const key = `${who.skin}|${(who.mates || []).map((m) => m.name)}`, same = key === this.key && g === this.g; if (same) return; const fresh = g !== this.g; this.key = key; this.g = g; const y = this.you, { nav } = g, c = Math.cos(SPOT.to), s = Math.sin(SPOT.to), ground = (x, z) => g.floorAt(x, z, g.T.height(x, z) + 1.2);
    const face = Math.atan2(-c, -s), put = (f, r, back) => { const x = SPOT.x + s * r - c * back, z = SPOT.z - c * r - s * back; Object.assign(f, { x, z, y: ground(x, z), floorAt: ground, home: face }); };
    y.skin = who.skin; y.suitId = 19; put(y, 0, 0); this.on = !!who.mates; y.mates = who.mates ? this.crew : [];
    if (who.mates) this.crew.forEach((f, i) => { const m = who.mates[i]; Object.assign(f, { name: m.name, skin: m.skin, suitId: m.suitId, mates: [y] }); put(f, ...PLACE[i]); f.home = face + (i ? -0.24 : 0.3); });
    // Those who stand with you are not in the match too, and the others keep their distance.
    if (fresh) { nav.block(SPOT.x, SPOT.z, CLEAR, true); let k = 7; for (const a of g.actors) if (hyp(a.x - SPOT.x, a.z - SPOT.z) < CLEAR + 9) { do k = (k + 1013) % nav.n; while (nav.blocked[k] || hyp(nav.x[k] - SPOT.x, nav.z[k] - SPOT.z) < 45 || hyp(nav.x[k], nav.z[k]) > 88); Object.assign(a, { x: nav.x[k], y: nav.y[k], z: nav.z[k] }); }
      for (const a of g.actors) if (a.bell && hyp(a.bell.x - SPOT.x, a.bell.z - SPOT.z) < CLEAR + 9) { const i = g.solids.indexOf(a.bell.solid); if (i >= 0) g.solids.splice(i, 1); a.bell = null; }   // nor does a bell stand in front of you
      for (const l of [g.loot, g.chests]) for (let i = l.length; i--;) if (hyp(l[i].x - SPOT.x, l[i].z - SPOT.z) < 9) l.splice(i, 1); }
    if (who.mates) for (const a of g.actors) if (a.state !== 'gone' && this.crew.some((f) => f.name === a.name)) { a.alive = false; a.state = 'gone'; g.alive--; g.left--; }
    this.all = [...g.actors, y, ...(this.on ? this.crew : [])];
  }

  // Everybody at once, one after the other. It ends by itself, at the end of a bar.
  dance(p) { const id = PRIZE[p].finish, J = JIGS[id], bar = J ? J.s * J.n : 3; for (const [i, f] of [this.you, ...(this.on ? this.crew : [])].entries()) Object.assign(f, { move: id, wait: i * 0.16, moveT: 0, until: Math.ceil(7.5 / bar) * bar, w: i ? f.w : 0 }); this.turn = angDiff(0, this.turn) * 0.999; this.back = true; return id; }
  still() { for (const f of [this.you, ...this.crew]) { f.until = 0; if (!f.moveT) f.w = 0; } }
  get busy() { return this.you.until > 0; }

  // Drag to turn yourself round. Up and down scrolls the page.
  grab(box) {
    const drop = (e) => { if (e.pointerId === this.held) { this.held = null; box.classList.remove('held'); } };
    box.addEventListener('pointerdown', (e) => { if (e.button || e.target.closest('button,label,input,a,claude-people,claude-share,claude-comment')) return; this.held = e.pointerId; this.x = e.clientX; this.v = 0; this.back = false; box.classList.add('held'); });
    window.addEventListener('pointermove', (e) => { if (e.pointerId !== this.held) return; const d = (e.clientX - this.x) * 0.011; this.x = e.clientX; this.turn += d; this.v = d * 60; this.idle = 0; }); window.addEventListener('pointerup', drop); window.addEventListener('pointercancel', drop);
  }

  update(dt) {
    if (this.held === null) { this.turn += this.v * dt; this.v = damp(this.v, 0, 5, dt); this.idle += dt; if (this.back || this.idle > 6) { this.turn = damp(angDiff(0, this.turn), 0, this.back ? 7 : 2.4, dt); } }
    for (const f of this.on ? [this.you, ...this.crew] : [this.you]) { f.easyT += dt; f.yaw = f.home + (f === this.you ? this.turn : 0); if (f.until && (f.wait -= dt) <= 0) { f.moveT += dt; f.w = damp(f.w, 1, 11, dt); if (f.moveT >= f.until) f.until = 0; } else if (!f.until && f.w) { f.moveT += dt * f.w; f.w = damp(f.w, 0, 9, dt); if (f.w < 0.01) f.w = 0; } f.cheer = f.w > 0.5 ? 1 : 0; }
  }

  // box: the part of the screen that is free for you, in fractions of it: middle, top and bottom. Gives the angle, and how far the picture is to be shifted.
  camera(cam, box) {
    const tall = cam.aspect < 1, small = this.on ? 1 : lerp(1, personOf(this.you.skin)?.small || 1, 0.75), fov = (this.on ? 40 : 36) + (tall ? 10 : 0), t0 = Math.tan(fov * EASY / 2), need = (this.on ? 2.5 : 2.12) * small, far = Math.max(need / (2 * t0 * box.h), this.on ? 1.36 / (t0 * cam.aspect * box.w) : 0), R = Math.min(8, far), t = t0 * (this.on ? Math.min(1.5, far / R) : 1), y = this.you.y + 1.02 * small, up = this.on ? 1.16 : 0.95 * small;   // no further back than that, or a rock gets in the way. A crew needs room for its names too, so for them the view gets wider instead
    const c = Math.cos(SPOT.to), s = Math.sin(SPOT.to); cam.position.set(SPOT.x + c * R, Math.max(y + 0.16, this.g.T.height(SPOT.x + c * R, SPOT.z + s * R) + 0.35), SPOT.z + s * R); cam.up.set(0, 1, 0); cam.lookAt(SPOT.x, cam.position.y, SPOT.z);
    return { fov: 2 * Math.atan(t) / EASY, side: box.x - 0.5, high: 0.5 - box.y + (cam.position.y - this.you.y - up) / (2 * t * R) };
  }
  // Where on the screen somebody's name goes, just over their head.
  over(f, cam) { const k = personOf(f.skin)?.small || 1; V.set(f.x, f.y + 2.02 * k, f.z).project(cam); return [V.x * 0.5 + 0.5, 0.5 - V.y * 0.5]; }
}

