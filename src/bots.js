// How the other divers think: loot up, stay out of the water, pick fights they can win,
// break off when hurt. They play by the same rules and use the same controls as you.
// In a crew they also keep together, join each other's fights and help up whoever is down.
import { AMMO, BAG, BOSS, CREW, GUNS, HEALS, ITEMS, MATE, TIDE, TIERS, spared } from './data.js';
import { angDiff, clamp, damp, hyp, lerp, sat, TAU } from './util.js';

const D = 180 / Math.PI, onFeet = (a) => a.alive && a.state !== 'felled', gapTo = (a, b) => hyp(a.x - b.x, a.z - b.z);
const LEASH = 15;                          // how far a crewmate strays before coming back
const BESIDE = [[2.5, 5], [-2.5, 5], [3.14, 6.5]];   // where they walk: which way from the one they follow, and how far
// Ways to go about a dive, for a diver who has been given one (see mind.js). A way changes where they go and how they fight, and never how well they aim, how fast they are or how hard they hit.
// bold: how readily they start something. seek: how often they go looking. near: how far off they like to be, against what suits their gun. side: how much they move across. leave: the strength at which they break off.
export const WAY = {
  rush: { bold: 1.25, seek: 0.9, near: 0.55, side: 0.85, leave: 46, close: true },
  flank: { bold: 1.1, seek: 0.7, near: 0.9, side: 1.3, leave: 62, round: true },
  hold: { bold: 1, seek: 0.06, near: 1.1, side: 0.75, leave: 66, sit: true },
  hide: { bold: 0.5, seek: 0, near: 1.15, side: 1, leave: 82, sit: true, until: (g) => (g.crews ? g.left <= 2 : g.alive <= 5) },
  snipe: { bold: 1.15, seek: 0.35, near: 1.7, side: 0.65, leave: 70, far: true },
  loot: { bold: 0.6, seek: 0.08, near: 1, side: 1, leave: 72, greedy: true, until: (g) => g.clock > 120 },
};
// And how the boss fights: what it does with its feet, which of its guns it likes, and what else it reaches for.
export const ACT = { move: ['press', 'keep', 'circle', 'cover'], gun: ['torpedo', 'rifle', 'both'], extra: ['charge', 'wall', 'none'] };

export class Brain {
  constructor(game, a) {
    const r = game.r; this.g = game; this.a = a; this.r = r; this.path = null; this.pi = 0; this.goal = null; this.target = null; this.seen = -99; this.last = { x: 0, y: 0, z: 0 }; this.lookT = r() * 0.25; this.planT = r() * 0.4; this.react = 0; this.track = 0; this.burst = 0; this.rest = 0; this.side = r.sign(); this.sideT = 0; this.stuckT = 0; this.sx = 0; this.sz = 0; this.fails = 0; this.idle = 0; this.phase = r() * TAU; this.heard = null; this.heardT = -99; this.hop = r.range(2, 6); this.nerve = r.range(0.6, 1.3); this.skillK = r.range(0.85, 1.3); this.wallT = 0; this.scanYaw = 0;
  }
  // How sharp this diver is. Your crewmates are the same on every setting; the rivals are what changes.
  get k() { return (this.kind ??= this.a.mates.some((m) => m.you) ? 1 : 2) === 1 ? MATE : this.g.skill; }
  // The way this diver has been given, for as long as it lasts. Nobody has one unless somebody thought of it.
  get w() { const w = this.way ? WAY[this.way] : null; return w && !w.until?.(this.g) ? w : null; }

  // ---- being the boss, and being afraid of the boss ---------------------------------------
  // The place the boss looks after. It never leaves it, whatever the sea does. Its guard does, and in time.
  get home() { return this.a.post || null; }
  // That same place for everybody else, while it is wiser to stay away from it.
  get feared() { const { a, g } = this, b = g.boss; return b?.alive && b.crew !== a.crew && b.brain?.home && (!this.armed || a.hp + a.suit < 130 || g.clock < 50) ? b.post : null; }
  // A few steps round the place, with a look about in between.
  #patrol(h) { const { a, g, r } = this, N = g.nav, S = g.tide; if (gapTo(a, h) < BOSS.keep && r() > 0.16) return; for (let n = 0; n < 6; n++) { const q = r() * TAU, k = r.range(1, BOSS.keep * 0.6), i = N.nearest(h.x + Math.cos(q) * k, h.y, h.z + Math.sin(q) * k, 4); if (i >= 0 && hyp(N.x[i] - S.x, N.z[i] - S.z) < S.r - 4) { this.#setGoal({ type: 'roam', x: N.x[i], y: N.y[i], z: N.z[i] }); return; } } }

  // ---- being in a crew --------------------------------------------------------------------
  // The one to keep to: you, if this is your crew, or else the first of them on their feet. The first has nobody to follow.
  get lead() { const { a } = this, L = a.mates; if (!L.length) return null; const y = L.find((m) => m.you && m.alive); return y || L.find((m) => m.id < a.id && onFeet(m) && (!m.post || spared(m.post, this.g.tide.to))) || null; }
  // Where the crew is wanted: a place you have just pointed at, or wherever the leader is.
  get anchor() { const o = this.g.order, l = this.lead; return this.told ? o : l; }
  get told() { const o = this.g.order; return !!o && !o.who && this.k === MATE && this.g.t - o.t < 30; }
  // Someone in the crew has met a rival.
  warn(o) { const { a, g } = this; if (!onFeet(a) || o.crew === a.crew || gapTo(a, o) > 70) return; this.call = o; this.callT = g.t; if (!this.vis) { this.heard = o; this.heardT = g.t; } }
  called(o) { return this.call === o && this.g.t - this.callT < 6; }
  // Who needs help, if this diver is the one to give it.
  #patient() {
    const { a, g } = this; let best = null, bd = 60; for (const m of a.mates) { if (m.state !== 'felled' || (m.helper && m.helper !== a) || (this.no === m && g.t < this.noT) || (this.home && gapTo(m, this.home) > BOSS.keep)) continue; const d = gapTo(a, m); if (d > bd || (m.air / 100) * CREW.air[Math.min(m.falls, 3) - 1] < d / 7.5) continue; if (a.mates.some((o) => o !== m && o.brain && onFeet(o) && o.state === 'live' && !o.brain.vis && gapTo(o, m) < d - 0.5)) continue; bd = d; best = m; } return best;
  }
  // Put a breakwater between us and whoever is shooting, if they are roughly in front.
  #shield() { const { a, g } = this, o = this.vis ? this.target : g.t - this.heardT < 6 ? this.heard : null; if (!o?.alive || gapTo(a, o) < 4) return; const yaw = Math.atan2(a.x - o.x, a.z - o.z); if (Math.abs(angDiff(a.yaw, yaw)) > 1.9) return; this.wallT = g.t; a.yaw = yaw; g.build(a); }
  // Fall in next to them, not in front of them.
  #beside(o) {
    const { a, g } = this, n = g.nav, w = BESIDE[a.id % BESIDE.length], sp = hyp(o.vx || 0, o.vz || 0), yaw = (sp > 1 ? Math.atan2(-o.vx, -o.vz) : o.yaw || 0) + w[0], x = o.x + (o.vx || 0) * 0.9 - Math.sin(yaw) * w[1], z = o.z + (o.vz || 0) * 0.9 - Math.cos(yaw) * w[1], i = n.nearest(x, o.y, z, 6); return this.#setGoal({ type: 'beside', x: i < 0 ? o.x : n.x[i], y: i < 0 ? o.y : n.y[i], z: i < 0 ? o.z : n.z[i], ax: o.x, az: o.z });
  }

  // Would they finish off somebody who is already down? Only the bold, only close by, and they give you more time than anyone.
  finishes(o, d) { return this.nerve >= this.k.mercy && d < 26 && this.g.t - o.fellT > (o.you ? 9 : 3); }

  // Something just hurt us.
  struck(by) { const { a, g } = this; if (!by || !by.alive) return; for (const m of a.mates) m.brain?.warn(by); this.heard = by; this.heardT = g.t; if (!this.target || !this.vis || hyp(by.x - a.x, by.z - a.z) < hyp(this.target.x - a.x, this.target.z - a.z) * 0.7) { if (!(by.you && this.crowded(by))) this.engage(by, 0.65); } if (this.goal?.type === 'loot' || this.goal?.type === 'roam') this.goal = null; }
  crowded(you) { const g = this.g; let n = 0; for (const o of g.actors) if (o !== this.a && o.alive && o.brain?.target === you && o.brain.vis) n++; return n >= (g.t - you.landedAt < 60 ? Math.min(this.k.onYou, this.k.first) : this.k.onYou); }
  engage(o, k = 1) { if (this.target !== o) { this.target = o; this.react = this.k.react * k * this.r.range(0.8, 1.35) * (this.g.clock < 25 ? 1.5 : 1); this.track = 0; this.burst = 0; this.seen = this.g.t; Object.assign(this.last, { x: o.x, y: o.y, z: o.z }); } }

  // How far away a stranger can be before this diver picks a fight. Grows as the match goes on.
  reach(o) { const g = this.g; if (this.home) return (this.heard === o && g.t - this.heardT < 4 ? 8 : 0) + (g.t - o.landedAt < 20 ? 10 : BOSS.sees) * (o.you ? this.k.sight : 1); const k = clamp((g.clock - 25) / 230 + g.ahead * 0.16, 0, 1); return (this.heard === o && g.t - this.heardT < 4 ? 8 : 0) + lerp(g.clock < 18 ? 5 : 8, 62, k) * this.nerve * (this.w?.bold ?? 1) * (o.you ? (g.t - o.landedAt < 28 ? 0.6 : 1.3 * this.k.sight) : 1); }

  think(dt) {
    const { a, g } = this, i = a.in; i.mx = i.mz = 0; i.fire = i.ads = i.sprint = i.crouch = i.hold = false; if (a.state !== 'live' || a.mantle) return;
    if ((this.lookT -= dt) <= 0) { this.lookT = 0.2 + this.r() * 0.08; this.#look(); }
    if ((this.planT -= dt) <= 0) { this.planT = 0.3 + this.r() * 0.2; this.#plan(); }
    const t = this.target; if (t && (!t.alive || (t.state === 'felled' && !this.finishes(t, 0)))) { this.target = null; this.vis = false; }
    if (this.target && this.mode === 'fight') this.#fight(dt); else this.#go(dt);
    // Weapon housekeeping when nobody is shooting at us.
    const s = a.slot, gun = s && GUNS[s.id]; if (gun && !a.reloadT && s.mag < gun.mag * (this.vis ? 0.01 : 0.6) && a.ammo[gun.ammo] > 0) i.reload = true;
    this.#unstick(dt);
  }

  #look() {
    const { a, g } = this, ey = a.y + a.h - 0.13, fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), range = 78 * this.k.sight; let best = null, bs = 1e9; this.vis = false;
    for (const o of g.actors) {
      const flat = o.state === 'felled'; if (o.crew === a.crew || !o.alive || (o.state !== 'live' && !flat)) continue; const dx = o.x - a.x, dz = o.z - a.z, d = hyp(dx, dz); if (flat && !this.finishes(o, d)) continue; const noisy = g.t - o.loud < 0.7; if (d > (noisy ? range * 1.35 : range)) { continue; }
      if (noisy && d < 62 && g.t - this.heardT > 1.5 && this.r() < 0.4) { this.heard = o; this.heardT = g.t; }
      const front = (dx * fx + dz * fz) / (d || 1), mine = o === this.target; if (!mine && front < 0.3 && d > 7 && !(this.heard === o && g.t - this.heardT < 1.2)) continue;
      const hid = hyp(o.x + 68, o.z + 58) < 27; if (!mine && hid && d > (hyp(o.vx, o.vz) < 3 ? 15 : 30)) continue; if (!mine && d > 30 && this.r() < (d / range) * 0.6) continue;
      const y = o.y + o.h; if (!g.sight(a.x, ey, a.z, o.x, y - 0.25, o.z) && !g.sight(a.x, ey, a.z, o.x, o.y + o.h * 0.5, o.z)) continue;
      if (!mine && d > this.reach(o) && !this.called(o)) continue;   // not worth starting something at this range yet
      let s = d - (mine ? 14 : 0) - (100 - o.hp) * 0.08; if (o.you && !mine && this.crowded(o)) s += 90; if (flat) s += 55; if (g.t - o.landedAt < 4) s += 30; if (s < bs) { bs = s; best = o; }
    }
    if (best && (bs < 85 || best === this.target)) { this.engage(best); this.vis = true; this.seen = g.t; Object.assign(this.last, { x: best.x, y: best.y, z: best.z }); }
    else if (this.target && g.t - this.seen > 7) this.target = null;
  }

  #plan() {
    const { a, g } = this, t = this.target, armed = g.blades || a.guns.some((q) => q.mag > 0 || a.ammo[GUNS[q.id].ammo] > 0), hp = a.hp + a.suit, d = t ? hyp(t.x - a.x, t.z - a.z) : 999, since = g.t - this.seen, w = this.w; this.armed = armed; if (this.stages) this.#stage(); if (armed) this.#choose(d);
    const sea = g.tide, P = TIDE[sea.phase], toR = hyp(a.x - sea.to.x, a.z - sea.to.z) - sea.to.r + 3, now = hyp(a.x - sea.x, a.z - sea.z) - sea.r + 2.5; const late = P && sea.mode !== 'still' && toR > 0 && (sea.mode === 'close' ? toR > (sea.left / P.close) * 40 || toR > sea.left * 3.4 : sea.left < toR / 5.2 + 5); const must = now > 0 || late;
    if (must && !(this.vis && armed && (this.home || (d < 9 && now < 0)))) { if (this.goal?.type !== 'sea' || this.goal.phase !== sea.phase) this.#seaGoal(); this.mode = 'move'; return; }
    if (this.goal?.type === 'sea' && !must) this.goal = null;
    if (a.mates.length) { // help comes before most things, but not before a rival at arm's length
      const m = a.use?.mate || this.#patient(), foe = this.vis && t?.state === 'live' ? d : 999; if (a.use?.mate) { if (foe < 3 && a.use.t < 0.6) { a.use = null; a.useT = 0; } else { this.mode = 'hold'; return; } }
      if (m && (foe > (m.you ? 6 : 18) || !armed) && !a.use) { if (gapTo(a, m) < CREW.reach && a.has('wall') && g.t - this.wallT > 8) this.#shield(); if (g.help(a, m)) { this.goal = null; this.mode = 'hold'; return; } if (this.goal?.ref !== m || gapTo(this.goal, m) > 1.5) this.#setGoal({ type: 'help', x: m.x, y: m.y, z: m.z, ref: m }); this.mode = 'move'; return; }
      if (this.goal?.type === 'help' && this.goal.ref !== m) this.goal = null;
      const o = g.order; if (o?.who && this.k === MATE && g.t - o.t < 12 && o !== this.done && armed) { this.done = o; if (o.who.alive && o.who.state === 'live') { this.warn(o.who); this.engage(o.who, 0.8); return; } }
    }
    if (t && armed && (this.vis || since < 5)) {
      const hurt = hp < (w?.leave ?? 62) * Math.min(1, a.most[0] / 100) && t.hp + t.suit > hp * 0.8, meds = HEALS.some((k) => a.has(k));
      if (hurt && !this.fleeing && this.r() < 0.55 * this.nerve) { this.fleeing = g.t; if (a.has('wall') && this.vis && g.t - this.wallT > 4) { this.wallT = g.t; this.wantWall = true; } }
      if (this.fleeing && g.t - this.fleeing < 6 && !this.vis && since > 0.7 && meds) { if (!a.use) g.heal(a); this.mode = 'hold'; this.goal = null; return; }
      if (this.fleeing && g.t - this.fleeing < 5 && this.vis && d > 6) { if (this.goal?.type !== 'cover') this.#cover(t); if (this.goal) { this.mode = 'move'; return; } }
      if (this.fleeing && g.t - this.fleeing > 9) this.fleeing = 0; if (this.vis && d > 46 && this.home && g.t - a.lastT < 4) { if (this.goal?.type !== 'cover') this.#cover(t); if (this.goal) { this.mode = 'move'; return; } } if (this.act?.move === 'cover' && this.vis && g.t > (this.duckT || 0)) { this.duckT = g.t + this.r.range(5, 7.5); this.#cover(t); if (this.goal) { this.mode = 'move'; return; } } this.mode = 'fight';   // the boss will not be shot at from somewhere too far to go
      if (this.vis && a.has('charge') && d > 9 && d < 24 && this.r() < (this.act?.extra === 'charge' ? 0.22 : 0.05) * this.k.burst && !a.mates.some((m) => m.alive && gapTo(m, t) < 8)) this.wantToss = true; return;
    }
    if (t && !armed && this.vis && d < 24) { if (this.goal?.type !== 'cover' && this.goal?.type !== 'loot') this.#cover(t); if (d < 3) { this.mode = 'fight'; return; } }
    this.mode = 'move'; this.fleeing = 0;
    if (!this.vis && g.t - a.lastT > 2.5 && !a.use) { if (HEALS.some((k) => a.has(k) && (ITEMS[k].heal ? a.hp < 72 : a.suit < 45))) { if (g.heal(a)) { this.goal = null; return; } } } if (a.use) return;
    if (this.goal && this.goal.type !== 'sea') { const q = this.goal; if (q.ref && (q.type === 'loot' ? !g.loot.includes(q.ref) : q.ref.open)) this.goal = null; else if (g.t - q.t > (q.type === 'roam' ? 16 : 22)) this.goal = null; else if (q.type === 'roam' && !armed) this.goal = null; }
    if (a.mates.length) { const c = this.anchor, q = this.goal; if (c && q && ((q.type === 'beside' && hyp(q.ax - c.x, q.az - c.z) > 4) || (q.type === 'loot' && armed && gapTo(a, c) > LEASH * 1.7) || (q.type === 'roam'))) this.goal = null; }
    if (this.sitT > g.t && !this.goal) { if (armed && hyp(a.x - sea.to.x, a.z - sea.to.z) < sea.to.r) { this.mode = 'hold'; return; } this.sitT = 0; }   // lying in wait
    if (!this.goal) this.#pickGoal(armed);
  }
  // The boss, further and further from full strength: another way of fighting, and something to say about it.
  #stage() { const { a, g } = this; if (this.hello && this.vis && this.target?.you) { g.emit('say', { a, words: this.hello }); this.hello = ''; } const k = (a.hp + a.suit) / (a.most[0] + a.most[1]), n = Math.min(this.stages.length - 1, k > 0.67 ? 0 : k > 0.34 ? 1 : 2); if (n === this.stageN) return; this.stageN = n; const s = (this.act = this.stages[n]); this.duckT = 0; if (s.extra === 'wall' && a.has('wall') && this.vis) this.wantWall = true; if (s.say) g.emit('say', { a, words: s.say }); }

  #setGoal(o) { o.t = this.g.t; this.goal = o; this.path = null; return true; }
  #seaGoal() { const s = this.g.tide.to, h = this.home; if (h) { const dx = s.x - h.x, dz = s.z - h.z, l = hyp(dx, dz) || 1, m = Math.min(l, BOSS.keep - 3), x = h.x + (dx / l) * m, z = h.z + (dz / l) * m; this.#setGoal({ type: 'sea', x, y: this.g.T.height(x, z), z, phase: this.g.tide.phase }); return; }   // as far from it as its own ground goes, and no further
    const q = this.r() * TAU, k = Math.sqrt(this.r()) * Math.max(0.5, s.r - 3) * 0.75, near = this.r() < 0.65; let x = s.x + Math.cos(q) * k, z = s.z + Math.sin(q) * k; if (near && s.r > 14) { const dx = this.a.x - s.x, dz = this.a.z - s.z, d = hyp(dx, dz) || 1, m = s.r * this.r.range(0.45, 0.82), w = this.r.range(-0.5, 0.5) * (this.a.mates.length ? 0.35 : 1), c = Math.cos(w), n = Math.sin(w); x = s.x + ((dx * c - dz * n) / d) * m; z = s.z + ((dx * n + dz * c) / d) * m; } this.#setGoal({ type: 'sea', x, y: this.g.T.height(x, z), z, phase: this.g.tide.phase }); }
  #pickGoal(armed) {
    const c = this.anchor, gap = c ? gapTo(this.a, c) : 0, boss = c && c.you && onFeet(c) ? c : null, home = this.home, feared = this.feared; if (c && armed && gap > LEASH) return this.#beside(c); if (home && gapTo(this.a, home) > BOSS.keep) return this.#patrol(home);
    const { a, g } = this, n = a.guns.length, worst = n < BAG.guns ? -1 : Math.min(...a.guns.map((q) => q.tier)), to = g.tide.to, w = this.w, race = g.R.goal === 'chests' && (a.you || g.score(a) <= g.want), far = armed && !race ? lerp(46, 20, sat(g.clock / 160)) * (w?.greedy ? 1.6 : 1) : 95; let best = null, bv = 0;
    const value = (o, base, type) => { const d = hyp(o.x - a.x, o.z - a.z) + Math.abs(o.y - a.y) * 2; if (d > far) return; if (hyp(o.x - to.x, o.z - to.z) > to.r + (g.tide.mode === 'close' ? -4 : g.tide.left * 2.6)) return; if (hyp(o.x - g.tide.x, o.z - g.tide.z) > g.tide.r - 3) return; if (this.bad?.has(o)) return; if ((home && gapTo(o, home) > BOSS.keep) || (feared && gapTo(o, feared) < 24)) return; if (c && hyp(o.x - c.x, o.z - c.z) > (armed ? LEASH + 5 : 60)) return; if (boss && gapTo(o, boss) < 4.5 && gapTo(o, boss) < d && (armed || g.t - a.landedAt < 14)) return; let v = base - d * 1.05 - (o.claim > g.t ? 30 : 0) + this.r() * 5; if (v > bv) { bv = v; best = { o, type }; } };
    for (const c of g.chests) if (!c.open) value(c, (race ? 84 : g.R.goal === 'chests' && armed ? 8 : armed ? 48 : 78) * (w?.greedy ? 1.5 : 1), 'chest'); if (g.blades && g.clock > 40) bv = 14;   // with nothing but knives about there is not much to collect
    for (const l of g.loot) { if (g.t - l.born < 0.6) continue; let v = 0; if (l.kind === 'gun') { const m = GUNS[l.gun].range[1]; v = n < 2 ? (n ? 44 : 100) : n < 3 ? 26 : l.tier > worst ? 22 : 0; if (v && w) v += (w.far && m > 40 ? 26 : 0) + (w.close && m < 20 ? 16 : 0); } else if (l.kind === 'ammo') { const low = a.guns.some((q) => GUNS[q.id].ammo === l.ammo && a.ammo[l.ammo] < AMMO[l.ammo].tin); v = low ? 34 : 0; } else if (g.room(a, l)) v = ITEMS[l.kind].heal ? 22 : ITEMS[l.kind].suit ? (a.suit < 60 ? 30 : 20) : 14; if (v) value(l, v, 'loot'); }
    if (best) { best.o.claim = g.t + 9; return this.#setGoal({ type: best.type, x: best.o.x, y: best.o.y, z: best.o.z, ref: best.o }); }
    if (c) { if (gap > 9 || (gap > 2 && hyp(c.vx || 0, c.vz || 0) > 2)) this.#beside(c); return; }
    if (home) return this.#patrol(home);
    // Nothing worth fetching: go looking for company. If beating the boss is what counts, that is where they go once they are ready for it.
    if (g.R.goal === 'boss' && armed && g.boss?.alive && a.hp + a.suit > 90 && this.r() < 0.6) { const b = g.boss, q = this.r() * TAU, k = this.r.range(8, 18), i = g.nav.nearest(b.x + Math.cos(q) * k, b.y, b.z + Math.sin(q) * k, 4); if (i >= 0) { this.#setGoal({ type: 'roam', x: g.nav.x[i], y: g.nav.y[i], z: g.nav.z[i] }); return; } }
    let x, z; const foes = g.actors.filter((o) => o.crew !== a.crew && o.alive && o.state === 'live' && !(o.you && this.crowded(o))); const keen = armed && this.r() < (w ? w.seek : g.R.sides === 'you' ? 0.75 : 0.35) + g.eager * (w?.sit ? 0.35 : 0.55); if (w?.sit && armed && !keen && this.#ambush()) return;
    if (keen && foes.length) { let f = null, fd = 1e9; for (const o of foes) { const d = hyp(o.x - a.x, o.z - a.z) * this.r.range(0.7, 1.5); if (d < fd) { fd = d; f = o; } } const q = this.r() * TAU, k = this.r.range(4, 14); x = f.x + Math.cos(q) * k; z = f.z + Math.sin(q) * k; } else { const q = this.r() * TAU, k = Math.sqrt(this.r()) * Math.max(1, to.r - 4) * 0.9; x = to.x + Math.cos(q) * k; z = to.z + Math.sin(q) * k; }
    const d = hyp(x - g.tide.x, z - g.tide.z), m = Math.max(0.5, g.tide.r - 4); if (d > m) { x = g.tide.x + ((x - g.tide.x) / d) * m; z = g.tide.z + ((z - g.tide.z) / d) * m; } this.#setGoal({ type: 'roam', x, y: g.T.height(x, z), z });
  }
  // Somewhere to wait: where the sea will not be, with something at their back and a view.
  #ambush() {
    const { g, r } = this, n = g.nav, S = g.tide.to; let best = -1, most = 1; for (let k = 0; k < 8; k++) { const q = r() * TAU, d = Math.sqrt(r()) * Math.max(1, S.r - 5) * 0.8, i = n.nearest(S.x + Math.cos(q) * d, g.T.height(S.x + Math.cos(q) * d, S.z + Math.sin(q) * d), S.z + Math.sin(q) * d, 3); if (i < 0 || hyp(n.x[i] - g.tide.x, n.z[i] - g.tide.z) > g.tide.r - 4) continue; let shut = 0; for (let j = 0; j < 6; j++) { const c = (j / 6) * TAU; if (!g.sight(n.x[i], n.y[i] + 1.1, n.z[i], n.x[i] + Math.cos(c) * 5, n.y[i] + 1.3, n.z[i] + Math.sin(c) * 5)) shut++; } if (shut < 5 && shut > most) { most = shut; best = i; } }
    if (best < 0) return false; this.sitT = g.t + r.range(26, 44); return this.#setGoal({ type: 'roam', x: n.x[best], y: n.y[best], z: n.z[best] });
  }
  // A nearby spot the enemy cannot see.
  #cover(t) {
    const { a, g, r } = this, n = g.nav; let best = null, bs = 1e9; for (let k = 0; k < 14; k++) { const q = r() * TAU, d = r.range(3, 13), x = a.x + Math.cos(q) * d, z = a.z + Math.sin(q) * d, i = n.nearest(x, a.y, z, 2); if (i < 0 || hyp(n.x[i] - g.tide.x, n.z[i] - g.tide.z) > g.tide.r - 3) continue; if (g.sight(t.x, t.y + 1.5, t.z, n.x[i], n.y[i] + 1.1, n.z[i])) continue; const away = (n.x[i] - a.x) * (t.x - a.x) + (n.z[i] - a.z) * (t.z - a.z) > 0 ? 6 : 0, s = d + away; if (s < bs) { bs = s; best = i; } } if (best !== null) this.#setGoal({ type: 'cover', x: n.x[best], y: n.y[best], z: n.z[best] }); else this.goal = null;
  }
  // Pick the right gun for the distance.
  #choose(d) {
    const { a, g, w } = this, gun = this.act?.gun === 'both' ? '' : this.act?.gun; let k = 0, bs = -1e9; a.bag.forEach((q, i) => { if (q?.kind !== 'gun') return; const G = GUNS[q.id], has = q.mag > 0 || a.ammo[G.ammo] > 0; if (!has) return; const [lo, hi] = G.range, dd = d > 200 ? 20 : d; let s = (dd < lo ? -(lo - dd) * 1.6 : dd > hi ? -(dd - hi) * 1.1 : 6) + TIERS[q.tier].mul * 16 + G.price * 2; if (q.mag === 0) s -= this.vis && d < 25 ? 22 : 4; if (G.swim && dd < 8) s -= 40; if (w) s += (w.close && hi < 20 ? 9 : 0) + (w.far && hi > 40 ? 12 : 0); if (gun) s += (gun === 'torpedo') === !!G.swim ? 14 : -14; if (a.cur === i) s += 7; if (s > bs) { bs = s; k = i; } }); if (k && a.cur !== k && !(a.reloadT > 0 && !this.vis)) g.select(a, k);
  }

  // ---- moving -------------------------------------------------------------------------
  #route() {
    const { a, g, goal } = this, n = g.nav, s = n.nearest(a.x, a.y, a.z, 4), e = n.nearest(goal.x, goal.y, goal.z, 6); if (s < 0 || e < 0 || (goal.ref && Math.abs(n.y[e] - goal.y) > 2.2)) return false; const S = g.tide, R = Math.max(0, S.r - 3), p = n.path(s, e, (i) => (hyp(n.x[i] - S.x, n.z[i] - S.z) > R ? 5 : 0), 14000); if (!p || (p[p.length - 1] !== e && (hyp(n.x[p[p.length - 1]] - goal.x, n.z[p[p.length - 1]] - goal.z) > 5 || Math.abs(n.y[p[p.length - 1]] - goal.y) > 2.2))) { if (s === e) { this.path = [e]; this.pi = 0; return true; } return false; }
    const out = [p[0]]; let k = 0; while (k < p.length - 1) { let j = Math.min(p.length - 1, k + 9); while (j > k + 1 && !n.straight(p[k], p[j])) j--; out.push(p[j]); k = j; } this.path = out; this.pi = n.steep(out[0], out[1]) ? 0 : 1; return true;
  }
  // Up and over, to a node one step away.
  #scramble(i) {
    const { a, g } = this, n = g.nav, dx = n.x[i] - a.x, dz = n.z[i] - a.z, l = hyp(dx, dz) || 1; if (l > 2.8 || Math.abs(n.y[i] - a.y) > 2.4) return false;
    a.mantle = { t: 0, dur: 0.3 + l * 0.12, x0: a.x, y0: a.y, z0: a.z, x: n.x[i], y: n.y[i] + 0.02, z: n.z[i], fx: dx / l, fz: dz / l }; a.vx = a.vy = a.vz = 0; a.slideT = 0; g.emit('mantle', { a }); return true;
  }
  #steer(x, z, run, dt, face = true) {
    const { a } = this, i = a.in, dx = x - a.x, dz = z - a.z, d = hyp(dx, dz) || 1; let mx = dx / d, mz = dz / d;
    for (const o of this.g.actors) { if (o === a || !o.alive || o.state !== 'live') continue; const ex = a.x - o.x, ez = a.z - o.z, q = hyp(ex, ez); if (q < 1.1 && q > 0.01) { mx += (ex / q) * (1.1 - q); mz += (ez / q) * (1.1 - q); } }
    const l = hyp(mx, mz) || 1; i.mx = mx / l; i.mz = mz / l; i.sprint = run; if (face) this.#turn(Math.atan2(-i.mx, -i.mz), clamp(Math.sin(this.g.t * 0.7 + this.phase) * 0.05, -0.1, 0.1), 7, dt);
  }
  #turn(yaw, pitch, k, dt) { const { a } = this, d = angDiff(a.yaw, yaw), step = d * (1 - Math.exp(-k * dt)), m = 7.5 * dt; a.yaw += clamp(step, -m, m); a.pitch = damp(a.pitch, pitch, k, dt); }
  #go(dt) {
    const { a, g } = this; if (this.vis && this.target && this.armed) { const t = this.target, d = hyp(t.x - a.x, t.z - a.z); if (this.goal?.type === 'cover' || (this.goal?.type === 'sea' && d < 34)) { this.#aim(dt, t, d); this.#follow(dt, false); return; } }
    if (a.use?.mate) { const m = a.use.mate; this.#turn(Math.atan2(a.x - m.x, a.z - m.z), -0.5, 6, dt); a.in.crouch = true; return; }
    if (this.mode === 'hold' || a.use) { if (this.sitT > g.t && !(this.heard && g.t - this.heardT < 3)) a.yaw += Math.sin(g.t * 0.6 + this.phase) * dt * 0.9; if (this.heard && g.t - this.heardT < 3) this.#turn(Math.atan2(a.x - this.heard.x, a.z - this.heard.z), 0, 5, dt); a.in.crouch = true; return; }
    if (!this.goal) { a.yaw += Math.sin(g.t * 0.9 + this.phase) * dt * 0.7; return; }
    this.#follow(dt, true);
  }
  #follow(dt, face) {
    const { a, g, goal } = this; if (!goal) return; if (!this.path) { if (!this.#route()) { this.fails++; if (goal.type === 'help') { this.no = goal.ref; this.noT = g.t + 4; } else if (goal.ref) (this.bad ||= new Set()).add(goal.ref); this.goal = null; if (this.fails > 2) { this.fails = 0; this.#steer(g.tide.to.x, g.tide.to.z, true, dt); } return; } this.fails = 0; }
    const n = g.nav; let end = this.pi >= this.path.length, x = goal.x, z = goal.z, y = goal.y; if (!end) { const i = this.path[this.pi]; x = n.x[i]; z = n.z[i]; y = n.y[i]; if (n.blocked[i] && this.pi < this.path.length - 1) { this.path = null; return; } }
    const d = hyp(x - a.x, z - a.z); if (!end && d < 0.85 && Math.abs(y - a.y) < 1.5) { const at = this.path[this.pi++], to = this.path[this.pi]; if (to !== undefined && n.steep(at, to)) this.#scramble(to); return; }
    const left = hyp(goal.x - a.x, goal.z - a.z), wide = goal.type === 'chest' ? 1.7 : goal.type === 'help' ? 1.5 : goal.type === 'loot' ? 0.75 : goal.type === 'sea' || goal.type === 'roam' ? 1.6 : 0.8; if (left < wide && Math.abs(goal.y - a.y) < 1.8) { if (goal.type === 'chest') g.open(a, goal.ref); else if (goal.type === 'help') g.help(a, goal.ref); else if (goal.type === 'loot' && goal.ref) { if (goal.ref.kind === 'gun') { const q = goal.ref; if (a.guns.length < BAG.guns) g.take(a, q, true); else { const w = a.guns.find((e) => e.id === q.gun && e.tier < q.tier) || a.guns.reduce((x, y) => (y.tier < x.tier ? y : x)); if (w.tier < q.tier) { a.cur = a.bag.indexOf(w); g.take(a, q, true, a.cur); } else (this.bad ||= new Set()).add(q); } } else { g.take(a, goal.ref); (this.bad ||= new Set()).add(goal.ref); } } this.goal = null; this.path = null; return; }
    this.#steer(x, z, a.running || left > 6, dt, face); if ((this.hop -= dt) < 0) { this.hop = this.r.range(3, 9); if (left > 14 && this.r() < 0.4) a.in.jump = true; }
  }
  #unstick(dt) {
    const { a } = this, i = a.in, want = hyp(i.mx, i.mz) > 0.3; if (!want) { this.stuckT = 0; this.sx = a.x; this.sz = a.z; return; }
    if (this.dodge > 0) { this.dodge -= dt; const w = this.side * 1.15, c = Math.cos(w), s = Math.sin(w), x = i.mx; i.mx = x * c - i.mz * s; i.mz = x * s + i.mz * c; }   // round the corner rather than into it
    this.stuckT += dt; if (hyp(a.x - this.sx, a.z - this.sz) > 0.9) { this.stuckT = 0; this.sx = a.x; this.sz = a.z; this.jam = 0; return; }
    if (this.stuckT > 0.7) { this.stuckT = 0.2; this.jam = (this.jam || 0) + 1; i.jump = true; i.hold = true; this.side *= -1; this.dodge = 0.28;
      if (this.jam === 3 && this.path && this.pi < this.path.length) { const n = this.g.nav, s = n.nearest(a.x, a.y, a.z, 4), p = n.path(s, this.path[this.pi], null, 900); if (p && this.#scramble(p[hyp(n.x[p[0]] - a.x, n.z[p[0]] - a.z) > 0.9 ? 0 : 1] ?? p[0])) { this.path = null; return; } }
      if (this.jam > 1 && this.jam !== 2) this.path = null; if (this.jam > 3) { if (this.goal?.ref && this.goal.type !== 'help') (this.bad ||= new Set()).add(this.goal.ref); this.goal = null; } if (this.jam > 6) { const n = this.g.nav, q = n.nearest(a.x, a.y, a.z, 5); if (q >= 0) { a.x = n.x[q]; a.y = n.y[q] + 0.05; a.z = n.z[q]; } this.jam = 0; } }
  }

  // ---- fighting -------------------------------------------------------------------------
  // Swing onto the target with an error that shrinks the longer it is tracked.
  #aim(dt, t, d) {
    const { a, g } = this, k = this.k, s = a.slot, G = s && GUNS[s.id], ey = a.y + a.h - 0.13; this.react -= dt; if (this.vis) this.track += dt; else this.track = Math.max(0, this.track - dt * 2);
    const mv = hyp(t.vx, t.vz), w = g.t * 1.9 + this.phase, amp = k.err * this.skillK * (0.16 + 0.85 * Math.exp(-this.track * 0.85) + mv * 0.035 + (t.slideT > 0 || !t.ground ? 0.28 : 0) + hyp(a.vx, a.vz) * 0.02) * (0.55 + d * 0.021), ex = Math.sin(w * 1.3) * amp, ez = Math.sin(w * 0.9 + 2) * amp, eyy = Math.sin(w * 1.7 + 4) * amp * 0.55;
    // A torpedo takes its time, so it goes to where they will be, and to their feet, because there is always a floor to hit.
    const lead = G?.swim ? (d / G.swim) * 0.8 : 0, tx = t.x + ex + t.vx * lead, tz = t.z + ez + t.vz * lead, high = G?.swim ? (t.ground ? 0.1 : 0.5) : G?.pellets || d > 45 ? 0.62 : 0.72, ty = t.y + t.h * high + eyy * (lead ? 0.3 : 1), dx = tx - a.x, dz = tz - a.z, yaw = Math.atan2(-dx, -dz), pitch = Math.atan2(ty - ey, hyp(dx, dz)); this.#turn(yaw, pitch, 11, dt); a.aimT = Math.max(a.aimT, 0.4);
    if (!G || !this.vis || this.react > 0 || a.reloadT > 0 || g.t - this.seen > 0.35) return; const off = Math.hypot(angDiff(a.yaw, yaw), a.pitch - pitch) * D, tol = clamp((0.75 / d) * D, 0.7, 9); a.in.ads = d > 13 && !G.pellets; if (off > tol * 1.5) return; if (G.pellets && d > 17) return; if (G.scope && a.ads < 0.95) return; if (G.swim && (d < 6 || !g.sight(a.x, ey, a.z, a.x - Math.sin(a.yaw) * 5, ey + Math.sin(a.pitch) * 5, a.z - Math.cos(a.yaw) * 5))) return;
    if (G.auto) { if (this.burst > 0) { this.burst -= dt; a.in.fire = true; } else if ((this.rest -= dt) <= 0) { this.burst = this.r.range(0.28, 0.85) * k.burst * (d < 10 ? 1.7 : 1); this.rest = (this.home ? this.r.range(...BOSS.rest) : this.r.range(0.22, 0.6) / k.burst) * (d > 30 ? 1.5 : 1); } }
    else if ((this.rest -= dt) <= 0 && a.cool <= 0) { a.in.press = true; this.rest = s.id === 'minnow' ? this.r.range(0.17, 0.34) / k.burst : s.id === 'longfin' || G.swim ? this.r.range(0.35, 1.1) / k.burst : this.r.range(0.05, 0.3); }
  }
  #fight(dt) {
    const { a, g, r } = this, t = this.target, p = this.vis ? t : this.last, d = hyp(p.x - a.x, p.z - a.z), s = a.slot, G = s && GUNS[s.id], i = a.in, n = g.nav;
    if (this.wantWall) { this.wantWall = false; if (Math.abs(angDiff(a.yaw, Math.atan2(a.x - t.x, a.z - t.z))) < 0.5) g.build(a); } if (this.wantToss) { this.wantToss = false; a.pitch = clamp(d * 0.012, 0, 0.35); g.toss(a, clamp(d / 17, 0.55, 1.15)); }
    const h = this.home; if (!this.vis && h && gapTo(this.last, h) > BOSS.keep + 6) { this.target = this.goal = null; return; }   // let them go
    if (!this.vis) { // go and see where they went
      this.track = Math.max(0, this.track - dt); if (!this.goal || this.goal.type !== 'hunt' || hyp(this.goal.lx - this.last.x, this.goal.lz - this.last.z) > 4) { const L = this.last, q = this.w?.round && d > 9 ? this.side * 7 : 0, x = L.x + ((L.z - a.z) / (d || 1)) * q, z = L.z - ((L.x - a.x) / (d || 1)) * q, j = q ? n.nearest(x, L.y, z, 3) : -1; this.#setGoal({ type: 'hunt', x: j < 0 ? L.x : n.x[j], y: j < 0 ? L.y : n.y[j], z: j < 0 ? L.z : n.z[j], lx: L.x, lz: L.z }); } this.#follow(dt, false); this.#turn(Math.atan2(a.x - this.last.x, a.z - this.last.z), 0, 6, dt); if (this.path === null && !this.goal) this.target = null; return;
    }
    this.#aim(dt, t, d); if (!G) { if (d < 2.2) { i.press = true; } this.#steer(t.x, t.z, true, dt, false); return; }
    // Keep to the gun's favourite distance and never stand still for long.
    const w = this.w, far = w && !(G.pellets && w.near > 1) ? w.near : 1, lo = G.range[0] * far, hi = G.range[1] * Math.min(far, 1.25), fx = (p.x - a.x) / (d || 1), fz = (p.z - a.z) / (d || 1), step = this.act?.move; let push = d > hi * 0.95 ? 0.9 : d < lo ? -0.8 : Math.sin(g.t * 0.6 + this.phase) * 0.25; if (step === 'press' && d > 7) push = 0.9; else if (step === 'keep' && d < hi * 0.8) push = -0.7; else if (step === 'circle' && d > lo && d < hi) push = 0.1; if ((this.sideT -= dt) < 0) { this.sideT = r.range(0.5, 1.5); if (r() < 0.6) this.side *= -1; this.still = d > 26 && r() < (w?.far ? 0.6 : step === 'circle' ? 0 : 0.4); this.low = d > 16 && r() < 0.3; }
    const sd = this.still ? 0 : this.side * (d < 12 ? 1 : 0.8) * (w?.side ?? 1); let mx = fx * push - fz * sd, mz = fz * push + fx * sd; const out = h ? gapTo(a, h) : 0; if (out > BOSS.keep) { mx = mx * 0.4 + (h.x - a.x) / out; mz = mz * 0.4 + (h.z - a.z) / out; } else if (h) { const S = g.tide, q = hyp(a.x - S.x, a.z - S.z) || 1; if (q > S.r - 7) { mx = mx * 0.4 + (S.x - a.x) / q; mz = mz * 0.4 + (S.z - a.z) / q; } } const l = hyp(mx, mz); if (l > 0.15) { mx /= l; mz /= l; const x = a.x + mx * 1.5, z = a.z + mz * 1.5, q = n.nearest(x, a.y, z, 1), S = g.tide; if (q < 0 || hyp(n.x[q] - x, n.z[q] - z) > 1.25 || Math.abs(n.y[q] - a.y) > 1.6 || hyp(x - S.x, z - S.z) > S.r - 1.5) { this.side *= -1; this.sideT = 0.5; } else { i.mx = mx; i.mz = mz; } }
    i.crouch = this.low; i.sprint = false; if ((this.hop -= dt) < 0) { this.hop = r.range(1.4, 5) / this.k.burst; if (d < 24 && r() < 0.5) i.jump = true; }
  }
}
