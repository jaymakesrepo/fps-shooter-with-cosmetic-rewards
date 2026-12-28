// What you keep between dives: prizes, what is equipped, records and settings.
// Everything is written to this browser first. Where the page can also reach your own
// private record on claude.ai, the two are merged, so a prize is never lost by either side.
import { isDay } from './daily.js';
import { BONUS, GUN_IDS, PRIZE, SKINS, WON } from './data.js';

const LOCKER = 'slackwater.locker', SETTINGS = 'slackwater.settings';
export const PRIZES = WON;                               // the knife, then a gold finish for each gun
const ALL = [...WON, ...BONUS];
const read = (k) => { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : null; } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window: keep it in memory */ } };
const num = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const some = (list, from) => (Array.isArray(from) ? list.filter((p) => from.includes(p)) : []);
const DAYS = 400;                                        // finished daily challenges remembered, one line each

// Accept only what we understand, whatever is stored. Older saves simply lack the later fields.
const clean = (d) => {
  const owned = some(ALL, d?.owned), wins = num(d?.wins), taken = new Set();
  return {
    owned, on: some(ALL, d?.on).filter((p) => !taken.has(PRIZE[p].of) && taken.add(PRIZE[p].of)),
    wins, dives: num(d?.dives), reeled: num(d?.reeled), best: wins ? 1 : num(d?.best),
    pending: Array.isArray(d?.pending) ? d.pending.filter((p) => WON.includes(p)).slice(0, 2) : [],
    skin: SKINS.some((k) => k.id && k.id === d?.skin && k.need <= wins) ? d.skin : '', shown: Math.min(wins, num(d?.shown)),
    days: Array.isArray(d?.days) ? [...new Set(d.days.filter(isDay))].sort().slice(-DAYS) : [], pearls: num(d?.pearls),
    fresh: Array.isArray(d?.fresh) ? [...new Set(d.fresh)].filter((p) => p === 'pearl' || (BONUS.includes(p) && owned.includes(p))).slice(0, 8) : [],
    hide: d?.hide === true, at: num(d?.at),
  };
};
// Union of prizes and finished days, best of records; the newer copy decides what is worn and what is still to be opened.
export function merge(a, b) {
  a = clean(a); b = clean(b); const n = a.at >= b.at ? a : b, owned = [...a.owned, ...b.owned], top = (k) => Math.max(a[k], b[k]);
  return clean({ ...n, owned, on: n.on.filter((p) => owned.includes(p)), wins: top('wins'), dives: top('dives'), reeled: top('reeled'), best: a.best && b.best ? Math.min(a.best, b.best) : a.best || b.best, shown: top('shown'), days: [...a.days, ...b.days], pearls: top('pearls') });
}

export class Locker {
  constructor() { this.d = clean(read(LOCKER)); this.doc = null; this.busy = false; this.dirty = false; this.onchange = () => {}; this.onsaved = () => {}; }   // onsaved: only for what you did here, not for what arrived
  has(p) { return this.d.owned.includes(p); }
  worn(p) { return this.d.on.includes(p); }
  // The finish each gun gets when you pick it up, and the knife you dive with.
  get finish() { return Object.fromEntries(this.d.on.filter((p) => PRIZE[p].finish).map((p) => [PRIZE[p].of, PRIZE[p].finish])); }
  get knife() { const p = this.d.on.find((q) => PRIZE[q].of === 'knife'); return p ? PRIZE[p].model : 'shucker'; }
  get knives() { return ['shucker', ...ALL.filter((p) => PRIZE[p].of === 'knife' && this.has(p)).map((p) => PRIZE[p].model)]; }   // every knife you could carry
  carry(model) { const p = ALL.find((q) => PRIZE[q].of === 'knife' && PRIZE[q].model === model); if (p) this.wear(p, true); else { const on = this.d.on.find((q) => PRIZE[q].of === 'knife'); if (on) this.wear(on, false); } }
  get full() { return WON.every((p) => this.has(p)); }

  #put(p, on) { this.d.on = ALL.filter((q) => (q === p ? on : this.worn(q) && !(on && PRIZE[q].of === PRIZE[p].of))); }
  wear(p, on) { if (!this.has(p)) return; this.#put(p, on); this.save(); }
  award(p) { if (WON.includes(p) && !this.has(p)) this.d.owned = ALL.filter((q) => q === p || this.has(q)); this.d.pending = []; this.wear(p, true); }
  // Two things to choose between after a win: the knife and the gold gun you used most.
  offer(killsBy = {}, by = {}) {
    const rank = [...GUN_IDS].sort((a, b) => (killsBy[b] || 0) - (killsBy[a] || 0) || (by[b] || 0) - (by[a] || 0)), left = rank.filter((g) => !this.has(g));
    return this.has('rainbow') ? left.slice(0, 2) : ['rainbow', ...left].slice(0, 2);
  }
  // place: where you finished, or 0 when that says nothing about you alone, as in a dive a crew did not win.
  record({ won, place, reeled }) { const d = this.d; d.dives++; d.reeled += reeled; if (won) d.wins++; if (place) d.best = d.best ? Math.min(d.best, place) : place; this.save(); }
  hold(list) { this.d.pending = list; this.save(); }

  // ---- the daily challenge: a bonus prize for each day, then pearls once you have them all ----
  did(day) { return this.d.days.includes(day); }
  bonus(like) { const left = BONUS.filter((p) => !this.has(p)); return left.includes(like) ? like : left[0] || 'pearl'; }
  // Yours from this moment, even if the chest is never opened.
  daily(day, like) { if (this.did(day)) return null; const p = this.bonus(like), d = this.d; d.days = [...d.days, day].sort().slice(-DAYS); if (p === 'pearl') d.pearls++; else d.owned = ALL.filter((q) => q === p || this.has(q)); d.fresh = [...d.fresh.filter((q) => q !== p), p]; this.save(); return p; }

  // ---- skins, unlocked by the number of wins ----
  can(id) { return SKINS.some((k) => k.id === id && k.need <= this.d.wins); }
  dress(id) { if (this.can(id) && this.d.skin !== id) { this.d.skin = id; this.save(); } }
  get next() { return SKINS.find((k) => k.need > this.d.wins) || null; }

  // Everything won and not yet seen, in the order to show it.
  get waiting() { const d = this.d; return [...(d.pending.length ? [{ kind: 'prize', list: d.pending }] : []), ...d.fresh.map((p) => ({ kind: 'bonus', p })), ...SKINS.filter((k) => k.need > d.shown && k.need <= d.wins).map((k) => ({ kind: 'skin', k }))]; }
  seen(w) { const d = this.d; if (w.kind === 'bonus') { d.fresh = d.fresh.filter((p) => p !== w.p); if (w.p !== 'pearl') this.#put(w.p, true); } if (w.kind === 'skin') { d.shown = Math.max(d.shown, w.k.need); d.skin = w.k.id; } this.save(); }

  save() { this.d.at = Date.now(); write(LOCKER, this.d); this.onchange(); this.#push(); this.onsaved(); }

  // Your own private record, if this view offers one. Never blocks play.
  async connect({ id, db }) { try { if (!id || !db) return; this.doc = db.doc(`data/users/${id}/locker`); await this.#push(true); } catch { /* stay local */ } }
  // Read, merge, and write back only if something changed.
  async #push(first = false) {
    if (!this.doc) return; if (this.busy) { this.dirty = true; return; } this.busy = true;
    try {
      const snap = await this.doc.get(), known = !snap.metadata?.fromCache, there = snap.exists ? clean(snap.data()) : null;
      if (there) { const m = merge(this.d, there); if (JSON.stringify(m) !== JSON.stringify(this.d)) { this.d = m; write(LOCKER, m); this.onchange(); } }
      if ((there || known) && this.d.at && JSON.stringify(there) !== JSON.stringify(clean(this.d))) await this.doc.set({ ...this.d });
    } catch { /* offline or refused: this browser still has it, and the next change tries again */ }
    this.busy = false; if (this.dirty && !first) { this.dirty = false; this.#push(); } else if (this.dirty) { this.dirty = false; await this.#push(); }
  }
}

const touch = () => { try { return matchMedia('(hover: none) and (pointer: coarse)').matches; } catch { return false; } };
export const DEFAULTS = { sens: 1, fov: 104, vol: 0.8, music: 0.5, invert: false, quality: 'auto', mode: 'solo', skill: 'choppy', autofire: true, sway: true, sprint: false };
export class Settings {
  constructor() { this.touch = touch(); const s = read(SETTINGS) || {}; this.v = { ...DEFAULTS }; for (const k in DEFAULTS) if (typeof s[k] === typeof DEFAULTS[k]) this.v[k] = s[k]; let still = false; try { still = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { /* no preference known */ } if (still && !('sway' in s)) this.v.sway = false; if (this.v.mode !== 'crew') this.v.mode = 'solo'; }
  set(k, v) { this.v[k] = v; write(SETTINGS, this.v); }
}
