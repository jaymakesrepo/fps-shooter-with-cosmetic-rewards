// What you keep between dives: prizes, what is equipped, records and settings.
// Everything is written to this browser first. While you are signed in it also goes to a private
// record on your own Claude account, and the two are merged, so a prize is never lost by either side.
import { isDay } from './daily.js';
import { ALL, BONUS, GUN_IDS, PEOPLE, PRIZE, regionOf, skinOf, SKINS, toGo, WON } from './data.js';
import { earned, levelOf, pearlsAt, POINTS, seasonAt, stretch, themeOf } from './season.js';

const LOCKER = 'slackwater.locker', OWNER = 'slackwater.owner', SETTINGS = 'slackwater.settings';
const read = (k) => { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : null; } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window: keep it in memory */ } };
const num = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const some = (list, from) => (Array.isArray(from) ? list.filter((p) => from.includes(p)) : []);
const DAYS = 400;                                        // finished daily challenges remembered, one line each
const isSuit = (p) => PRIZE[p]?.of === 'suit';           // a suit is something you wear, like the octopuses, so it is kept as your skin

// Accept only what we understand, whatever is stored. Older saves simply lack the later fields.
const clean = (d) => {
  const wins = num(d?.wins), dives = num(d?.dives), days = Array.isArray(d?.days) ? [...new Set(d.days.filter(isDay))].sort().slice(-DAYS) : [], taken = new Set(), sn = num(d?.sn), sp = sn ? num(d?.sp) : 0, may = (k) => !toGo(k, { wins, dives, days: days.length }), k = skinOf(d?.skin);
  const owned = some(ALL, [...(Array.isArray(d?.owned) ? d.owned : []), ...(sn ? themeOf(sn).prizes.slice(0, levelOf(sp)) : [])]);   // a level reached is a prize owned
  return {
    owned, on: some(ALL, d?.on).filter((p) => !isSuit(p) && !taken.has(PRIZE[p].of) && taken.add(PRIZE[p].of)),
    wins, dives, reeled: num(d?.reeled), best: wins ? 1 : num(d?.best),
    pending: Array.isArray(d?.pending) ? d.pending.filter((p) => WON.includes(p)).slice(0, 2) : [],
    skin: (k && may(k)) || (isSuit(d?.skin) && owned.includes(d.skin)) ? d.skin : '', shown: Math.min(wins, num(d?.shown)), met: some(PEOPLE.filter((p) => p.need && may(p)).map((p) => p.id), d?.met), look: Math.min(PEOPLE.length, num(d?.look)),   // shown, met: the octopuses and the people you have been told about; look: how many people there were when you last opened the locker
    days, pearls: num(d?.pearls),
    fresh: Array.isArray(d?.fresh) ? [...new Set(d.fresh)].filter((p) => p === 'pearl' || (ALL.includes(p) && !WON.includes(p) && owned.includes(p))).slice(0, 12) : [],
    sn, sp, sw: sn ? Math.min(wins, num(d?.sw)) : 0,      // the season you last dived in, your points in it and your wins in it
    hide: d?.hide === true, rg: regionOf(d?.rg), at: num(d?.at),
  };
};
// Union of prizes and finished days, best of records; the newer copy decides what is worn and what is still to be opened.
// Points and wins in a season only ever grow, so the later season counts, and in the same one the higher number.
export function merge(a, b) {
  a = clean(a); b = clean(b); const n = a.at >= b.at ? a : b, owned = [...a.owned, ...b.owned], top = (k) => Math.max(a[k], b[k]), sn = top('sn'), late = (k) => Math.max(a.sn === sn ? a[k] : 0, b.sn === sn ? b[k] : 0);
  return clean({ ...n, owned, on: n.on.filter((p) => owned.includes(p)), wins: top('wins'), dives: top('dives'), reeled: top('reeled'), best: a.best && b.best ? Math.min(a.best, b.best) : a.best || b.best, shown: top('shown'), met: [...a.met, ...b.met], look: top('look'), days: [...a.days, ...b.days], pearls: top('pearls'), sn, sp: late('sp'), sw: late('sw') });
}

export class Locker {
  constructor() { this.d = clean(read(LOCKER)); this.run = null; this.doc = null; this.busy = false; this.dirty = false; this.onchange = () => {}; this.onsaved = () => {}; this.cloud = 'off'; this.oncloud = () => {}; }   // onsaved: only for what you did here, not for what arrived
  has(p) { return this.d.owned.includes(p); }
  worn(p) { return isSuit(p) ? this.d.skin === p : this.d.on.includes(p); }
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

  #put(p, on) { if (isSuit(p)) { if (on) this.d.skin = p; else if (this.d.skin === p) this.d.skin = ''; return; } this.d.on = ALL.filter((q) => (q === p ? on : this.worn(q) && !(on && PRIZE[q].of === PRIZE[p].of))); }
  wear(p, on) { if (!this.has(p)) return; this.#put(p, on); this.save(); }
  award(p) { if (WON.includes(p) && !this.has(p)) this.d.owned = ALL.filter((q) => q === p || this.has(q)); this.d.pending = []; if (isSuit(p) && this.someone) this.save(); else this.wear(p, true); }
  // Two things to choose between after a win: the gold gun you used most, and the next of the rest, which starts with the rainbow knife.
  offer(killsBy = {}, by = {}) {
    const guns = [...GUN_IDS].sort((a, b) => (killsBy[b] || 0) - (killsBy[a] || 0) || (by[b] || 0) - (by[a] || 0)).filter((g) => !this.has(g)), rest = WON.filter((p) => !GUN_IDS.includes(p) && !this.has(p));
    return (guns.length && rest.length ? [rest[0], guns[0]] : [...rest, ...guns]).slice(0, 2);
  }
  // place: where you finished, or 0 when that says nothing about you alone, as in a dive a crew did not win. outlasted: how many rivals went before you.
  record({ won, place, reeled, outlasted = 0 }) { const d = this.d; d.dives++; d.reeled += reeled; if (won) d.wins++; if (place) d.best = d.best ? Math.min(d.best, place) : place; this.#gain(earned({ won, outlasted, reeled }), won); this.save(); }
  hold(list) { this.d.pending = list; this.save(); }

  // ---- the season: points for every dive, and a prize at each level ----
  // Where you stand in the season that is on now, whichever you last dived in.
  get season() { const d = this.d, n = seasonAt(), on = d.sn === n, points = on ? d.sp : 0; return { n, theme: themeOf(n), points, wins: on ? d.sw : 0, ...stretch(points) }; }
  // Keep count for one dive, so the score card can say what it brought.
  begin() { const { n, points } = this.season; this.run = { n, from: points, points: 0, got: [] }; }
  #gain(k, won = false) {
    const d = this.d, n = seasonAt(), T = themeOf(n); if (d.sn !== n) Object.assign(d, { sn: n, sp: 0, sw: 0 }); const a = d.sp; d.sp += k; if (won) d.sw++;
    // A prize you already have, from the last time this season came round, is a pearl instead.
    const got = T.prizes.slice(levelOf(a), levelOf(d.sp)).map((p) => (this.has(p) ? 'pearl' : p)); for (let i = pearlsAt(a); i < pearlsAt(d.sp); i++) got.push('pearl');
    for (const p of got) this.#grant(p); if (this.run) { this.run.points += k; this.run.got.push(...got); }
  }
  #grant(p) { const d = this.d; if (p === 'pearl') d.pearls++; else d.owned = ALL.filter((q) => q === p || this.has(q)); d.fresh = [...d.fresh.filter((q) => q !== p), p]; }

  // ---- the daily challenge: a bonus prize for each day, then pearls once you have them all ----
  did(day) { return this.d.days.includes(day); }
  bonus(like) { const left = BONUS.filter((p) => !this.has(p)); return left.includes(like) ? like : left[0] || 'pearl'; }
  // Yours from this moment, even if the chest is never opened.
  daily(day, like) { if (this.did(day)) return null; const p = this.bonus(like), d = this.d; d.days = [...d.days, day].sort().slice(-DAYS); this.#grant(p); this.#gain(POINTS.day); this.save(); return p; }

  // ---- skins, unlocked by wins, by dives or by daily challenges ----
  left(k) { return toGo(k, { ...this.d, days: this.d.days.length }); }
  can(id) { const k = skinOf(id); return k ? !this.left(k) : isSuit(id) && this.has(id); }
  get news() { return this.d.look < PEOPLE.length; }
  look() { if (this.news) { this.d.look = PEOPLE.length; this.save(); } }
  // Do you play as one of the people? Then that is who you stay: a new skin or suit waits in the locker until you put it on yourself.
  get someone() { return !!skinOf(this.d.skin)?.by; }
  dress(id) { if (this.can(id) && this.d.skin !== id) { this.d.skin = id; this.save(); } }
  // The one you are nearest to. A win takes about three dives, and there is one challenge a day.
  get next() { const far = (k) => this.left(k) * ({ dives: 1, days: 2.5 }[k.by] || 3); return [...PEOPLE, ...SKINS].filter((k) => this.left(k)).sort((a, b) => far(a) - far(b))[0] || null; }

  // Everything won and not yet seen, in the order to show it.
  get waiting() { const d = this.d; return [...(d.pending.length ? [{ kind: 'prize', list: d.pending }] : []), ...d.fresh.map((p) => ({ kind: PRIZE[p].season ? 'season' : 'bonus', p })), ...[...PEOPLE.filter((k) => k.need && !this.left(k) && !d.met.includes(k.id)), ...SKINS.filter((k) => k.need > d.shown && !this.left(k))].map((k) => ({ kind: 'skin', k }))]; }
  seen(w) { const d = this.d; if (w.p) { d.fresh = d.fresh.filter((p) => p !== w.p); if (w.p !== 'pearl' && !(isSuit(w.p) && this.someone)) this.#put(w.p, true); } if (w.kind === 'skin') { if (w.k.by) d.met = [...d.met, w.k.id]; else d.shown = Math.max(d.shown, w.k.need); if (!this.someone) d.skin = w.k.id; } this.save(); }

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
export const DEFAULTS = { sens: 1, fov: 104, vol: 0.8, music: 0.5, invert: false, quality: 'auto', own: false, lines: 0, limit: 0, fps: false, bright: 1, shadows: 1, edges: 0, glow: false, corners: false, air: true, plants: true, data: 'normal', mode: 'solo', skill: 'choppy', autofire: true, sway: true, sprint: false };
const ONE_OF = { quality: ['auto', 'low', 'medium', 'high'], lines: LINES, limit: LIMITS, shadows: [0, 1, 2, 3], edges: [0, 2, 4], data: ['normal', 'low'], mode: ['solo', 'crew'] };
export class Settings {
  constructor() { this.touch = touch(); const s = read(SETTINGS) || {}; this.v = { ...DEFAULTS }; for (const k in DEFAULTS) if (typeof s[k] === typeof DEFAULTS[k]) this.v[k] = s[k]; let still = false; try { still = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { /* no preference known */ } if (still && !('sway' in s)) this.v.sway = false; for (const k in ONE_OF) if (!ONE_OF[k].includes(this.v[k])) this.v[k] = DEFAULTS[k]; this.v.bright = Math.min(1.6, Math.max(0.6, this.v.bright)); }
  set(k, v) { this.v[k] = v; write(SETTINGS, this.v); }
}
