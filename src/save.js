// What you keep between dives: prizes, what is equipped, records and settings.
// Everything is written to this browser first. While you are signed in it also goes to a private
// record on your own Claude account, and the two are merged, so a prize is never lost by either side.
import { setOf } from './challenges.js';
import { backPay, PAY, PLUS, pooled, priceOf, receipts, spent, until, wages } from './coins.js';
import { dayOf, isDay } from './daily.js';
import { ALL, BONUS, COUCH, EARNED, FREE, GUN_IDS, isDiver, isEmote, PEOPLE, PRIZE, regionOf, RING, SHOP, skinOf, SKINS, spins, toGo, WON } from './data.js';
import { pile } from './rules.js';
import { earned, ENOUGH, levelOf, passed, pearlsAt, POINTS, seasonAt, stretch, themeOf } from './season.js';

const LOCKER = 'slackwater.locker', OWNER = 'slackwater.owner', SETTINGS = 'slackwater.settings';
const read = (k) => { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : null; } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window: keep it in memory */ } };
const num = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const some = (list, from) => (Array.isArray(from) ? list.filter((p) => from.includes(p)) : []);
const DAYS = 400;                                        // finished daily challenges remembered, one line each
const isSkin = (p) => PRIZE[p]?.of === 'suit' || isDiver(p);   // suits, and the divers of the seasons and of Couch+, are who you are, like the octopuses, so they are kept as your skin
// Of a season's challenges: how far each has got, and how many are done.
const tally = (sn, sc) => Object.fromEntries(setOf(themeOf(sn)).map((c) => [c.id, Math.min(c.need, num(sc?.[c.id]))]).filter(([, n]) => n)), doneIn = (sn, sc) => setOf(themeOf(sn)).filter((c) => sc[c.id] === c.need).length;

// Accept only what we understand, whatever is stored. Older saves simply lack the later fields.
const clean = (d) => {
  const wins = num(d?.wins), dives = num(d?.dives), days = Array.isArray(d?.days) ? [...new Set(d.days.filter(isDay))].sort().slice(-DAYS) : [], taken = new Set(), sn = num(d?.sn), sp = sn ? num(d?.sp) : 0, sc = sn ? tally(sn, d?.sc) : {}, k = skinOf(d?.skin), reeled = num(d?.reeled), got = receipts(d?.got);
  // What diving brought you is kept by name. What you bought is yours as long as there is a receipt for it.
  const owned = [...some(EARNED, [...(Array.isArray(d?.owned) ? d.owned : []), ...(sn ? [...passed(themeOf(sn), 0, levelOf(sp)), ...(doneIn(sn, sc) >= ENOUGH ? [themeOf(sn).diver] : [])] : [])]), ...SHOP.filter((p) => p in got), ...(until(got) ? COUCH : [])], may = (k) => !toGo(k, { wins, dives, days: days.length, owned, member: true });   // a level reached is a prize owned, and so is the diver once enough challenges are done. Somebody who comes with signing in is remembered here, and put on only while you are
  return {
    owned, on: some(ALL, d?.on).filter((p) => !isSkin(p) && !isEmote(p) && !taken.has(PRIZE[p].of) && taken.add(PRIZE[p].of)),
    wins, dives, reeled, best: wins ? 1 : num(d?.best),
    pending: Array.isArray(d?.pending) ? d.pending.filter((p) => WON.includes(p)).slice(0, 2) : [],
    skin: (k && may(k)) || (isSkin(d?.skin) && owned.includes(d.skin)) ? d.skin : '', shown: Math.min(wins, num(d?.shown)), met: some(PEOPLE.filter((p) => p.need && p.by !== 'season' && may(p)).map((p) => p.id), d?.met), look: Math.min(PEOPLE.length, num(d?.look)),   // shown, met: the octopuses and the people you have been told about; look: how many people there were when you last opened the locker
    days, pearls: num(d?.pearls),
    fresh: Array.isArray(d?.fresh) ? [...new Set(d.fresh)].filter((p) => p === 'pearl' || (ALL.includes(p) && !WON.includes(p) && owned.includes(p))).slice(0, 12) : [],
    sn, sp, sw: sn ? Math.min(wins, num(d?.sw)) : 0, sc,  // the season you last dived in, your points in it, your wins in it, and how far its challenges have got
    ce: Number.isFinite(d?.ce) ? num(d.ce) : backPay({ dives, reeled, wins, days: days.length }), got,  // every coin that ever came in, and what they went on. What you have is the difference
    ring: Array.isArray(d?.ring) ? [...new Set(d.ring)].filter((p) => spins(p) && (FREE.includes(p) || owned.includes(p))).slice(0, RING) : [...FREE],   // the emotes on your wheel
    modes: pile(Array.isArray(d?.modes) ? d.modes : []),   // the game modes you made
    hide: d?.hide === true, rg: regionOf(d?.rg), at: num(d?.at),
  };
};
// Union of prizes, receipts and finished days, best of records; the newer copy decides what is worn, what is on the wheel and what is still to be opened.
// Points, wins and counts in a season only ever grow, so the later season counts, and in the same one the higher number.
export function merge(a, b) {
  a = clean(a); b = clean(b); const n = a.at >= b.at ? a : b, owned = [...a.owned, ...b.owned], top = (k) => Math.max(a[k], b[k]), sn = top('sn'), now = [a, b].filter((d) => d.sn === sn), late = (k) => Math.max(...now.map((d) => d[k])), sc = {}; for (const d of now) for (const k in d.sc) sc[k] = Math.max(sc[k] || 0, d.sc[k]);
  const both = clean({ ...n, owned, on: n.on.filter((p) => owned.includes(p)), wins: top('wins'), dives: top('dives'), reeled: top('reeled'), best: a.best && b.best ? Math.min(a.best, b.best) : a.best || b.best, shown: top('shown'), met: [...a.met, ...b.met], look: top('look'), days: [...a.days, ...b.days], pearls: top('pearls'), ce: top('ce'), got: pooled(a.got, b.got), modes: [...a.modes, ...b.modes], sn, sp: late('sp'), sw: late('sw'), sc });
  for (const p of both.owned) if (isDiver(p) && !owned.includes(p)) both.fresh.push(p);   // enough challenges between the two of them, though in neither alone
  return both;
}

export class Locker {
  constructor() { this.d = clean(read(LOCKER)); this.member = false; this.run = null; this.doc = null; this.busy = false; this.dirty = false; this.onchange = () => {}; this.onsaved = () => {}; this.cloud = 'off'; this.oncloud = () => {}; }   // onsaved: only for what you did here, not for what arrived. member: signed in with Claude, see account.js
  has(p) { return FREE.includes(p) || this.d.owned.includes(p); }
  // Who you are: what you chose, unless you have to be signed in for it and are not. Then it waits until you are.
  get skin() { const { skin } = this.d, k = skinOf(skin); return k?.by === 'claude' && !this.member ? '' : skin; }
  worn(p) { return isSkin(p) ? this.d.skin === p : isEmote(p) ? this.d.ring.includes(p) : this.d.on.includes(p); }
  #in(of) { const p = this.d.on.find((q) => PRIZE[q].of === of); return p && PRIZE[p].finish; }
  // How your bell is painted, what trails behind it, and what you do when you win. '' for the plain ones.
  get bell() { return this.#in('bell') || ''; }
  get wake() { return this.#in('wake') || ''; }
  get move() { return this.#in('move') || ''; }
  // The finish each gun gets when you pick it up, and the knife you dive with.
  get finish() { return Object.fromEntries(this.d.on.filter((p) => GUN_IDS.includes(PRIZE[p].of)).map((p) => [PRIZE[p].of, PRIZE[p].finish])); }
  get knife() { const p = this.d.on.find((q) => PRIZE[q].of === 'knife'); return p ? PRIZE[p].model : 'shucker'; }
  get knives() { return ['shucker', ...ALL.filter((p) => PRIZE[p].of === 'knife' && this.has(p)).map((p) => PRIZE[p].model)]; }   // every knife you could carry
  carry(model) { const p = ALL.find((q) => PRIZE[q].of === 'knife' && PRIZE[q].model === model); if (p) this.wear(p, true); else { const on = this.d.on.find((q) => PRIZE[q].of === 'knife'); if (on) this.wear(on, false); } }
  get full() { return WON.every((p) => this.has(p)); }

  #put(p, on) { if (isSkin(p)) { if (on) this.d.skin = p; else if (this.d.skin === p) this.d.skin = ''; return; } if (isEmote(p)) { this.#turn8(p, on); return; } this.d.on = ALL.filter((q) => (q === p ? on : this.d.on.includes(q) && !(on && PRIZE[q].of === PRIZE[p].of))); }
  wear(p, on) { if (!this.has(p)) return; this.#put(p, on); this.save(); }
  // On to your emote wheel, or off it. False when there is no place left.
  #turn8(p, on) { const L = this.d.ring; if (on === L.includes(p)) return true; if (on && L.length >= RING) return false; this.d.ring = on ? [...L, p] : L.filter((q) => q !== p); return true; }
  spin(p, on) { if (!this.has(p) || !spins(p)) return false; const ok = this.#turn8(p, on); if (ok) this.save(); return ok; }
  award(p) { if (WON.includes(p) && !this.has(p)) this.d.owned = ALL.filter((q) => q === p || this.has(q)); this.d.pending = []; if (isSkin(p) && this.someone) this.save(); else this.wear(p, true); }
  // Two things to choose between after a win: the gold gun you used most, and the next of the rest, which starts with the rainbow knife.
  offer(killsBy = {}, by = {}) {
    const guns = [...GUN_IDS].sort((a, b) => (killsBy[b] || 0) - (killsBy[a] || 0) || (by[b] || 0) - (by[a] || 0)).filter((g) => !this.has(g)), rest = WON.filter((p) => !GUN_IDS.includes(p) && !this.has(p));
    return (guns.length && rest.length ? [rest[0], guns[0]] : [...rest, ...guns]).slice(0, 2);
  }
  // place: where you finished, or 0 when that says nothing about you alone, as in a dive a crew did not win. outlasted: how many rivals went before you.
  // stats: everything the dive counted. crew: whether you had one.
  record({ won, place, reeled, outlasted = 0, crew = false, stats = null }) { const d = this.d; d.dives++; d.reeled += reeled; if (won) d.wins++; if (place) d.best = d.best ? Math.min(d.best, place) : place; this.#pay(wages({ won, reeled })); this.#gain(earned({ won, outlasted, reeled }), won); if (stats) this.count(stats, { won, outlasted, crew }); this.save(); }
  hold(list) { this.d.pending = list; this.save(); }

  // ---- the season: points for every dive, a prize at each level of the Diver Pass, and challenges ----
  // Where you stand in the season that is on now, whichever you last dived in.
  get season() { const d = this.d, n = seasonAt(), on = d.sn === n, points = on ? d.sp : 0, theme = themeOf(n), set = setOf(theme).map((c) => ({ ...c, n: on ? d.sc[c.id] || 0 : 0 })); return { n, theme, points, wins: on ? d.sw : 0, set, done: set.filter((c) => c.n >= c.need).length, ...stretch(points) }; }
  // The tracks of the Diver Pass you are on. There is one, it is free, and everybody is on it.
  get tracks() { return ['free']; }
  // Keep count for one dive, so the score card can say what it brought. had: how much of each challenge has been counted already.
  begin() { const { n, points } = this.season; this.run = { n, from: points, points: 0, coins: 0, got: [], had: {}, did: [] }; }
  #turn() { const d = this.d, n = seasonAt(); if (d.sn !== n) Object.assign(d, { sn: n, sp: 0, sw: 0, sc: {} }); return themeOf(n); }
  #gain(k, won = false) {
    const d = this.d, T = this.#turn(), a = d.sp; d.sp += k; if (won) d.sw++;
    // A prize you already have, from the last time this season came round, is a pearl instead.
    const got = passed(T, levelOf(a), levelOf(d.sp), this.tracks).map((p) => (this.has(p) ? 'pearl' : p)); for (let i = pearlsAt(a); i < pearlsAt(d.sp); i++) got.push('pearl');
    for (const p of got) this.#grant(p); if (this.run) { this.run.points += k; this.run.got.push(...got); }
  }
  // The challenges, counted as things happen: whatever this dive has brought since the last time it was asked. end: how the dive ended, once it has.
  count(stats, end = { won: false, outlasted: 0, crew: false }) {
    const { run } = this; if (!run) return; let done = false;
    for (const c of setOf(this.#turn())) { const n = c.of(stats, end), more = n - (run.had[c.id] || 0); if (more > 0) { run.had[c.id] = n; done = this.#tick(c, more) || done; } }
    if (done) this.save();
  }
  // One of them has got further. Is it done now? Then it brings points, and enough of them bring the season's diver, or a pearl if you know each other from the last time round.
  #tick(c, k) {
    const { d } = this, was = d.sc[c.id] || 0; if (was >= c.need) return false; d.sc[c.id] = Math.min(c.need, was + k); if (d.sc[c.id] < c.need) return false;
    const nth = doneIn(d.sn, d.sc), p = themeOf(d.sn).diver, gift = nth === ENOUGH ? (this.has(p) ? 'pearl' : p) : ''; if (gift) this.#grant(gift); this.run?.did.push({ ...c, nth, gift }); this.#pay(PAY.challenge); this.#gain(POINTS.challenge); return true;
  }
  #grant(p) { const d = this.d; if (p === 'pearl') d.pearls++; else d.owned = ALL.filter((q) => q === p || this.has(q)); d.fresh = [...d.fresh.filter((q) => q !== p), p]; }

  // ---- the daily challenge: a bonus prize for each day, then pearls once you have them all ----
  did(day) { return this.d.days.includes(day); }
  bonus(like) { const left = BONUS.filter((p) => !this.has(p)); return left.includes(like) ? like : left[0] || 'pearl'; }
  // Yours from this moment, even if the chest is never opened.
  daily(day, like) { if (this.did(day)) return null; const p = this.bonus(like), d = this.d; d.days = [...d.days, day].sort().slice(-DAYS); this.#grant(p); this.#pay(PAY.day); this.#gain(POINTS.day); const c = setOf(themeOf(d.sn)).find((q) => q.id === 'days'); if (c) this.#tick(c, 1); this.save(); return p; }

  // ---- coins, the shop and Couch+ ----
  #pay(n) { this.d.ce += n; if (this.run) this.run.coins += n; }
  get coins() { return Math.max(0, this.d.ce - spent(this.d.got)); }
  price(p) { return priceOf(p, dayOf(), this.couch.on); }
  // Somebody who has paid for it wears it, like a prize: at once, unless it is a suit and they play as one of the people.
  buy(p) { if (!SHOP.includes(p) || this.has(p)) return false; const n = this.price(p); if (n > this.coins) return false; this.#bill(p, n); if (!(isSkin(p) && this.someone)) this.#put(p, true); this.save(); return true; }
  #bill(what, n) { this.d.got = receipts({ ...this.d.got, [what]: n }); this.d.owned = ALL.filter((q) => q === what || this.d.owned.includes(q)); }
  // Couch+ belongs to your account, so it is on only while you are signed in. ever: there has been some, and what came with it is yours. left: in days, today included.
  get couch() { const end = until(this.d.got), left = end - Date.now(); return { ever: end > 0, end, on: this.member && left > 0, left: Math.max(0, Math.ceil(left / 864e5)) }; }
  sit() {
    if (!this.member || this.coins < PLUS.price) return false; const first = !this.couch.ever; let t = Date.now(); while (`couch@${t}` in this.d.got) t++;
    this.#bill(`couch@${t}`, PLUS.price); if (first) { this.d.owned = ALL.filter((q) => COUCH.includes(q) || this.d.owned.includes(q)); this.#turn8('couchtime', true); } this.save(); return true;
  }

  // ---- the game modes you made: see rules.js ----
  get modes() { return this.d.modes.filter((m) => !m.gone).reverse(); }   // the latest first
  // A new one, or a change to one. gone: throw it away. The later copy of each is the one that counts, on every device.
  mode(m) { const was = this.d.modes.find((o) => o.id === m.id); this.d.modes = pile(this.d.modes, [{ ...m, at: Math.max(Date.now(), (was?.at || 0) + 1) }]); this.save(); }

  // ---- skins, unlocked by wins, by dives, by daily challenges, by a season's own or by signing in ----
  left(k) { const n = toGo(k, { ...this.d, days: this.d.days.length, member: this.member }), s = n && k.by === 'season' && this.season; return s && s.theme.id === k.season ? Math.max(1, ENOUGH - s.done) : n; }
  can(id) { const k = skinOf(id); return k ? !this.left(k) : isSkin(id) && this.has(id); }
  get news() { return this.d.look < PEOPLE.length; }
  look() { if (this.news) { this.d.look = PEOPLE.length; this.save(); } }
  // Do you play as one of the people? Then that is who you stay: a new skin or suit waits in the locker until you put it on yourself.
  get someone() { return !!skinOf(this.skin)?.by; }
  dress(id) { if (this.can(id) && this.d.skin !== id) { this.d.skin = id; this.save(); } }
  // The one you are nearest to. A win takes about three dives, and there is one challenge a day. The season has its own place on the page, and so do its divers.
  get next() { const far = (k) => this.left(k) * ({ dives: 1, days: 2.5 }[k.by] || 3); return [...PEOPLE, ...SKINS].filter((k) => k.by !== 'season' && k.by !== 'claude' && k.by !== 'couch' && this.left(k)).sort((a, b) => far(a) - far(b))[0] || null; }

  // Everything won and not yet seen, in the order to show it.
  get waiting() { const d = this.d; return [...(d.pending.length ? [{ kind: 'prize', list: d.pending }] : []), ...d.fresh.map((p) => (isDiver(p) ? { kind: 'skin', k: skinOf(p), p } : { kind: PRIZE[p].season ? 'season' : 'bonus', p })), ...[...PEOPLE.filter((k) => k.need && k.by !== 'season' && !this.left(k) && !d.met.includes(k.id)), ...SKINS.filter((k) => k.need > d.shown && !this.left(k))].map((k) => ({ kind: 'skin', k }))]; }
  seen(w) { const d = this.d; if (w.p) { d.fresh = d.fresh.filter((p) => p !== w.p); if (w.p !== 'pearl' && !(isSkin(w.p) && this.someone)) this.#put(w.p, true); } else if (w.kind === 'skin') { if (w.k.by) d.met = [...d.met, w.k.id]; else d.shown = Math.max(d.shown, w.k.need); if (!this.someone) d.skin = w.k.id; } this.save(); }

  save() { this.d.at = Date.now(); write(LOCKER, this.d); this.onchange(); this.#push(); this.onsaved(); }

  // ---- your account ----
  // Whose progress this browser holds: an account's id, or '' if nobody has signed in here.
  get owner() { const o = read(OWNER); return typeof o?.id === 'string' ? o.id : ''; }
  // Somebody else signs in: what is here is put by for the one it belongs to, and the newcomer's own comes out.
  #hand(id) { const was = this.owner; if (was === id) return; if (was) { write(`${LOCKER}@${was}`, this.d); this.d = clean(read(`${LOCKER}@${id}`)); this.run = null; write(LOCKER, this.d); this.onchange(); } write(OWNER, { id }); }
  // Your own private record. Never blocks play.
  async connect({ id, db }) { try { this.#hand(id); this.doc = db.doc(`data/users/${id}/locker`); await this.#push(true); } catch { /* stay local */ } }
  leave() { this.doc = null; this.#tell('off'); }
  // cloud: off (not signed in), busy, ok (your account has all of it), late (no answer: the next change or the next look tries again), no (this view may not save)
  #tell(s) { if (this.cloud !== s) { this.cloud = s; this.oncloud(); } }
  retry() { if (this.cloud === 'late') this.#push(); }
  // Read, merge, and write back only if something changed.
  async #push(first = false) {
    if (!this.doc) return; if (this.busy) { this.dirty = true; return; } this.busy = true; const doc = this.doc, still = () => this.doc === doc, slow = setTimeout(() => still() && this.#tell('late'), 10000); this.#tell('busy');
    try {
      const snap = await doc.get(); if (!still()) throw 0; const known = !snap.metadata?.fromCache, there = snap.exists ? clean(snap.data()) : null;
      if (there) { const m = merge(this.d, there); if (JSON.stringify(m) !== JSON.stringify(this.d)) { this.d = m; write(LOCKER, m); this.onchange(); } }
      if ((there || known) && this.d.at && JSON.stringify(there) !== JSON.stringify(clean(this.d))) await doc.set({ ...this.d }); if (still()) this.#tell(there || known ? 'ok' : 'late');
    } catch (e) { if (still()) this.#tell(e?.code === 'invalid_argument' || e?.code === 'not_granted' ? 'no' : 'late'); }   // this browser still has it
    clearTimeout(slow); this.busy = false; if (this.dirty && !first) { this.dirty = false; this.#push(); } else if (this.dirty) { this.dirty = false; await this.#push(); }
  }
}

const touch = () => { try { return matchMedia('(hover: none) and (pointer: coarse)').matches; } catch { return false; } };
// The picture: quality is the choice under Graphics, and own means your own mix of PARTS instead. lines: 0 is Automatic. limit: 0 is Unlimited.
export const LINES = [0, 720, 1080, 1440, 2160], LIMITS = [30, 60, 90, 120, 144, 240, 0], PARTS = ['shadows', 'edges', 'glow', 'corners', 'air', 'plants'];
export const DEFAULTS = { sens: 1, fov: 104, vol: 0.8, music: 0.5, invert: false, quality: 'auto', own: false, lines: 0, limit: 0, fps: false, bright: 1, shadows: 1, edges: 0, glow: false, corners: false, air: true, plants: true, data: 'normal', view: 'first', turns: 0, waves: 0, mind: false, game: 'dive', mode: 'solo', skill: 'choppy', autofire: true, sway: true, hits: true, sprint: false };
const ONE_OF = { quality: ['auto', 'low', 'medium', 'high'], lines: LINES, limit: LIMITS, shadows: [0, 1, 2, 3], edges: [0, 2, 4], data: ['normal', 'low'], view: ['first', 'third'], mode: ['solo', 'crew'] };
export class Settings {
  constructor() { this.touch = touch(); const s = read(SETTINGS) || {}; this.v = { ...DEFAULTS }; for (const k in DEFAULTS) if (typeof s[k] === typeof DEFAULTS[k]) this.v[k] = s[k]; let still = false; try { still = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { /* no preference known */ } if (still) for (const k of ['sway', 'hits']) if (!(k in s)) this.v[k] = false; for (const k in ONE_OF) if (!ONE_OF[k].includes(this.v[k])) this.v[k] = DEFAULTS[k]; this.v.bright = Math.min(1.6, Math.max(0.6, this.v.bright)); }
  set(k, v) { this.v[k] = v; write(SETTINGS, this.v); }
}
