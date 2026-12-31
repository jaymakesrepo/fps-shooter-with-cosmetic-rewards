// The rules of a match: moving, shooting, looting, the closing sea, and who is left.
// Nothing here draws or makes noise. It reports what happened through `events`.
import { R, segTri } from './bvh.js';
import { about, AMMO, AMMO_IDS, ARMS, BAG, BOSS, CHARGE, CREW, GUNS, GUN_IDS, HEALS, ITEMS, ITEM_IDS, KNIFE, NAMES, PEOPLE, personOf, RINGS, SKILL, TIDE, TIERS, WALL } from './data.js';
import { Brain } from './bots.js';
import { blades, limitOf, STANDARD } from './rules.js';
import { PLACES, R0 } from './terrain.js';
import { angDiff, clamp, damp, hyp, lerp, rng, sat, TAU } from './util.js';

export const STAND = 1.75, DUCK = 1.15, RAD = 0.35, ROOM = 0.9;
const GRAV = 18, STEP = 0.52, WALK = 5, RUN = 7.6, CREEP = 2.6, AIM = 3.3, JUMP = 6.4;
export const eyeOf = (a) => a.y + a.h - 0.13;
// With a crew, a diver who is beaten goes down first ('felled') and can be helped up. Up: on their feet, or still in the bell.
export const up = (a) => a.alive && a.state !== 'felled';
const there = (a) => a.alive && (a.state === 'live' || a.state === 'felled');
const HIT = { t: 0, nx: 0, ny: 0, nz: 0, surf: 0 }, N3 = { x: 0, y: 0, z: 0 };

export class Actor {
  constructor(id, name, suitId) {
    Object.assign(this, { id, name, suitId, skin: '', you: false, alive: true, state: 'bell', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, h: STAND, ground: true, surf: 0, crouch: false, slideT: 0, slideCool: 0, hp: 100, suit: 50, most: [100, 100], big: 1, knife: KNIFE.plain, aim: null });   // aim: which way your shots go, when that is not straight from your eyes: see shoulder.js
    Object.assign(this, { bag: Array(BAG.size).fill(null), cur: 0, ammo: Object.fromEntries(AMMO_IDS.map((k) => [k, 0])), cool: 0, reloadT: 0, equipT: 0, bloom: 0, ads: 0, shotT: 9, aimT: 0, slashT: 0, hitAt: -1, use: null, useT: 0, throwT: 0, mantle: null, coyote: 0, jumpBuf: 0, walked: 0, flinch: 0, reelT: 0, cheer: 0 });
    this.in = { mx: 0, mz: 0, jump: false, hold: false, crouch: false, sprint: false, fire: false, press: false, ads: false, reload: false };
    for (const k in BAG.start) this.bag[BAG.home[k]] = { kind: k, n: BAG.start[k] };
    this.crew = id; this.mates = []; this.still = true; this.air = 0; this.falls = 0; this.fellT = -99; this.blame = null; this.helper = null; this.aid = 0; this.aidT = -99;   // still: this crew is in the match. aid: how far a helper got, so that the next one can carry on
    this.stats = { kills: 0, boss: 0, helped: 0, damage: 0, shots: 0, hits: 0, heads: 0, chests: 0, tossed: 0, healed: 0, far: 0, slid: 0, leapt: 0, early: 0, vents: 0, walls: 0, by: {}, killsBy: {} };
    Object.assign(this, { squad: id, lives: 1, back: 0, extra: 0, scoredT: 0, rung: -1, fastT: -1, highT: -1, safeT: -1, weak: false });   // for game modes. squad: who you come down with. lives: this one included. back: when you are on your way again, after being reeled in. extra: what you scored without doing it. safeT: nobody can hurt you until then
    this.place = 0; this.lastBy = null; this.lastT = -99; this.loud = -99; this.kick = 0; this.kickX = 0; this.outside = 0; this.landedAt = -1;
  }
  // cur: the place in the bag that is in your hands, 0 for the knife. slot: the gun there, if it is a gun.
  get slot() { const s = this.cur ? this.bag[this.cur] : null; return s?.kind === 'gun' ? s : null; }
  get gun() { return this.state === 'live' ? this.slot?.id || null : null; }
  get guns() { return this.bag.filter((s) => s?.kind === 'gun'); }
  has(kind) { for (const s of this.bag) if (s?.kind === kind) return s.n; return 0; }   // how many of an item
  get tier() { return this.slot?.tier || 0; }
  get finish() { return this.slot?.finish || ''; }
}

// The first names out of the hat are your crew's, so the lobby can know them before the dive.
const draw = (r, skin) => ({ names: r.shuffle(NAMES.filter((k) => k !== personOf(skin)?.name)), suits: r.shuffle([...Array(19).keys()]) }), faceFor = (name, guest) => PEOPLE.find((p) => p.name === name && about(p, guest))?.id || '';
export const matesOf = (seed, skin, guest) => draw(rng(seed), skin).names.slice(1, CREW.size).map((name) => ({ name, skin: faceFor(name, guest), suitId: CREW.suits[0] }));

export class Game {
  constructor({ T, W, nav, seed = (Math.random() * 1e9) | 0, skill = 'choppy', you = true, finish = {}, landed = false, crews = false, skin = '', guest = '', rules: R = STANDARD }) {
    Object.assign(this, { R, blades: blades(R), limit: limitOf(R), due: [], begun: false, why: '', want: 0, star: null, shine: 1, last: R.goal === 'last' && R.lives && R.theirs ? TIDE.length : 3, T, W, nav, b: W.bvh, r: rng(seed), skill: SKILL[skill] || SKILL.choppy, pacing: skill, t: 0, clock: 0, over: false, overT: 0, ahead: 0, eager: 0, events: [], loot: [], chests: [], solids: [], throws: [], lootId: 1, finish, damageScale: 1, boss: null });
    nav.unblockAll(); this.#landable();
    // Whoever you are, nobody else goes by that name. The rest look the way they are called. guest: the only season diver who does so too; the others are in brass until their season.
    if (R.team !== 'any') crews = R.team === 'crew'; const { names, suits } = draw(this.r, skin), n = crews ? Math.max(2 * CREW.size, R.divers - (R.divers % CREW.size)) : R.divers; this.actors = []; this.you = null;
    if (you) { const a = new Actor(0, 'You', 19); a.you = true; a.skin = skin; this.you = a; this.actors.push(a); }
    while (this.actors.length < n) { const i = this.actors.length, a = new Actor(i, names[i % names.length], suits[i % 19]); a.skin = faceFor(a.name, guest); a.brain = new Brain(this, a); this.actors.push(a); }
    this.alive = n; this.crews = crews ? n / CREW.size : 0; this.left = this.crews || n; this.order = null;   // left: crews still in it, or divers when everybody is alone
    if (crews) for (const a of this.actors) { a.crew = a.squad = Math.floor(a.id / CREW.size); a.suitId = CREW.suits[a.crew]; } for (const a of this.actors) a.mates = this.actors.filter((o) => o !== a && o.crew === a.crew);
    // All against you: the others are on one side, but each of them counts, and nobody helps them up.
    if (R.sides === 'you') { const L = this.actors.filter((a) => a.crew); for (const a of L) { a.crew = 1; a.mates = []; } this.left = 1 + L.length; }
    for (const a of this.actors) { const n = a.crew && R.theirs !== 'same' ? R.theirs : R.lives; a.lives = n || Infinity; a.most = [R.hp, 100]; a.hp = R.hp; a.suit = R.suit; } this.many = this.actors.some((a) => a.lives > 1);
    const c = this.r() * TAU, d = this.r() * 6; this.tide = { x: 0, z: 0, r: R0, phase: 0, mode: 'hold', left: TIDE[0].hold, from: { x: 0, z: 0, r: R0 }, to: this.#nextRing(Math.cos(c) * d, Math.sin(c) * d, R0, TIDE[0].r) }; if (!R.sea) Object.assign(this.tide, { mode: 'still', to: { x: 0, z: 0, r: R0 } });
    this.#stock(); this.#crown(guest); this.#release(landed);
  }
  emit(type, data = {}) { this.events.push({ type, ...data }); }

  // ---- the boss ---------------------------------------------------------------
  // The last of the rivals, or, with crews, the first of one of the other crews, which makes the rest of it the guard.
  // Everybody with a face of their own is still there: whoever is missing takes the place of somebody in brass. The place is one that the sea leaves dry the first time it closes.
  #crown(guest) {
    const { r, tide } = this, a = this.R.boss ? (this.boss = this.actors[this.crews ? CREW.size * r.int(1, this.crews - 1) : this.actors.length - 1]) : null, dry = PLACES.filter((p) => hyp(p.x - tide.to.x, p.z - tide.to.z) < tide.to.r - 10 && hyp(p.x, p.z) < 100);
    for (const { id, name } of PEOPLE.filter((k) => about(k, guest))) if (!this.actors.some((o) => o !== a && o.skin === id)) { const o = this.actors.findLast((o) => o !== a && !o.you && !o.skin && o.crew !== this.you?.crew); if (o) Object.assign(o, { name, skin: id }); }
    if (!a) return;
    const p = r.pick(dry.length ? dry : PLACES.slice(0, 1)), n = this.landing(p.x, p.z); [a.hp, a.suit] = a.most = this.skill.boss.map((v) => v * this.R.boss); Object.assign(a, { lives: 1, name: BOSS.name, skin: BOSS.skin, big: BOSS.big, post: { id: p.id, x: this.nav.x[n], y: this.nav.y[n], z: this.nav.z[n], node: n } });
  }
  // Out of the bell with everything ready.
  #arm(a) {
    a.bag.fill(null); if (!this.blades) BOSS.guns.forEach(([id, tier], i) => { a.bag[i + 1] = { kind: 'gun', id, tier, mag: GUNS[id].mag, finish: '' }; }); for (const k in BOSS.items) a.bag[BAG.home[k]] = { kind: k, n: BOSS.items[k] }; Object.assign(a.ammo, BOSS.ammo); a.cur = this.blades ? 0 : 1;
  }

  // ---- game modes: see rules.js ----------------------------------------------------------
  // What everybody has when they step out of the bell, the first time and every other time.
  #outfit(a) { const { R } = this; if (R.ammo) for (const k of AMMO_IDS) a.ammo[k] = AMMO[k].max; if (R.gear) this.#hand(a, R.gear === 'any' ? this.r.pick(this.#any) : R.gear); }
  get #any() { return this.R.guns.length ? this.R.guns : ARMS; }
  // A gun straight into the hand, with something to put in it. If the bag is full of guns it takes the place of the one being held.
  #hand(a, id, tier = 1) {
    const G = GUNS[id], have = a.bag.findIndex((s) => s?.kind === 'gun' && s.id === id), k = have > 0 ? have : a.guns.length < BAG.guns ? this.#place(a, 'gun') : a.cur || a.bag.findIndex((s) => s?.kind === 'gun'); if (k <= 0) return;
    if (have > 0) a.bag[k].mag = G.mag; else a.bag[k] = { kind: 'gun', id, tier, mag: G.mag, finish: (a.you && this.finish[id]) || '' }; a.ammo[G.ammo] = Math.min(AMMO[G.ammo].max, a.ammo[G.ammo] + AMMO[G.ammo].tin * 2); a.cur = k; a.reloadT = 0; a.equipT = 0.32; a.ads = 0; this.emit('equip', { a });
  }
  // Something has happened that this mode may have an answer to. It follows a moment later, so that one thing can lead to another without end or muddle.
  #when(on, a = null, at = a) { for (const b of this.R.when) if (b.on === on) for (const o of a ? [a] : b.then === 'tide' ? [null] : this.actors) this.due.push({ then: b.then, a: o, x: at?.x, y: at?.y, z: at?.z, t: this.t + 0.05 }); }
  #then({ then: k, a, x, y, z }) {
    if (k === 'tide') { if (this.tide.mode === 'hold') this.tide.left = Math.max(0.5, this.tide.left - 15); return; } if (k === 'boom') { this.#boom({ x, y: y + 0.4, z, a, blast: { how: 'charge', dmg: CHARGE.dmg, r: CHARGE.r, wall: CHARGE.wall } }); return; }
    if (k === 'point') { this.#scores(a, 1); if (a.you) this.emit('given', { a, what: k }); return; } if (!there(a) || a.state === 'felled' || (a === this.boss && k !== 'heal' && k !== 'suit' && k !== 'fast')) return;
    if (k === 'heal' || k === 'full') a.hp = Math.min(a.most[0], a.hp + (k === 'full' ? 999 : 50)); if (k === 'suit' || k === 'full') a.suit = Math.min(a.most[1], a.suit + (k === 'full' ? 999 : 50));
    if (k === 'ammo') { for (const s of a.guns) { s.mag = GUNS[s.id].mag; a.ammo[GUNS[s.id].ammo] = AMMO[GUNS[s.id].ammo].max; } a.reloadT = 0; } else if (k === 'fast') a.fastT = this.t + 10; else if (k === 'high') a.highT = this.t + 10;
    else if (ITEMS[k]) { const s = a.bag.find((q) => q?.kind === k), n = k === 'med' ? 1 : 2, i = s ? 0 : this.#place(a, k); if (s) s.n = Math.min(ITEMS[k].max, s.n + n); else if (i > 0) a.bag[i] = { kind: k, n }; }
    else if (k === 'next') { a.rung++; a.bag = a.bag.map((s) => (s?.kind === 'gun' ? null : s)); a.cur = 0; const L = this.#any; this.#hand(a, L[a.rung % L.length], Math.min(3, Math.floor(a.rung / L.length) + 1)); } else if (k === 'any') this.#hand(a, this.r.pick(this.#any)); else if (GUNS[k]) this.#hand(a, k);
    if (a.you) this.emit('given', { a, what: k });
  }
  // Whoever has won while on the way up, or back down, gets to stand on the ground for it.
  #stand(a) { a.back = 0; if (a.state === 'bell') { this.#touch(a); return; } if (!a.alive) this.alive++; Object.assign(a, a.spot, { alive: true, state: 'live', hp: a.most[0], ground: true, vx: 0, vy: 0, vz: 0, reelT: 0 }); this.emit('stand', { a }); }
  // The plain kind of dive, where everybody has one life and the last one in has won.
  get lasting() { return this.R.goal === 'last' && this.R.sides === 'all' && !this.many; }
  // What a crew, or a diver without one, has got toward the goal, and who has the most: whoever got there first.
  score(a) { const k = this.R.goal === 'chests' ? 'chests' : 'kills'; let n = a.stats[k] + a.extra; for (const m of a.mates) n += m.stats[k] + m.extra; return n; }
  leader(not = null) { let best = null, bs = -1, bt = 0; for (const a of this.actors) { if (!a.still || a.crew === not?.crew || a === this.boss) continue; const s = this.score(a), t = Math.max(a.scoredT, ...a.mates.map((m) => m.scoredT)); if (s > bs || (s === bs && t < bt)) { best = a; bs = s; bt = t; } } return best; }
  #scores(a, n = 0) { a.extra += n; a.scoredT = this.t; const { R } = this; if ((R.goal === 'reels' || R.goal === 'chests') && a.still && a !== this.boss && this.score(a) >= R.n) this.#finish(a, 'score'); }
  #timeUp() { const { R, you } = this; this.#finish(R.goal === 'boss' ? this.boss : R.goal === 'stay' && you?.still ? you : this.leader(), 'time'); }
  // Out of the water again, somewhere dry and well away from the others, or beside the crew.
  #again(a) {
    const { nav, r } = this, S = this.tide.to, m = a.mates.find(up), old = a.bell.solid, i = this.solids.indexOf(old); if (i >= 0) { this.solids.splice(i, 1); this.#reopen(old, 1.75); }
    const foes = this.actors.filter((o) => o.alive && o.crew !== a.crew && o.state === 'live'); let node = -1, far = -1; for (let k = 0; k < 12 && far < 34; k++) { const q = r() * TAU, d = m ? r.range(5, 13) : Math.sqrt(r()) * Math.max(3, Math.min(S.r, 105) * 0.82), c = m || S, n = this.landing(c.x + Math.cos(q) * d, c.z + Math.sin(q) * d); let gap = 60; for (const o of foes) gap = Math.min(gap, hyp(o.x - nav.x[n], o.z - nav.z[n])); if (gap > far) { far = gap; node = n; } }
    const x = nav.x[node], z = nav.z[node], y = nav.y[node] + (a.you ? 92 : r.range(95, 125)); Object.assign(a, { alive: true, state: 'bell', back: 0, hp: a.most[0], suit: this.R.suit, falls: 0, blame: null, lastBy: null, use: null, useT: 0, reloadT: 0, cur: 0, ads: 0, slideT: 0, mantle: null, flinch: 0, outside: 0, weak: false, x, y, z, vx: 0, vy: 0, vz: 0, pitch: 0 }); this.alive++;
    a.bell = { x, z, y, sx: x, sz: z, sy: y, yaw: r() * TAU, tx: 0, tz: 0, falling: true, node: a.you ? -1 : node, t: 0 }; a.bag.fill(null); for (const k in BAG.start) a.bag[BAG.home[k]] = { kind: k, n: BAG.start[k] }; for (const k of AMMO_IDS) a.ammo[k] = 0; a.in.fire = a.in.press = a.in.crouch = a.crouchKey = false;
    const b = a.brain; if (b) { b.goal = b.path = b.target = b.heard = b.bad = null; b.vis = false; b.fleeing = 0; } this.emit('back', { a });
  }

  // ---- setting out ------------------------------------------------------------
  // Which nav points have open sky and room for a bell?
  #landable() {
    const { nav, b } = this; if (nav.land) return;
    nav.land = new Uint8Array(nav.n);
    for (let i = 0; i < nav.n; i++) { const x = nav.x[i], y = nav.y[i], z = nav.z[i]; if (hyp(x, z) > 134 || nav.cost[i] > 0.6) continue; if (b.any(x - 1.35, y + 0.35, z - 1.35, x + 1.35, y + 3, z + 1.35)) continue; if (b.ray(x, y + 1, z, 0, 1, 0, 60, HIT) || this.T.slope(x, z) > 0.55) continue; nav.land[i] = 1; }
  }
  landing(x, z, reach = 14, avoid = null) {
    const { nav } = this; let best = -1, bd = 1e9;
    for (let i = 0; i < nav.n; i++) if (nav.land[i] && !nav.blocked[i]) { const dx = nav.x[i] - x, dz = nav.z[i] - z, d = dx * dx + dz * dz; if (d < bd && !avoid?.some((j) => hyp(nav.x[j] - nav.x[i], nav.z[j] - nav.z[i]) < 5)) { bd = d; best = i; } }
    return best >= 0 && (bd < reach * reach || reach > 90) ? best : best;
  }
  #nextRing(x, z, r, nr) {
    for (let i = 0; i < 40; i++) { const a = this.r() * TAU, d = Math.sqrt(this.r()) * (r - nr) * 0.8, nx = x + Math.cos(a) * d, nz = z + Math.sin(a) * d; if (hyp(nx, nz) + Math.min(nr, 30) > 118) continue; if (nr < 40 && (this.T.slope(nx, nz) > 0.5 || this.b.any(nx - 4, this.T.height(nx, nz) + 2.6, nz - 4, nx + 4, this.T.height(nx, nz) + 40, nz + 4))) continue; return { x: nx, z: nz, r: nr }; }
    return { x: x * 0.8, z: z * 0.8, r: nr };
  }
  #stock() {
    const { r, W, R } = this, open = r.shuffle(W.chests.map((_, i) => i)).slice(0, R.loot < 1 ? 0 : R.loot > 1 || R.goal === 'chests' ? 99 : Math.min(34, W.chests.length)); if (!R.loot) return;
    for (const i of open) { const c = W.chests[i]; const o = { kind: 'chest', x: c.x, y: c.y, z: c.z, yaw: c.yaw, hw: 0.52, hd: 0.34, h: 0.7, open: false, t: 0, id: this.chests.length }; this.chests.push(o); this.solids.push(o); }
    for (const s of r.shuffle([...W.spots]).slice(0, R.loot > 1 ? 130 : 84)) {
      const k = r.weighted([['gun', 46], ['ammo', 16], ['small', 9], ['big', 5], ['wrap', 9], ['med', 4], ['charge', 7], ['wall', 8]]);
      const g = k === 'gun' && this.#rollGun(0); if (g) { this.drop({ kind: 'gun', gun: g.id, tier: g.tier, mag: GUNS[g.id].mag }, s.x, s.y, s.z); const am = GUNS[g.id].ammo; if (r() < 0.7) this.drop({ kind: 'ammo', ammo: am, n: AMMO[am].tin }, s.x + 0.75, s.y, s.z + 0.35); } else this.drop(this.#pack(k === 'gun' ? 'small' : k), s.x, s.y, s.z);
    }
  }
  // The launcher is rare, and never one of the plain ones.
  #rollGun(luck) { const { r } = this, may = this.R.guns; if (!may.length) return null; const tier = r.weighted(luck ? [[0, 14], [1, 42], [2, 30], [3, 14]] : [[0, 52], [1, 33], [2, 12], [3, 3]]), id = r.weighted([['minnow', luck ? 10 : 26], ['sprat', 24], ['marlin', 24], ['grouper', 20], ['longfin', luck ? 16 : 9], ['mako', luck ? 7 : 2]].filter(([id]) => may.includes(id))); return { id, tier: GUNS[id].swim ? Math.max(2, tier) : tier }; }
  #pack(k) { const { r } = this, L = k === 'ammo' && ['light', 'light', 'light', 'heavy', 'heavy', 'heavy', 'shells', 'shells', 'bolts', 'bolts', 'torps'].filter((a) => !this.blades && ((this.kinds ??= new Set(this.#any.map((id) => GUNS[id].ammo))).has(a))); if (L?.length === 0) k = 'wrap'; if (k === 'ammo') { const a = r.pick(L); return { kind: 'ammo', ammo: a, n: AMMO[a].tin }; } return { kind: k, n: k === 'wall' || k === 'wrap' || k === 'small' ? 2 : 1 }; }
  drop(o, x, y, z, from = null) { if (this.loot.length > 180) this.loot.shift(); const l = { id: this.lootId++, x, y, z, born: this.t, from, tier: 0, n: 1, claim: 0, ...o }; this.loot.push(l); return l; }
  // Throw things out in a fan, onto ground you can reach.
  scatter(list, x, y, z, yaw = null, r0 = 1.25) {
    list.forEach((o, i) => { const a = yaw === null ? (i / list.length) * TAU + 0.6 : yaw + (i - (list.length - 1) / 2) * 0.62; let k = r0 + (i % 2) * 0.35, px = x + Math.sin(a) * k, pz = z + Math.cos(a) * k; if (this.b.ray(x, y + 0.6, z, Math.sin(a), 0, Math.cos(a), k + 0.3, HIT)) { k = Math.max(0, HIT.t - 0.35); px = x + Math.sin(a) * k; pz = z + Math.cos(a) * k; } this.drop(o, px, this.floorAt(px, pz, y + 0.9), pz, { x, y: y + 0.5, z }); });
  }

  #release(landed) {
    const { r, nav, W, boss } = this, used = [], hot = [...W.chests, ...W.spots], home = [], B = boss ? [boss, ...boss.mates] : [];
    for (const a of [...B, ...this.actors.filter((o) => !B.includes(o))]) { // the boss has the first choice
      let node = -1, H = null;
      if (this.crews) { // a crew comes down together, well away from the others
        if (!(H = home[a.squad])) for (let k = 0; k < 60; k++) { const h = a === boss ? a.post : r.pick(hot), n = this.landing(h.x, h.z); H = home[a.squad] = { x: nav.x[n], z: nav.z[n], q: r() * TAU, d: r.range(15, 55), y: r.range(208, 255) }; if (home.every((o) => o === H || hyp(o.x - H.x, o.z - H.z) > 60 - k * 0.6)) break; }
        if (a === boss) node = a.post.node; else for (let k = 0; k < 30; k++) { const q = r() * TAU, d = r.range(4, 9 + k * 0.5); node = this.landing(H.x + Math.cos(q) * d, H.z + Math.sin(q) * d); if (used.every((u) => hyp(nav.x[u] - nav.x[node], nav.z[u] - nav.z[node]) > 5.5)) break; }
      } else if (a === boss) node = a.post.node; else for (let k = 0; k < 40; k++) { const h = r.pick(hot), q = r() * TAU, d = r.range(2, 13); node = this.landing(h.x + Math.cos(q) * d, h.z + Math.sin(q) * d); if (used.every((u, i) => hyp(nav.x[u] - nav.x[node], nav.z[u] - nav.z[node]) > (i ? 15 : 28))) break; }
      used.push(node); const lx = nav.x[node], lz = nav.z[node], q = H ? H.q : r() * TAU, d = H ? H.d : r.range(10, 60);
      a.bell = { x: lx + Math.cos(q) * d, z: lz + Math.sin(q) * d, y: H ? H.y + r.range(-5, 5) : r.range(205, 262), sx: 0, sz: 0, yaw: r() * TAU, tx: 0, tz: 0, falling: true, node, t: 0 }; a.bell.sx = a.bell.x; a.bell.sz = a.bell.z; a.bell.sy = a.bell.y;
      if (a.you) Object.assign(a.bell, { x: Math.cos(q) * 34, z: Math.sin(q) * 34, y: 232, node: -1 }); else if (this.you?.mates.includes(a)) { const w = q + (a.id * TAU) / 3, b = this.you.bell, off = [Math.cos(w) * 9.5, r.range(-1.5, 2), Math.sin(w) * 9.5]; Object.assign(a.bell, { off, x: b.x + off[0], y: b.y + off[1], z: b.z + off[2] }); } a.x = a.bell.x; a.y = a.bell.y; a.z = a.bell.z; a.yaw = a.you ? Math.atan2(a.bell.x, a.bell.z) : a.bell.yaw;
      if (landed) { a.bell.x = lx; a.bell.z = lz; this.#touch(a); }
    }
    if (landed) { this.t = 40; this.clock = 30; this.tide.left -= 30; for (const a of this.actors) { const g = a !== boss && this.#rollGun(1); if (!g) continue; const am = GUNS[g.id].ammo; a.bag[1] = { kind: 'gun', id: g.id, tier: g.tier, mag: GUNS[g.id].mag, finish: '' }; a.cur = 1; a.ammo[am] = Math.min(60, AMMO[am].max); } }
  }
  #fall(a, dt) {
    const b = a.bell; b.t += dt;
    if (a.you) {
      const i = a.in, sp = i.sprint || i.hold ? 34 : 24, k = 21; b.vx = damp(b.vx || 0, i.mx * k, 2.6, dt); b.vz = damp(b.vz || 0, i.mz * k, 2.6, dt); b.x += b.vx * dt; b.z += b.vz * dt; b.vy = damp(b.vy || 24, sp, 3, dt); b.y -= b.vy * dt; const d = hyp(b.x, b.z); if (d > 132) { b.x *= 132 / d; b.z *= 132 / d; } b.yaw += dt * 0.35;
      b.node = this.landing(b.x, b.z); const g = this.nav.y[b.node], near = sat((62 - (b.y - g)) / 55); b.x = damp(b.x, this.nav.x[b.node], near * 6, dt); b.z = damp(b.z, this.nav.z[b.node], near * 6, dt); b.tx = damp(b.tx, b.vz * 0.012 * (1 - near), 3, dt); b.tz = damp(b.tz, -b.vx * 0.012 * (1 - near), 3, dt);
    } else if (b.off) { // your crew keeps station on your bell all the way down
      const { nav } = this, y = this.you.bell, [ox, oy, oz] = b.off; if ((b.k = (b.k || 0) - dt) < 0 || nav.blocked[b.node]) { b.k = 0.2; if (y.falling || nav.blocked[b.node]) b.node = this.landing(nav.x[y.node] + ox * 0.9, nav.z[y.node] + oz * 0.9, 14, [this.you, ...this.you.mates].filter((m) => m !== a && m.bell.node >= 0).map((m) => m.bell.node)); }
      b.y = y.falling ? y.y + oy : b.y - 24 * dt; const near = sat((62 - (b.y - nav.y[b.node])) / 55), k = 5 + near * 9; b.x = damp(b.x, lerp(y.x + ox, nav.x[b.node], near), k, dt); b.z = damp(b.z, lerp(y.z + oz, nav.z[b.node], near), k, dt); b.tx = damp(b.tx, y.tx, 3, dt); b.tz = damp(b.tz, y.tz, 3, dt); b.yaw += dt * 0.3;
    } else { const g = this.nav.y[b.node]; b.y -= 24 * dt; const q = sat((b.sy - b.y) / (b.sy - g)), e = 1 - (1 - q) ** 2; b.x = lerp(b.sx, this.nav.x[b.node], e); b.z = lerp(b.sz, this.nav.z[b.node], e); b.tx = (1 - q) * 0.12 * Math.sin(b.t * 2 + a.id); b.tz = (1 - q) * 0.12 * Math.cos(b.t * 1.7 + a.id); }
    a.x = b.x; a.y = b.y; a.z = b.z; if (b.y <= this.nav.y[b.node] + 0.02) this.#touch(a);
  }
  #touch(a) {
    const b = a.bell, n = b.node < 0 ? (b.node = this.landing(b.x, b.z)) : b.node; b.x = this.nav.x[n]; b.z = this.nav.z[n]; b.y = this.nav.y[n] - 0.05; b.tx = b.tz = 0; b.falling = false;
    this.solids.push((b.solid = { kind: 'bell', x: b.x, y: b.y, z: b.z, r: 1.27, h: 2.62, yaw: 0 })); this.nav.block(b.x, b.z, 1.75, true);
    let best = a.yaw, bx = b.x, bz = b.z; for (let k = 0; k < 12; k++) { const q = a.yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.55, x = b.x - Math.sin(q) * 1.85, z = b.z - Math.cos(q) * 1.85, y = this.floorAt(x, z, b.y + 1.2); if (Math.abs(y - b.y) < 0.9 && this.fits(x, y, z, STAND)) { best = q; bx = x; bz = z; break; } }
    a.x = bx; a.z = bz; a.y = this.floorAt(bx, bz, b.y + 1.2); a.yaw = best; a.vx = a.vy = a.vz = 0; a.state = 'live'; a.ground = true; const first = a.landedAt < 0; if (first) a.landedAt = this.t; else a.safeT = this.t + 2.5; if (a === this.boss) { this.#arm(a); Object.assign(a.post, { x: a.x, y: a.y, z: a.z }); } else this.#outfit(a); this.emit('land', { a, x: b.x, y: b.y, z: b.z, again: !first }); this.#when(first ? 'start' : 'back', a);
  }

  // ---- geometry questions -----------------------------------------------------
  // Highest thing to stand on at (x,z) that is not above y.
  floorAt(x, z, y) {
    let f = this.T.height(x, z); if (this.b.ray(x, y, z, 0, -1, 0, Math.max(0.1, y - f + 0.02), HIT) && HIT.ny > 0.6) f = Math.max(f, y - HIT.t); else if (f > y) return f;
    for (const s of this.solids) { const top = s.y + (s.kind === 'wall' ? s.h * s.up : s.h); if (top > f && top <= y && this.#over(s, x, z, 0.05)) f = top; }
    return f;
  }
  #over(s, x, z, m) { const dx = x - s.x, dz = z - s.z; if (s.r) return dx * dx + dz * dz < (s.r + m) ** 2; const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return Math.abs(dx * c - dz * n) < s.hw + m && Math.abs(dx * n + dz * c) < s.hd + m; }
  // Is there room for a diver of height h standing at this point?
  fits(x, y, z, h, r = RAD - 0.03) {
    const top = y + h - r, bot = Math.min(y + STEP + r, top); if (this.b.query(x - r, bot - r, z - r, x + r, top + r, z + r, (i) => { segTri(x, bot, top, z, this.b.t, i * 9); return R[4] < r * r; })) return false;
    for (const s of this.solids) if (s.y + (s.kind === 'wall' ? s.h * s.up : s.h) > y + STEP && s.y < y + h && this.#over(s, x, z, r)) return false;
    return true;
  }
  solidRay(s, ox, oy, oz, dx, dy, dz, max) {
    const px = ox - s.x, pz = oz - s.z, y0 = s.y - 0.1, y1 = s.y + (s.kind === 'wall' ? s.h * s.up : s.h);
    if (s.r) {
      const a = dx * dx + dz * dz, b = px * dx + pz * dz, c = px * px + pz * pz - s.r * s.r; if (c > 0 && b > 0) return -1; const q = b * b - a * c; let t = -1; if (q > 0 && a > 1e-8) { t = (-b - Math.sqrt(q)) / a; const y = oy + dy * t; if (t > 0 && t < max && y > y0 && y < y1) { HIT.nx = (px + dx * t) / s.r; HIT.nz = (pz + dz * t) / s.r; HIT.ny = 0; return t; } }
      if (dy < 0 && oy > y1) { t = (y1 - oy) / dy; const x = px + dx * t, z = pz + dz * t; if (t < max && x * x + z * z < s.r * s.r) { HIT.nx = HIT.nz = 0; HIT.ny = 1; return t; } } return -1;
    }
    const c = Math.cos(s.yaw), n = Math.sin(s.yaw), lx = px * c - pz * n, lz = px * n + pz * c, ldx = dx * c - dz * n, ldz = dx * n + dz * c, o = [lx, oy - y0, lz], d = [ldx, dy, ldz], lo = [-s.hw, 0, -s.hd], hi = [s.hw, y1 - y0, s.hd]; let t0 = 0, t1 = max, ax = -1, sg = 1;
    for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-8) { if (o[i] < lo[i] || o[i] > hi[i]) return -1; continue; } let a = (lo[i] - o[i]) / d[i], b = (hi[i] - o[i]) / d[i], g = -1; if (a > b) { const q = a; a = b; b = q; g = 1; } if (a > t0) { t0 = a; ax = i; sg = g; } if (b < t1) t1 = b; if (t0 > t1) return -1; }
    if (ax < 0) return -1; const l = [0, 0, 0]; l[ax] = sg; HIT.nx = l[0] * c + l[2] * n; HIT.ny = l[1]; HIT.nz = -l[0] * n + l[2] * c; return t0;
  }
  // First thing a ray meets. Fills and returns `out`, or null.
  // bells: false looks straight through them, as the camera does.
  trace(ox, oy, oz, dx, dy, dz, max, skip = null, actors = true, bells = true) {
    let best = max, o = null; const q = this.T.ray(ox, oy, oz, dx, dy, dz, best);
    if (q >= 0) { best = q; this.T.normal(ox + dx * q, oz + dz * q, N3); o = { what: 'sand', t: q, nx: N3.x, ny: N3.y, nz: N3.z, surf: this.T.isPool(ox + dx * q, oz + dz * q) ? 6 : this.T.sample(ox + dx * q, oz + dz * q, 2) > 150 ? 1 : 0 }; }
    if (this.b.ray(ox, oy, oz, dx, dy, dz, best, HIT)) { best = HIT.t; o = { what: 'world', t: best, nx: HIT.nx, ny: HIT.ny, nz: HIT.nz, surf: HIT.surf }; }
    for (const s of this.solids) { if (!bells && s.kind === 'bell') continue; const ex = s.x - ox, ez = s.z - oz, al = ex * dx + ez * dz; if (al < -3 || al > best + 3) continue; const t = this.solidRay(s, ox, oy, oz, dx, dy, dz, best); if (t >= 0) { best = t; o = { what: 'solid', t, nx: HIT.nx, ny: HIT.ny, nz: HIT.nz, surf: s.kind === 'bell' ? 2 : 3, solid: s }; } }
    if (actors) for (const a of this.actors) { if (!there(a) || a.crew === skip?.crew) continue; const h = this.#hitActor(a, ox, oy, oz, dx, dy, dz, best); if (h) { best = h.t; o = h; } }
    return o;
  }
  #hitActor(a, ox, oy, oz, dx, dy, dz, max) {
    const ex = a.x - ox, ez = a.z - oz, al = ex * dx + (a.y + 0.9 - oy) * dy + ez * dz, w = a.big; if (al < -1 || al > max + 1) return null;
    const lat = (a.x - ox - dx * al) ** 2 + (a.z - oz - dz * al) ** 2 + (a.y + 0.9 - oy - dy * al) ** 2; if (lat > 1.6 * w * w) return null;
    const ball = (cx, cy, cz, r) => { const px = ox - cx, py = oy - cy, pz = oz - cz, b = px * dx + py * dy + pz * dz, c = px * px + py * py + pz * pz - r * r, q = b * b - c; if (q < 0) return -1; const t = -b - Math.sqrt(q); return t > 0 && t < max ? t : -1; };
    const th = ball(a.x, a.y + (a.h - 0.21) * w, a.z, 0.245 * w); if (th > 0) return { what: 'actor', a, head: true, t: th, nx: -dx, ny: -dy, nz: -dz, surf: 2 };
    // Body: an upright pill.
    const r = 0.3 * w, y0 = a.y + 0.28 * w, y1 = a.y + (a.h - 0.52) * w, A = dx * dx + dz * dz, px = ox - a.x, pz = oz - a.z, B = px * dx + pz * dz, C = px * px + pz * pz - r * r, q = B * B - A * C; let t = -1;
    if (q > 0 && A > 1e-9) { const k = (-B - Math.sqrt(q)) / A, y = oy + dy * k; if (k > 0 && k < max && y >= y0 && y <= y1) t = k; } if (t < 0) { const p = ball(a.x, y0, a.z, r), s = ball(a.x, y1, a.z, r); t = p > 0 && s > 0 ? Math.min(p, s) : Math.max(p, s); }
    return t > 0 ? { what: 'actor', a, head: false, t, nx: -dx, ny: -dy, nz: -dz, surf: 5 } : null;
  }
  // Clear line between two points?
  sight(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d < 0.01) return true; const x = dx / d, y = dy / d, z = dz / d;
    if (this.b.ray(ax, ay, az, x, y, z, d, HIT)) return false; const t = this.T.ray(ax, ay, az, x, y, z, d); if (t >= 0 && t < d - 0.05) return false;
    for (const s of this.solids) { const k = this.solidRay(s, ax, ay, az, x, y, z, d); if (k >= 0) return false; } return true;
  }

  // ---- movement -----------------------------------------------------------------
  #push(a) {
    const r = RAD; for (let it = 0; it < 3; it++) {
      const top = a.y + a.h - r, bot = Math.min(a.y + STEP + r, top); let hit = 0, nx = 0, ny = 0, nz = 0, dep = 0;
      this.b.query(a.x - r, bot - r, a.z - r, a.x + r, top + r, a.z + r, (i) => { segTri(a.x, bot, top, a.z, this.b.t, i * 9); if (R[4] >= r * r) return false; const d = Math.sqrt(R[4]), p = r - d; if (p <= dep) return false; let x = a.x - R[1], y = R[0] - R[2], z = a.z - R[3]; if (d < 1e-4) { x = -a.vx; y = 0; z = -a.vz; } const l = Math.sqrt(x * x + y * y + z * z) || 1; dep = p; nx = x / l; ny = y / l; nz = z / l; hit = 1; return false; });
      if (!hit) break;
      if (ny < -0.6) { a.y += ny * dep; if (a.vy > 0) a.vy = 0; if (a.ground) { a.x += nx * dep; a.z += nz * dep; } continue; }
      const l = hyp(nx, nz); if (l > 0.05) { nx /= l; nz /= l; dep = Math.min(dep / l, 0.3); } a.x += nx * (dep + 0.001); a.z += nz * (dep + 0.001); const vn = a.vx * nx + a.vz * nz; if (vn < 0) { a.vx -= nx * vn; a.vz -= nz * vn; }
    }
    for (const s of this.solids) {
      const top = s.y + (s.kind === 'wall' ? s.h * s.up : s.h); if (top <= a.y + STEP || s.y > a.y + a.h) continue; const dx = a.x - s.x, dz = a.z - s.z; if (dx * dx + dz * dz > 9) continue; let nx, nz, dep;
      if (s.r) { const d = hyp(dx, dz); if (d >= s.r + r) continue; nx = dx / (d || 1); nz = dz / (d || 1); dep = s.r + r - d; } else {
        const c = Math.cos(s.yaw), n = Math.sin(s.yaw), lx = dx * c - dz * n, lz = dx * n + dz * c, qx = clamp(lx, -s.hw, s.hw), qz = clamp(lz, -s.hd, s.hd); let ex = lx - qx, ez = lz - qz, d = hyp(ex, ez); if (d >= r) continue;
        if (d < 1e-4) { const px = s.hw - Math.abs(lx), pz = s.hd - Math.abs(lz); if (px < pz) { ex = Math.sign(lx) || 1; ez = 0; dep = px + r; } else { ex = 0; ez = Math.sign(lz) || 1; dep = pz + r; } } else { ex /= d; ez /= d; dep = r - d; } nx = ex * c + ez * n; nz = -ex * n + ez * c;
      }
      a.x += nx * dep; a.z += nz * dep; const vn = a.vx * nx + a.vz * nz; if (vn < 0) { a.vx -= nx * vn; a.vz -= nz * vn; }
    }
  }
  #ground(a) {
    const y = a.y + STEP + 0.08, reach = STEP + 0.08 + (a.ground ? 0.38 : 0.02); let f = this.T.height(a.x, a.z), sf = -1;
    for (let k = 0; k < 5; k++) { const ox = k ? [0.2, -0.2, 0, 0][k - 1] : 0, oz = k ? [0, 0, 0.2, -0.2][k - 1] : 0; if (this.b.ray(a.x + ox, y, a.z + oz, 0, -1, 0, reach, HIT) && HIT.ny > 0.6) { const h = y - HIT.t; if (h > f + 0.002) { f = h; sf = HIT.surf; } } }
    for (const s of this.solids) { const top = s.y + (s.kind === 'wall' ? s.h * s.up : s.h); if (top > f && top <= y && this.#over(s, a.x, a.z, 0.12)) { f = top; sf = s.kind === 'bell' ? 2 : 3; } }
    if (a.y <= f || (a.ground && a.vy <= 0.01 && a.y - f < 0.38)) { if (!a.ground) { a.fell = -a.vy; this.emit('thud', { a, v: -a.vy }); a.vy = 0; } a.lift = (a.lift || 0) + (f - a.y); a.y = f; if (a.vy < 0) a.vy = 0; a.ground = true; a.surf = sf >= 0 ? sf : this.T.isPool(a.x, a.z) ? 6 : this.T.sample(a.x, a.z, 2) > 150 ? 1 : 0; } else a.ground = false;
  }
  #travel(a, dt) {
    const n = Math.max(1, Math.ceil((Math.sqrt(a.vx * a.vx + a.vy * a.vy + a.vz * a.vz) * dt) / 0.22)), h = dt / n;
    for (let i = 0; i < n; i++) {
      const x = a.x, z = a.z, g0 = this.T.height(x, z); a.x += a.vx * h; a.z += a.vz * h; a.y += a.vy * h;
      if (a.ground && a.y < g0 + 0.3) { const g = this.T.height(a.x, a.z), d = hyp(a.x - x, a.z - z); if (g - g0 > d * 1.25 && d > 1e-5) { this.T.normal(a.x, a.z, N3); const l = hyp(N3.x, N3.z) || 1, nx = N3.x / l, nz = N3.z / l, vn = a.vx * nx + a.vz * nz; if (vn < 0) { a.vx -= nx * vn; a.vz -= nz * vn; } a.x = x + a.vx * h; a.z = z + a.vz * h; } }
      const d = hyp(a.x, a.z); if (d > 150) { a.x *= 150 / d; a.z *= 150 / d; }
      this.#push(a); this.#ground(a);
    }
  }
  // Divers make room for each other, so that no two stand in one spot. Whoever is on the ground gives way least, then you: nobody shoves your view about.
  #jostle(dt) {
    const L = this.actors, stands = (a) => there(a) && !a.mantle, firm = (a) => (a.state === 'felled' ? 2 : a.you ? 1 : 0);
    for (let i = 0; i < L.length; i++) { const a = L[i]; if (!stands(a)) continue; for (let j = i + 1; j < L.length; j++) { const o = L[j], dx = o.x - a.x, dz = o.z - a.z; if (Math.abs(dx) > ROOM || Math.abs(dz) > ROOM || Math.abs(o.y - a.y) > 1.5 || !stands(o)) continue; const d = hyp(dx, dz); if (d >= ROOM) continue;
      const k = Math.min(ROOM - d, 4 * dt), nx = d > 0.02 ? dx / d : Math.cos(a.id), nz = d > 0.02 ? dz / d : Math.sin(a.id), f = firm(a) - firm(o), w = f > 0 ? 0.1 : f < 0 ? 0.9 : 0.5; a.x -= nx * k * w; a.z -= nz * k * w; o.x += nx * k * (1 - w); o.z += nz * k * (1 - w); this.#push(a); this.#push(o); } }
  }
  // Pull yourself up onto something between knee and just above head height.
  mantle(a, fx, fz) {
    for (const d of [0.62, 0.85, 1.05]) {
      const x = a.x + fx * d, z = a.z + fz * d, y = this.floorAt(x, z, a.y + 2.35), up = y - a.y; if (up < 0.55 || up > 2.25 || !this.fits(x, y, z, DUCK)) continue;
      if (this.b.ray(a.x, a.y + 0.9, a.z, 0, 1, 0, up + 0.4, HIT) && HIT.t < up) continue; a.mantle = { t: 0, dur: 0.24 + up * 0.13, x0: a.x, y0: a.y, z0: a.z, x, y, z, fx, fz }; a.vx = a.vy = a.vz = 0; a.slideT = 0; this.emit('mantle', { a }); return true;
    } return false;
  }

  #walk(a, dt) {
    const i = a.in, fell = a.state === 'felled'; a.slideCool -= dt; if (fell) { i.crouch = a.crouchKey = true; i.sprint = i.jump = i.hold = false; }
    if (a.mantle) { const m = a.mantle; m.t += dt / m.dur; const q = sat(m.t), one = sat(q * 1.5), two = sat((q - 0.35) / 0.65), dn = m.y < m.y0 - 0.3, u = dn ? two : one, f = dn ? one : two; a.x = lerp(m.x0, m.x, f); a.z = lerp(m.z0, m.z, f); a.y = Math.max(lerp(m.y0, m.y, u * (2 - u)), this.T.height(a.x, a.z)); if (q >= 1) { a.mantle = null; a.ground = true; a.vx = m.fx * 3.4; a.vz = m.fz * 3.4; if (!this.fits(a.x, a.y, a.z, STAND)) { a.crouch = true; a.h = DUCK; } } return; }
    const sp = hyp(a.vx, a.vz), want = hyp(i.mx, i.mz), g = a.slot ? GUNS[a.slot.id] : null;
    a.running = i.sprint && want > 0.4 && !i.ads && !a.use && !i.crouch && !(i.fire && g) && (a.ground || a.running);
    if (i.crouch && !a.crouchKey && a.ground && sp > 6.1 && a.slideCool <= 0) { a.slideT = 0.85; a.slideCool = 1.1; const k = Math.max(10.4, sp * 1.1) / sp; a.vx *= k; a.vz *= k; this.emit('slide', { a }); } a.crouchKey = i.crouch;
    if (a.slideT > 0) { a.slidAt = this.t; a.slideT -= dt; if (!i.crouch || sp < 3.2) a.slideT = 0; }
    a.crouch = i.crouch || a.slideT > 0; const tall = fell ? 1 : a.crouch ? DUCK : STAND; if (tall > a.h && !this.fits(a.x, a.y, a.z, STAND)) a.crouch = true; else a.h = damp(a.h, tall, 14, dt);
    let top = a.crouch ? CREEP : a.running ? RUN : WALK; if (i.ads && g) top = Math.min(top, AIM); if (a.use) top = Math.min(top, 3.1); if (fell) top = 1.1; top *= (g ? g.move : 1.04) * this.R.speed * (a.fastT > this.t ? 1.4 : 1); if (a.outside > 0) top *= 0.8;
    const wx = i.mx * top, wz = i.mz * top;
    if (a.slideT > 0) { this.T.normal(a.x, a.z, N3); const s = a.surf <= 1 ? 9 : 0; a.vx += N3.x * s * dt; a.vz += N3.z * s * dt; const f = Math.exp(-0.95 * dt); a.vx *= f; a.vz *= f; a.vx += wx * 0.35 * dt; a.vz += wz * 0.35 * dt; }
    else if (a.ground) { const k = want > 0.05 ? 13 : 11; a.vx = damp(a.vx, wx, k, dt); a.vz = damp(a.vz, wz, k, dt); }
    else if (want > 0.05) { const k = 2.4; a.vx = damp(a.vx, i.mx * Math.max(top, sp * 0.98), k, dt); a.vz = damp(a.vz, i.mz * Math.max(top, sp * 0.98), k, dt); }
    a.coyote = a.ground ? 0.1 : a.coyote - dt; a.jumpBuf = i.jump ? 0.13 : a.jumpBuf - dt; i.jump = false;
    if (a.jumpBuf > 0 || (i.hold && !a.ground)) {
      const l = want > 0.3 ? want : 1, fx = want > 0.3 ? i.mx / l : -Math.sin(a.yaw), fz = want > 0.3 ? i.mz / l : -Math.cos(a.yaw), front = -Math.sin(a.yaw) * fx - Math.cos(a.yaw) * fz;
      if (want > 0.3 && front > 0.3 && a.vy < 5.5 && this.mantle(a, fx, fz)) { a.jumpBuf = 0; return; }
      if (a.jumpBuf > 0 && a.coyote > 0) { a.vy = JUMP * this.R.jump * (a.highT > this.t ? 1.4 : 1); a.ground = false; a.coyote = 0; a.jumpBuf = 0; if (a.slideT > 0) { a.slideT = 0; a.vx *= 1.04; a.vz *= 1.04; } this.emit('jump', { a }); }
    }
    if (!a.ground) a.vy -= GRAV * this.R.fall * dt;
    if (a.ground || a.vy < 3) for (const v of this.W.vents) if (Math.abs(a.x - v.x) < 1 && Math.abs(a.z - v.z) < 1 && a.y < v.y + 0.7 && this.t - (v.last || -9) > 0.5) { a.vy = v.power; a.ground = false; a.y += 0.05; a.slideT = 0; v.last = this.t; a.stats.vents++; this.emit('vent', { a, v }); }
    const x = a.x, z = a.z; this.#travel(a, dt); const d = hyp(a.x - x, a.z - z);
    if (a.ground && a.slideT <= 0) { a.walked += d; const L = a.running ? 2.3 : a.crouch ? 1.5 : 1.75; if (a.walked > L) { a.walked = 0; this.emit('step', { a, surf: a.surf, soft: a.crouch }); } }
    if (a.lift) a.lift = damp(a.lift, 0, 15, dt);
  }

  // ---- weapons and items ----------------------------------------------------------
  #hands(a, dt) {
    const i = a.in, s = a.slot, g = s && GUNS[s.id]; a.cool -= dt; a.equipT -= dt; a.shotT += dt; a.aimT -= dt; a.slashT -= dt; a.throwT -= dt; a.flinch = Math.max(0, a.flinch - dt * 5); a.bloom = Math.max(0, a.bloom - dt * (g ? 5 : 0));
    const can = !a.mantle && !a.use && a.equipT <= 0, aim = i.ads && g && can && !a.reloadT && !a.running; a.ads = clamp(a.ads + (aim ? dt : -dt) / (g ? g.adsT : 0.15), 0, 1); if (aim) a.aimT = 0.6;
    if (a.hitAt >= 0 && (a.hitAt -= dt) < 0) this.#stab(a);
    if (a.use) { a.use.t += dt / a.use.dur; a.useT = 1; const m = a.use.mate; if (m) { m.aid = a.use.t; m.aidT = this.t; } if (i.press || a.slideT > 0 || (m && (m.state !== 'felled' || hyp(m.x - a.x, m.z - a.z) > CREW.reach + 0.6))) { a.use = null; a.useT = 0; this.emit('unuse', { a }); } else if (a.use.t >= 1 && m) { a.use = null; a.useT = 0; a.stats.helped++; this.#raise(m); this.emit('helped', { a, v: m }); } else if (a.use.t >= 1) { const u = a.use.id, I = ITEMS[u]; a.use = null; a.useT = 0; this.#spend(a, u); a.stats.healed++; a.hp = Math.min(a.most[0], a.hp + (I.heal || 0)); a.suit = Math.min(a.most[1], a.suit + (I.suit || 0)); this.emit('used', { a, id: u }); } i.press = false; return; }
    if (!g) { if ((i.press || i.fire) && can && a.cool <= 0) this.slash(a); i.press = false; return; }
    const T = TIERS[s.tier];
    if (a.reloadT > 0) {
      a.reloadT += dt; const dur = g.reload * T.reload, stop = i.press && s.mag > 0 && g.single;
      if (stop) a.reloadT = 0; else if (a.reloadT >= dur) { const need = g.single ? 1 : g.mag - s.mag, n = Math.min(need, a.ammo[g.ammo]); s.mag += n; if (!this.R.ammo) a.ammo[g.ammo] -= n; const more = g.single && s.mag < g.mag && a.ammo[g.ammo] > 0; a.reloadT = more ? 0.0001 : 0; this.emit(more ? 'shell' : 'loaded', { a }); }
    } else if (can) {
      if ((i.reload && s.mag < g.mag) || (s.mag === 0 && (i.press || a.shotT > 0.28))) this.reload(a);
      else if (s.mag > 0 && a.cool <= 0 && (i.press || (i.fire && g.auto))) { this.#fire(a, s, g, T); i.press = false; }
      else if (i.press && s.mag === 0 && a.cool <= 0) { a.cool = 0.25; this.emit('dry', { a }); }
    }
    if (a.cool <= 0 || a.cool > 0.16) i.press = false;   // a click just before the gun is ready still counts
    i.reload = false;
  }
  reload(a) { const s = a.slot, g = s && GUNS[s.id]; if (!g || a.reloadT > 0 || s.mag >= g.mag || a.ammo[g.ammo] <= 0) return false; a.reloadT = 0.0001; this.emit('reload', { a, id: s.id }); return true; }
  select(a, n) { if (n === a.cur || n < 0 || (n && a.bag[n]?.kind !== 'gun')) return false; a.last = a.cur; a.cur = n; a.reloadT = 0; a.equipT = 0.32; a.ads = 0; a.use = null; a.useT = 0; this.emit('equip', { a }); return true; }
  spread(a) { const s = a.slot, g = s && GUNS[s.id]; if (!g) return 0; const m = hyp(a.vx, a.vz), k = lerp(g.hip, g.ads, a.ads); return k * (1 + (a.ground ? sat(m / 8) * (a.ads > 0.5 ? 0.6 : 0.55) : 1.1)) * (a.crouch && a.ground ? 0.8 : 1) + a.bloom * lerp(1, 0.55, a.ads); }
  #fire(a, s, g, T) {
    s.mag--; a.safeT = -1; a.cool = 1 / g.rate; a.shotT = 0; a.aimT = 1.4; a.loud = this.t; a.stats.shots++; const sp = (this.spread(a) * Math.PI) / 180, y = eyeOf(a), hits = [], A = a.aim || a, cp = Math.cos(A.pitch); let landed = false; const n = g.swim ? 0 : g.pellets || 1, sum = new Map(); if (g.swim) this.#launch(a, s, g, T, sp);
    for (let k = 0; k < n; k++) {
      const q = this.r() * TAU, d = Math.sqrt(n > 1 ? (k + this.r()) / n : this.r()) * sp, yw = A.yaw + Math.cos(q) * d, pt = A.pitch + Math.sin(q) * d, c = Math.cos(pt), dx = -Math.sin(yw) * c, dy = Math.sin(pt), dz = -Math.cos(yw) * c, h = this.trace(a.x, y, a.z, dx, dy, dz, 260, a), t = h ? h.t : 160, o = { x: a.x + dx * t, y: y + dy * t, z: a.z + dz * t, h };
      hits.push(o); if (!h) continue; if (h.what === 'actor') { landed = true; const f = lerp(1, g.low, sat((h.t - g.near) / (g.far - g.near))), dm = g.dmg * T.mul * f * (h.head ? g.head : 1), e = sum.get(h.a) || { d: 0, head: false, x: o.x, y: o.y, z: o.z }; e.d += dm; e.head ||= h.head; sum.set(h.a, e); } else if (h.solid?.kind === 'wall') this.#crack(h.solid, g.dmg * T.mul, a);
    }
    a.bloom = Math.min(a.bloom + g.bloom, 2.4); const k = g.kick * (1 - a.ads * 0.32) * (a.crouch ? 0.85 : 1); a.kick += k; a.kickX += (this.r() - 0.5) * 2 * g.side; this.emit('shot', { a, id: s.id, finish: s.finish, tier: s.tier, hits, cp }); if (landed) a.stats.hits++;
    for (const [v, e] of sum) this.hurt(v, e.d, a, { head: e.head, how: s.id, x: e.x, y: e.y, z: e.z });
  }
  // A torpedo leaves the tube, which is beside your eye, and heads for whatever you are looking at.
  #launch(a, s, g, T, sp) {
    const q = this.r() * TAU, d = Math.sqrt(this.r()) * sp, A = a.aim || a, yaw = A.yaw + Math.cos(q) * d, pt = A.pitch + Math.sin(q) * d, c = Math.cos(pt), y = eyeOf(a), dx = -Math.sin(yaw) * c, dy = Math.sin(pt), dz = -Math.cos(yaw) * c, h = this.trace(a.x, y, a.z, dx, dy, dz, 160, a), t = h ? h.t : 160, k = t > 2.4 ? 1 : 0, x = a.x + (Math.cos(a.yaw) * 0.16 + dx * 0.7) * k, z = a.z + (dz * 0.7 - Math.sin(a.yaw) * 0.16) * k, y0 = y + (dy * 0.7 - 0.12) * k;
    const ex = a.x + dx * t - x, ey = y + dy * t - y0, ez = a.z + dz * t - z, l = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1; this.throws.push({ x, y: y0, z, dx: ex / l, dy: ey / l, dz: ez / l, t: 4.5, a, spin: 0, id: this.lootId++, blast: { how: s.id, dmg: g.dmg * T.mul, r: g.r, wall: g.wall, swim: g.swim } });
  }
  // One step of its way. True when it has met something, or has swum far enough.
  #swim(p, dt) {
    const v = p.blast.swim * dt, h = this.trace(p.x, p.y, p.z, p.dx, p.dy, p.dz, v + 0.1, p.a), k = h ? Math.max(0, h.t - 0.1) : v; p.x += p.dx * k; p.y += p.dy * k; p.z += p.dz * k; if (h) { p.hit = h.a || null; p.n = [h.nx, h.ny, h.nz]; } return !!h || p.t <= 0;
  }
  slash(a) { if (a.slashT > 0.05) return; a.cool = 1 / KNIFE.rate; a.slashT = 0.42; a.hitAt = 0.11; a.reloadT = 0; this.emit('slash', { a }); }
  #stab(a) {
    let best = null, bd = 9; const y = eyeOf(a), fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw);
    for (const o of this.actors) { if (o.crew === a.crew || !there(o)) continue; const dx = o.x - a.x, dz = o.z - a.z, d = hyp(dx, dz); if (d > KNIFE.reach + 0.3 || Math.abs(o.y - a.y) > 1.7 || (dx * fx + dz * fz) / (d || 1) < 0.6 || d > bd) continue; if (this.sight(a.x, y, a.z, o.x, o.y + o.h * 0.65, o.z)) { bd = d; best = o; } }
    if (best) { const back = -Math.sin(best.yaw) * fx - Math.cos(best.yaw) * fz > 0.5; a.stats.hits++; this.hurt(best, KNIFE.dmg * (back ? KNIFE.back : 1), a, { head: back, how: 'knife', x: best.x, y: best.y + 1.2, z: best.z }); this.emit('stab', { a, v: best }); best.vx += fx * 3; best.vz += fz * 3; return; }
    const dx = fx * Math.cos(a.pitch), dy = Math.sin(a.pitch), dz = fz * Math.cos(a.pitch), h = this.trace(a.x, y, a.z, dx, dy, dz, KNIFE.reach, a, false); if (h) { this.emit('stab', { a, h, x: a.x + dx * h.t, y: y + dy * h.t, z: a.z + dz * h.t }); if (h.solid?.kind === 'wall') this.#crack(h.solid, 40, a); }
  }
  // Use this from the bag, or, with nothing named, whatever would help most.
  heal(a, id = null) {
    if (a.use || a.mantle || a.state !== 'live') return false; const ok = (k) => a.has(k) > 0 && (ITEMS[k].heal ? a.most[0] - a.hp : a.most[1] - a.suit) > 0.5, first = (...L) => L.find(ok); let u = id;
    if (!u) { const calm = this.t - (a.hurtT ?? -99) > 3, h = a.hp <= 45 && calm ? first('med', 'wrap') : first('wrap', 'med'), s = a.suit <= 55 ? first('big', 'small') : first('small', 'big'); u = h && s ? (a.hp < 60 || a.hp < a.suit ? h : s) : h || s; }   // a med kit takes a while, so only when nobody is shooting
    if (!u || !ok(u)) { this.emit('nope', { a, id, why: HEALS.some((k) => a.has(k)) ? 'full' : 'none' }); return false; }
    a.use = { id: u, t: 0, dur: ITEMS[u].time }; a.useT = 1; a.reloadT = 0; a.ads = 0; this.emit('use', { a, id: u }); return true;
  }
  // Kneel by a crewmate who is down and get them back on their feet.
  help(a, m) {
    if (a.state !== 'live' || a.use || a.mantle || m.state !== 'felled' || m.helper || m.crew !== a.crew || hyp(m.x - a.x, m.z - a.z) > CREW.reach || Math.abs(m.y - a.y) > 1.7) return false;
    a.use = { id: 'help', t: this.t - m.aidT < 8 ? m.aid : 0, dur: CREW.help, mate: m }; m.helper = a; a.useT = 1; a.reloadT = 0; a.ads = 0; this.emit('use', { a, id: 'help', v: m }); return true;
  }
  #raise(m) { m.state = 'live'; m.hp = CREW.up; m.suit = 0; m.helper = m.blame = null; m.aid = 0; m.equipT = 0.4; m.in.crouch = m.crouchKey = false; if (m.brain) m.brain.goal = m.brain.path = m.brain.target = null; }
  // Point your crew at a place, or at a rival.
  mark(a, x, y, z, who = null) { this.order = { x, y, z, who, t: this.t }; this.emit('mark', { a, x, y, z, who }); }
  toss(a, power = 1) {
    if (!a.has('charge') || a.throwT > 0 || a.mantle || a.use) return false; this.#spend(a, 'charge'); a.stats.tossed++; a.throwT = 0.5; a.reloadT = 0; const A = a.aim || a, p = A.pitch + 0.14, c = Math.cos(p), sp = CHARGE.speed * power, rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw);
    this.throws.push({ x: a.x + rx * 0.2, y: eyeOf(a) - 0.05, z: a.z + rz * 0.2, vx: -Math.sin(A.yaw) * c * sp + a.vx * 0.5, vy: Math.sin(p) * sp + 1.6, vz: -Math.cos(A.yaw) * c * sp + a.vz * 0.5, t: CHARGE.fuse, a, spin: 0, blast: { how: 'charge', dmg: CHARGE.dmg, r: CHARGE.r, wall: CHARGE.wall } }); this.emit('toss', { a }); return true;
  }
  build(a) {
    if (!a.has('wall') || a.mantle || a.state !== 'live' || this.t - (a.builtT || -9) < 0.45) return false; const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw);
    for (const d of [2.1, 1.65, 1.3]) { const x = a.x + fx * d, z = a.z + fz * d, y = this.floorAt(x, z, a.y + 1.4); if (Math.abs(y - a.y) > 1.3) continue; let ok = true; for (const o of this.actors) if (o !== a && o.alive && o.state === 'live' && hyp(o.x - x, o.z - z) < 0.75) ok = false; for (const s of this.solids) if (s.kind === 'wall' && hyp(s.x - x, s.z - z) < 1 && Math.abs(angDiff(s.yaw, a.yaw)) < 0.6) ok = false; if (!ok) continue;
      this.#spend(a, 'wall'); a.stats.walls++; a.builtT = this.t; const s = { kind: 'wall', x, y: y - 0.12, z, yaw: a.yaw, hw: WALL.w / 2, hd: WALL.d / 2, h: WALL.h, up: 0.05, t: 0, hp: WALL.hp, id: this.lootId++, hitT: 9 }; this.solids.push(s); this.nav.block(x, z, 1.15, true); this.emit('wall', { a, s }); return true; }
    this.emit('nope', { a, why: 'room' }); return false;
  }
  #crack(s, d) { s.hp -= d; s.hitT = 0; if (s.hp <= 0 && !s.dead) { s.dead = true; this.solids.splice(this.solids.indexOf(s), 1); this.#reopen(s, 1.15); this.emit('wallbreak', { s }); } }
  // Something that stood here is gone: there is a way through again, except where something else still stands.
  #reopen(s, r) { this.nav.block(s.x, s.z, r, false); for (const o of this.solids) if (o.kind !== 'chest' && hyp(o.x - s.x, o.z - s.z) < 2.25 + r) this.nav.block(o.x, o.z, o.kind === 'bell' ? 1.75 : 1.15, true); }
  #boom(p) {
    const { how, dmg, r, wall, swim } = p.blast; let met = false; this.emit('boom', { x: p.x, y: p.y, z: p.z, how, n: p.n }); for (const s of [...this.solids]) if (s.kind === 'wall') { const d = hyp(s.x - p.x, s.z - p.z); if (d < r) this.#crack(s, wall * (1 - d / r)); }
    for (const o of this.actors) {
      if (!there(o) || (o !== p.a && o.crew === p.a.crew)) continue; const dx = o.x - p.x, dy = o.y + 0.9 - p.y, dz = o.z - p.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), full = o === p.hit; if (!full && (d > r || !this.sight(p.x, p.y + 0.25, p.z, o.x, o.y + 1.1, o.z))) continue; const k = full ? 1 : 1 - (d / r) ** 1.4; o.vx += (dx / (d || 1)) * 9 * k; o.vz += (dz / (d || 1)) * 9 * k; if (k > 0.25) { o.vy = Math.max(o.vy, 5.5 * k); o.ground = false; }
      if (o !== p.a) met = true; this.hurt(o, dmg * (0.25 + 0.75 * k) * (o === p.a ? 0.5 : 1), p.a, { how, x: o.x, y: o.y + 1.1, z: o.z });
    }
    if (met && swim) p.a.stats.hits++;
  }

  hurt(v, d, by, info = {}) {
    const { R } = this; if (!v.alive || this.over || (by && by !== v && by.crew === v.crew) || v.safeT > this.t) return; if (by && by !== v && R.hurt !== 1) d = R.hurt > 8 ? (v === this.boss ? d * 3 : v.state === 'felled' ? v.air : v.hp + v.suit) : d * R.hurt; if (by && by !== v && R.hurt < 9) { if (v.you && !by.you) d *= this.skill.toYou * this.soft(v) * (R.sides === 'you' ? 0.35 : 1); else if (!v.you && !by.you) d *= (by === this.star ? this.shine : this.damageScale) * (v.mates.some((m) => m.you && m.state === 'felled') ? CREW.guard : 1); } d = Math.max(1, Math.round(d));
    if (v.state === 'felled') { // on the ground: every hit costs air, after a moment's grace
      if (by && this.t - v.fellT < 0.8) return; const h = Math.min(v.air, d); v.air -= d; v.flinch = 1; if (by && by !== v) { by.stats.damage += h; v.lastBy = by; v.lastT = this.t; v.lastHow = info.how; } this.emit('hurt', { v, d, by, suit: 0, broke: false, ...info }); if (v.air <= 0) this.down(v, by && by !== v ? by : null, info); return;
    }
    const s = info.how === 'sea' ? 0 : Math.min(v.suit, d), broke = s > 0 && v.suit - s <= 0 && v.suit > 0; v.suit -= s; const h = Math.min(v.hp, d - s); v.hp -= h;
    if (by && by !== v) { by.stats.damage += s + h; by.stats.by[info.how] = (by.stats.by[info.how] || 0) + s + h; if (info.head && info.how !== 'knife') by.stats.heads++; v.lastBy = by; v.lastT = this.t; v.lastHow = info.how; } v.flinch = 1; v.hurtT = this.t; if (v.use && by && !v.use.mate) { v.use = null; v.useT = 0; }
    if (v.brain && by && by !== v) v.brain.struck(by); if (by && by !== v) { for (const m of by.mates) m.brain?.warn(v); if (v.you) for (const m of v.mates) m.brain?.warn(by); } this.emit('hurt', { v, d, by, suit: s, broke, ...info });
    if (v.hp < v.most[0] * 0.35 && v.hp > 0.5 && !v.weak) { v.weak = true; this.#when('low', v); }
    if (v.hp <= 0.5) { const k = by && by !== v ? by : this.t - v.lastT < 8 ? v.lastBy : null; if (v.mates.some(up)) this.#fell(v, k, info); else this.down(v, k, info); }
  }
  // Down, but not out while somebody in the crew can still come and help.
  #fell(v, by, info) {
    const m = v.mantle; if (m) { v.x = m.x; v.y = m.y; v.z = m.z; } Object.assign(v, { state: 'felled', hp: 0, suit: 0, air: 100, fellT: this.t, falls: v.falls + 1, use: null, useT: 0, reloadT: 0, ads: 0, slideT: 0, mantle: null, helper: null, crouchKey: true, blame: this.#blame(v, by, info) });
    v.in.fire = v.in.press = v.in.ads = false; this.emit('fell', { v, by, how: info.how, head: info.head });
  }
  // Who beat them and how, kept from the moment they go down until they are reeled in.
  #blame(v, by, info) {
    if (!by) return null; const own = info.how !== 'sea', dist = hyp(by.x - v.x, by.z - v.z);
    return { by, how: own ? info.how : v.lastHow, via: info.how, head: info.head, dist, far: own && dist > 30, slid: own && this.t - (by.slidAt ?? -9) < 1, leapt: own && !by.ground && !by.mantle, early: own && !this.moved };
  }
  down(v, by, info = {}) {
    if (!v.alive) return; const b = v.blame || this.#blame(v, by, info), rest = v.mates.filter((m) => m.alive); v.alive = false; v.hp = 0; v.state = 'reel'; v.reelT = 0; v.endT = this.clock; v.use = null; v.helper = null; this.alive--; v.spot = { x: v.x, z: v.z, y: this.floorAt(v.x, v.z, v.y + 0.6) }; if (v.lives > 1) { v.lives--; v.back = this.t + (v.you ? 3 : R.sides === 'you' ? this.r.range(8, 14) : this.r.range(4.5, 8)); }
    if (b) { const s = b.by.stats; s.kills++; if (v === this.boss) s.boss++; s.killsBy[b.how] = (s.killsBy[b.how] || 0) + 1; for (const k of ['far', 'slid', 'leapt', 'early']) if (b[k]) s[k]++; }
    const list = v.guns.map((g) => this.#loose(g)); for (const k of AMMO_IDS) if (v.ammo[k] > 0) list.push({ kind: 'ammo', ammo: k, n: Math.min(v.ammo[k], AMMO[k].tin * 2) }); if (!v.you && !v.ammo.light && !v.ammo.heavy) list.push({ kind: 'ammo', ammo: 'light', n: 30 }); for (const k of ITEM_IDS) if (v.has(k)) list.push({ kind: k, n: Math.min(v.has(k), 3) });
    if (v.back) list.length = Math.min(list.length, 2); v.bag.fill(null); v.cur = 0; if ((this.left > 2 || rest.some(up) || v.you) && (b || v !== this.boss)) this.scatter(list, v.x, v.y, v.z); this.emit('down', { v, by: b ? b.by : null, how: b ? b.via : info.how, head: b?.head, dist: b ? b.dist : 0, back: v.back });
    if (b) { this.#when('reel', b.by, v); if (this.R.goal !== 'chests') this.#scores(b.by); } if (v === this.boss) { if (b) this.#when('boss', b.by, v); if (this.R.goal === 'boss') { this.#finish(b ? b.by : this.leader(), 'boss'); return; } }
    // With nobody left on their feet the whole crew goes, and that decides the place of everyone in it.
    if (this.over || rest.some(up)) return; for (const m of rest) this.down(m, null, { how: 'crew' }); if (!v.still || this.over || [v, ...v.mates].some((m) => m.back || m.alive)) return; const place = this.left--; for (const m of [v, ...v.mates]) { m.still = false; m.place = place; } if (this.crews && (this.R.sides !== 'you' || !v.crew)) this.emit('out', { v, crew: v.crew, place }); if (this.left <= 1 || (this.R.sides === 'you' && !v.crew)) this.#finish();
  }
  // w: who has won. why: they were the last ones in, or had the score, or time was up, or the boss was beaten. Whoever else is still in it gets a place by what they have.
  #finish(w = this.leader() || this.actors.find((a) => a.still), why = 'last') { if (this.over) return; if (w && ![w, ...w.mates].some((m) => m.alive && m.state !== 'bell')) this.#stand([w, ...w.mates].find((m) => m.you) || w); this.over = true; this.why = why; const all = this.R.goal === 'stay' && why === 'time'; if (w) for (const m of [w, ...w.mates]) { m.place = 1; if (m.alive) m.endT = this.clock; if (m.state === 'felled') this.#raise(m); } const L = []; for (const a of this.actors) if (a.still && !a.place && !L.some((o) => o === a || a.mates.includes(o))) L.push(a); L.sort((a, b) => this.score(b) - this.score(a) || a.scoredT - b.scoredT).forEach((a, i) => { for (const m of [a, ...a.mates]) { m.place = all ? 1 : i + 2; m.endT = this.clock; } }); this.winner = w || null; this.emit('over', { w }); }

  // Rivals go easier on you while you find your feet and a gun.
  soft(a) { return lerp(this.skill.open, 1, sat((this.t - a.landedAt - 45) / 30)); }

  // ---- picking things up -------------------------------------------------------------
  #spend(a, kind) { const i = a.bag.findIndex((s) => s?.kind === kind); if (i > 0 && --a.bag[i].n <= 0) a.bag[i] = null; }
  #loose(s) { return s.kind === 'gun' ? { kind: 'gun', gun: s.id, tier: s.tier, mag: s.mag } : { kind: s.kind, n: s.n }; }   // something from a bag, as it lies on the sand
  // Where a gun or a kind of item would go in the bag, or -1 when there is no place left.
  #place(a, kind) { const h = BAG.home[kind]; if (!h) return a.bag.indexOf(null, 1); if (!a.bag[h]) return h; const i = a.bag.indexOf(null, 4); return i > 0 ? i : a.bag.indexOf(null, 1); }
  // Would you pick this up just by walking over it?
  room(a, l) {
    if (l.kind === 'ammo') return a.ammo[l.ammo] < AMMO[l.ammo].max; const free = a.bag.indexOf(null, 1) > 0; if (l.kind === 'gun') { const G = a.guns; return free && G.length < BAG.guns && !G.some((g) => g.id === l.gun && g.tier >= l.tier); }
    const n = a.has(l.kind); return n ? n < ITEMS[l.kind].max : free;
  }
  // The place that would have to be cleared to take this: a worse gun of the same kind, or, with the bag full, what you are holding, or else your worst gun. 0 if there is no need.
  trade(a, l) {
    if (l.kind === 'gun') { const i = a.bag.findIndex((s) => s?.kind === 'gun' && s.id === l.gun && s.tier < l.tier); if (i > 0) return i; } if (a.bag.indexOf(null, 1) > 0) return 0; if (a.cur) return a.cur;
    let w = 0; a.bag.forEach((s, i) => { if (s?.kind === 'gun' && (!w || s.tier < a.bag[w].tier)) w = i; }); return w;
  }
  // swap: you asked for it, so something may have to come out of the bag. out: the place to clear, if it is already decided.
  take(a, l, swap = false, out = 0) {
    const at = { x: a.x, y: a.y + 1, z: a.z }; if (!this.loot.includes(l)) return false;
    if (l.kind === 'ammo') { const n = Math.min(l.n, AMMO[l.ammo].max - a.ammo[l.ammo]); if (n <= 0) return false; a.ammo[l.ammo] += n; }
    else if (l.kind !== 'gun' && a.has(l.kind)) { const s = a.bag.find((q) => q?.kind === l.kind), n = Math.min(l.n, ITEMS[l.kind].max - s.n); if (n <= 0) return false; s.n += n; l.n -= n; if (l.n > 0) { this.emit('take', { a, l: { ...l, n } }); return true; } }
    else {
      out ||= swap ? this.trade(a, l) : 0; const k = out || this.#place(a, l.kind), old = a.bag[k]; if (k <= 0) return false; const G = GUNS[l.gun];
      a.bag[k] = G ? { kind: 'gun', id: l.gun, tier: l.tier, mag: l.mag ?? G.mag, finish: (a.you && this.finish[l.gun]) || '' } : { kind: l.kind, n: l.n }; if (old) this.drop(this.#loose(old), l.x, l.y, l.z, at); if (G && !a.ammo[G.ammo]) a.ammo[G.ammo] += Math.round(AMMO[G.ammo].tin * 0.5);
      if (G ? !a.cur || a.cur === k : a.cur === k) { a.cur = G ? k : Math.max(0, a.bag.findIndex((s) => s?.kind === 'gun')); a.reloadT = 0; a.equipT = 0.32; this.emit('equip', { a }); }
    }
    this.loot.splice(this.loot.indexOf(l), 1); this.emit('take', { a, l }); return true;
  }
  open(a, c) {
    if (c.open) return; c.open = true; c.t = 0; a.stats.chests++; const g = this.#rollGun(1), am = g && GUNS[g.id].ammo, list = [...(g ? [{ kind: 'gun', gun: g.id, tier: g.tier, mag: GUNS[g.id].mag }, { kind: 'ammo', ammo: am, n: AMMO[am].tin }] : []), this.#pack(this.r.weighted([['small', 28], ['big', 18], ['wrap', 20], ['med', 14], ['charge', 20]])), this.#pack(this.r.weighted([['wall', 60], ['ammo', 40]]))]; this.scatter(list, c.x, c.y, c.z, c.yaw, 1.3); this.emit('chest', { a, c }); this.#when('chest', a, c); if (this.R.goal === 'chests') this.#scores(a);
  }
  // What the player could act on right now: in reach, and in view or underfoot. Items are only asked about when the bag is too full to take them by itself.
  offer(a) {
    if (a.state !== 'live') return null; let best = null, bd = 9; const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), test = (o, type, r, first = 0) => { const dx = o.x - a.x, dz = o.z - a.z, d = hyp(dx, dz); if (d > r || Math.abs(o.y - a.y) > 1.7) return; const c = (dx * fx + dz * fz) / (d || 1); if (c < 0.45 && d > 0.8) return; const s = d - c * 1.4 - first; if (s < bd) { bd = s; best = { type, o }; } };
    for (const m of a.mates) if (m.state === 'felled' && !m.helper) test(m, 'mate', CREW.reach, 4);
    for (const c of this.chests) if (!c.open) test(c, 'chest', 2.3); const full = a.bag.indexOf(null, 1) < 0; for (const l of this.loot) if ((l.kind === 'gun' || (full && l.kind !== 'ammo' && !a.has(l.kind))) && this.t - l.born > 0.35) test(l, 'loot', 1.9); return best;
  }

  // ---- the clock ---------------------------------------------------------------------
  #sea(dt) {
    const s = this.tide, P = TIDE[s.phase]; if (!P || this.over || s.mode === 'still') return; s.left -= dt * this.R.sea;
    if (s.mode === 'close') { const q = sat(1 - s.left / P.close); s.x = lerp(s.from.x, s.to.x, q); s.z = lerp(s.from.z, s.to.z, q); s.r = lerp(s.from.r, s.to.r, q); }
    if (s.left <= 0) { if (s.mode === 'hold') { s.mode = 'close'; this.moved = true; if (this.you) this.you.late = true; s.left = P.close; s.from = { x: s.x, z: s.z, r: s.r }; this.emit('tide', { mode: 'close', phase: s.phase }); this.#when('sea'); } else { s.phase++; const N = TIDE[s.phase]; if (s.phase >= this.last && N) { s.mode = 'still'; s.left = 0; this.emit('tide', { mode: 'still', phase: s.phase }); return; } if (N) { s.mode = 'hold'; s.left = N.hold; s.to = this.#nextRing(s.x, s.z, s.r, N.r); } else { s.mode = 'done'; s.left = 0; } this.emit('tide', { mode: s.mode, phase: s.phase }); } }
  }
  step(dt) {
    this.t += dt; const you = this.you, all = this.actors, R = this.R;
    if (this.begun || !you || you.state !== 'bell') { const m = (this.clock / 60) | 0; this.begun = true; this.clock += dt; this.#sea(dt); if (((this.clock / 60) | 0) > m) this.#when('min'); if (this.limit && !this.over && this.clock >= this.limit) this.#timeUp(); }
    if (this.due.length) { const L = this.due.filter((d) => d.t <= this.t); if (L.length) { this.due = this.due.filter((d) => d.t > this.t); for (const d of L) if (!this.over) this.#then(d); } }
    // Steer the pace of the wider battle toward a good arc.
    const C = RINGS, L = this.crews ? C.crews : C.alive, now = this.clock * (R.sea || 0.7); let want = L[L.length - 1]; for (let i = 1; i < C.seconds.length; i++) if (now < C.seconds[i]) { want = lerp(L[i - 1], L[i], (now - C.seconds[i - 1]) / (C.seconds[i] - C.seconds[i - 1])); break; } if (all.length !== 20) want = 1 + ((want - 1) * (all.length - 1)) / 19; this.ahead = (this.crews ? all.reduce((n, a) => n + (up(a) ? 1 : 0), 0) : this.alive) - want; this.damageScale = clamp(1 + this.ahead * 0.24, 0.16, 1.8); this.eager = clamp(this.ahead * 0.2 + this.clock / 200, 0, 1.6); if (R !== STANDARD) this.#pace();
    const P = TIDE[Math.min(this.tide.phase, TIDE.length - 1)];
    for (const a of all) {
      if (a.state === 'bell') { this.#fall(a, dt); continue; } if (a.state === 'reel') { a.reelT += dt; const k = a.reelT; a.vx *= 0.96; a.vz *= 0.96; a.y += (k < 0.35 ? 0.4 : Math.min(26, 1.5 + (k - 0.35) ** 2 * 13)) * dt; if (k > 5.5) a.state = 'gone'; if (a.back && this.t >= a.back && !this.over) this.#again(a); continue; } if (a.state === 'gone') { if (a.back && this.t >= a.back && !this.over) this.#again(a); continue; }
      if (a.state === 'felled') { // the air runs out unless somebody is helping
        if (a.brain) a.in.mx = a.in.mz = 0; a.flinch = Math.max(0, a.flinch - dt * 5); if (a.helper && a.helper.use?.mate !== a) a.helper = null; if (!a.helper && !this.over && (a.air -= (dt * 100) / CREW.air[Math.min(a.falls, 3) - 1]) <= 0) { this.down(a, null, { how: 'air' }); continue; } this.#walk(a, dt);
      } else {
        if (a.brain && !this.over) a.brain.think(dt); if (this.over && !a.you) { a.in.mx = a.in.mz = 0; a.in.fire = a.in.press = false; a.cheer = a.alive && a.crew === this.winner?.crew ? 1 : 0; }
        this.#walk(a, dt); this.#hands(a, dt);
      }
      const wet = hyp(a.x - this.tide.x, a.z - this.tide.z) > this.tide.r; if (wet) { a.outside += dt; if ((a.seaT = (a.seaT || 0) + dt) > 0.5 && !(a === this.boss && R.goal === 'boss')) { a.seaT -= 0.5; this.hurt(a, P.dps * 0.5, null, { how: 'sea' }); } if (a === this.boss && a.alive && a.outside > 2.5 && R.goal !== 'boss') this.down(a, null, { how: 'sea' }); } else a.outside = 0;   // the boss stays where it is, and goes down with it
      if (a.state === 'live' && (a.you || ((a.grab = (a.grab || 0) - dt) < 0 && (a.grab = 0.15)))) for (let k = this.loot.length - 1; k >= 0; k--) { const l = this.loot[k]; if (!l || Math.abs(l.x - a.x) > 1.35 || Math.abs(l.z - a.z) > 1.35 || Math.abs(l.y - a.y) > 1.5 || this.t - l.born < 0.45) continue; if (this.room(a, l)) this.take(a, l); }
    }
    this.#jostle(dt);
    for (const s of this.solids) { if (s.kind === 'wall') { s.t += dt; s.hitT += dt; s.up = Math.min(1, s.t / WALL.rise); } else if (s.kind === 'chest' && s.open) { s.t += dt; if (R.goal === 'chests' && s.t > 26) { s.open = false; s.t = 0; } } }
    for (let i = this.throws.length - 1; i >= 0; i--) {
      const p = this.throws[i]; p.t -= dt; p.spin += dt * 9; if (p.blast.swim) { if (this.#swim(p, dt)) { this.throws.splice(i, 1); this.#boom(p); } continue; } let left = dt; for (let k = 0; k < 3 && left > 1e-4; k++) { const sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz); if (sp < 0.2) break; const h = this.trace(p.x, p.y, p.z, p.vx / sp, p.vy / sp, p.vz / sp, sp * left + 0.12, null, false); if (h) { const go = Math.max(0, h.t - 0.12); p.x += (p.vx / sp) * go; p.y += (p.vy / sp) * go; p.z += (p.vz / sp) * go; const vn = p.vx * h.nx + p.vy * h.ny + p.vz * h.nz; p.vx = (p.vx - 1.45 * vn * h.nx) * 0.72; p.vy = (p.vy - 1.45 * vn * h.ny) * 0.72; p.vz = (p.vz - 1.45 * vn * h.nz) * 0.72; left -= go / sp + 0.002; if (sp > 2.5) this.emit('clink', { x: p.x, y: p.y, z: p.z }); } else { p.x += p.vx * left; p.y += p.vy * left; p.z += p.vz * left; left = 0; } } p.vy -= GRAV * dt;
      if (p.t <= 0) { this.throws.splice(i, 1); this.#boom(p); }
    }
    if (this.over) this.overT += dt;
  }
  // In a mode where people come back, or where something is counted, nobody has to be left over by a certain time. Instead the best of the rivals gets on at a steady pace, which depends on how hard you want it.
  #pace() {
    const { R, clock } = this, k = { calm: 0.72, gale: 1.25 }[this.pacing] || 1, many = this.many && this.actors.some((a) => a.lives > 1 || a.back); if (R.goal === 'last' && !many) return;
    const b = this.leader(this.you), got = b ? this.score(b) : 0, want = (this.want = (clock * k) / (R.goal === 'chests' ? 23 : 10 + 90 / this.actors.length)); const late = want - got; this.ahead = 3; this.star = b; this.shine = clamp(1 + late * 0.7, 0.16, 3); this.damageScale = clamp(1 + late * 0.35, 0.16, 1); this.eager = clamp(0.6 + clock / 240, 0, 1.4);
  }
}
export { GUN_IDS };
