// The wins board: everyone who plays this copy of the game, most wins first, of all time or of this season.
// Each diver can write one line, their own, and read everybody's.
import { ALL, PRIZE, SKINS, suitOf } from './data.js';
import { $, make } from './menu.js';
import { levelOf, seasonAt } from './season.js';

const SHOW = 100, SLOW = 10000;
const num = (v, max = 99999) => (Number.isFinite(v) && v > 0 ? Math.min(max, Math.floor(v)) : 0);

// What a diver shares, and also the gate for what comes back: a line is only ever numbers, and things we have a name for.
// sn, sp, sw: the season they last dived in, and their points and wins in it.
export function tidy(v) {
  const wins = num(v?.wins), got = Array.isArray(v?.prizes) ? v.prizes : [], prizes = ALL.filter((p) => got.includes(p)), sn = num(v?.sn, 999);
  return { wins, dives: Math.max(wins, num(v?.dives)), best: wins ? 1 : num(v?.best, 20), prizes, skin: SKINS.some((k) => k.id && k.id === v?.skin && k.need <= wins) || (suitOf(v?.skin) && prizes.includes(v.skin)) ? v.skin : '', days: num(v?.days, 9999), sn, sp: sn ? num(v?.sp) : 0, sw: sn ? Math.min(wins, num(v?.sw)) : 0 };
}
export const lineOf = (d) => tidy({ wins: d.wins, dives: d.dives, best: d.best, prizes: d.owned, skin: d.skin, days: d.days.length, sn: d.sn, sp: d.sp, sw: d.sw });
// Most wins first. The same number of wins is the same place; among those, more prizes and then fewer dives go on top.
// For one season: only those who have dived in it, by their wins in it and then their points.
export function rank(rows, season = 0) {
  const key = season ? 'sw' : 'wins', L = rows.filter((r) => !season || r.sn === season).sort((a, b) => b[key] - a[key] || (season ? b.sp - a.sp : 0) || b.prizes.length - a.prizes.length || a.dives - b.dives || (a.id < b.id ? -1 : 1)); let n = 0;
  return L.map((r, i) => ({ ...r, place: i && L[i - 1][key] === r[key] ? n : (n = i + 1) }));
}

export class Board {
  // state: wait (no answer yet), on, lost (it stopped answering), none (this view has no board)
  constructor(locker) { Object.assign(this, { locker, state: 'wait', rows: [], id: null, row: null, user: null, names: {}, can: null, owner: false, busy: false, again: false, first: false, onchange: () => {} }); this.late = setTimeout(() => this.state === 'wait' && this.#turn('lost'), SLOW); }
  #turn(s) { this.state = s; clearTimeout(this.late); this.onchange(); }
  none() { this.#turn('none'); }

  // Reading takes nothing but being able to open the game.
  async connect({ db, user }) {
    try {
      this.user = user; this.db = db; const ask = async (f) => { try { return await f(); } catch { return null; } };
      db.collection('board').orderBy('wins', 'desc').limit(SHOW).onSnapshot((s) => { this.rows = rank(s.docs.map((d) => ({ id: d.id, ...tidy(d.data()) })).filter((r) => r.dives)); this.#turn('on'); this.call(); }, () => this.#turn(this.rows.length ? 'on' : 'lost'));
      this.can = await ask(() => user.can('data.write')); this.owner = (await ask(() => user.isOwner())) === true; this.onchange();
    } catch { this.#turn('lost'); }
  }
  // Signed in: from now on this is you, and your line is kept up to date. Signed out: it stays as it is.
  join(id) { this.id = id; this.row = this.db.doc(`board/${id}`); this.have = undefined; this.onchange(); if (this.wanted) this.sync(); }
  leave() { this.id = this.row = null; this.have = undefined; this.wanted = this.first = false; this.onchange(); }
  // What to call people. Asked for afresh every time, because names belong to them and can change.
  async call() { try { const ids = this.rows.map((r) => r.id), p = await this.user.profiles(ids), n = Object.fromEntries(ids.map((i) => [i, p[i]?.name || ''])); if (JSON.stringify(n) !== JSON.stringify(this.names)) { this.names = n; this.onchange(); } } catch { /* they stay 'A diver' */ } }

  get mine() { return this.rows.find((r) => r.id === this.id) || null; }
  // Bring your own line up to date. Called when a dive or a choice has changed it, and when you look at the board; never by just loading the game.
  async sync() {
    if (!this.row) { this.wanted = true; return; } if (this.can === false) return; if (this.busy) { this.again = true; return; } this.busy = true;
    try {
      if (this.have === undefined) { const s = await this.row.get(); if (!s.exists && s.metadata?.fromCache) throw 0; this.have = s.exists ? tidy(s.data()) : null; }
      const d = this.locker.d, want = d.hide || !d.dives ? null : lineOf(d); if (JSON.stringify(want) !== JSON.stringify(this.have)) { if (want) await this.row.set(want); else await this.row.delete(); this.first ||= !this.have && !!want; this.have = want; this.onchange(); }
    } catch (e) { if (e?.code === 'invalid_argument' || e?.code === 'not_granted') { this.can = false; this.onchange(); } /* anything else: the next change tries again */ }
    this.busy = false; if (this.again) { this.again = false; this.sync(); }
  }
}

// ---- drawing it ----------------------------------------------------------------------------------------
const COLS = 6, MOST = COLS * 2, CW = 100, CH = 40, times = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
export function boardView({ board, locker, account, thumbs, keyFor, faceOf }) {
  const rows = new Map(), say = (e, s) => { if (e.textContent !== s) e.textContent = s; }; let season = false;
  function rowFor(id) {
    if (rows.has(id)) return rows.get(id); const li = document.createElement('li'), n = make('b', li, { className: 'n' }), face = make('canvas', li, { className: 'face', width: 128, height: 128 }), who = make('div', li, { className: 'who' }), name = make('b', who), more = make('span', who), haul = make('div', li, { className: 'haul' }), w = make('p', li, { className: 'w' }), wn = make('b', w), wt = make('span', w); haul.setAttribute('role', 'img'); face.setAttribute('role', 'img');
    const o = { li, n, face, name, more, haul, wn, wt, key: '' }; rows.set(id, o); return o;
  }
  function fill(r) {
    const o = rowFor(r.id), me = r.id === board.id || r.id === 'you', wins = season ? r.sw : r.wins; o.li.className = me ? 'me' : ''; say(o.n, r.place ? String(r.place) : ''); say(o.name, board.names[r.id] || (me ? 'You' : 'A diver'));
    say(o.more, season ? `Level ${levelOf(r.sp)}, ${times(r.sp, 'point')}` : `${times(r.dives, 'dive')}${r.days ? `, ${times(r.days, 'daily challenge')}` : ''}`); say(o.wn, String(wins)); say(o.wt, wins === 1 ? 'win' : 'wins');
    const key = `${r.skin}|${r.prizes}`; if (o.key !== key) { // their diver, and the prizes they have: twelve pictures at most, then how many more
      o.key = key; thumbs.into(o.face, faceOf(r.skin)); o.face.setAttribute('aria-label', (SKINS.find((k) => k.id === r.skin) || PRIZE[r.skin]).name); const L = r.prizes, over = L.length > MOST ? L.length - MOST + 1 : 0; o.haul.replaceChildren(); for (const p of L.slice(0, over ? MOST - 1 : MOST)) thumbs.into(make('canvas', o.haul, { width: CW, height: CH }), keyFor(p)); if (over) make('b', o.haul, { textContent: `+${over}` });
      o.haul.setAttribute('aria-label', L.length ? L.map((p) => PRIZE[p].name).join(', ') : 'No prizes yet');
    } return o.li;
  }
  function draw() {
    const { state, id } = board, d = locker.d, n = season ? seasonAt() : 0, mine = board.mine, out = state !== 'on', self = { id: 'you', place: 0, ...lineOf(d) }, here = d.dives && (!n || d.sn === n); let list = out ? (here ? [self] : []) : rank(board.rows, n);
    if (!out && !mine && here) { if (d.hide || !board.row || board.can === false) list.push(self); else list = rank([...board.rows, self], n); }   // yours is on its way: show it where it will be
    $('b-rows').replaceChildren(...list.map(fill)); const others = !out && list.some((r) => r.id !== id && r.id !== 'you'); [...$('b-when').children].forEach((b, i) => b.setAttribute('aria-pressed', !!i === season));
    say($('b-say'), state === 'wait' ? 'Fetching the board' : state === 'none' ? 'The shared board is not available in this view, so this is only your own line.' : state === 'lost' ? 'The board is not answering right now. Your own wins are safe.' : board.can === false ? 'You can look at the board but not add to it. Whoever shared the game with you can change that.' : !board.row ? (account.state === 'wait' ? '' : `${locker.d.dives ? 'Only you can see your own line here. ' : ''}${account.state === 'off' ? 'Sign in with Claude' : 'Sign in to Claude itself'} to put it on the board.`.replace(/^(Sign.*) it /, '$1 your own wins ')) : d.hide ? 'You are not on the board. Only you can see your own line here.' : !list.length ? (season ? 'Nobody has finished a dive this season yet.' : 'Nobody has finished a dive yet.') : others ? '' : board.owner ? 'Only you so far. Share the game with people who can edit or contribute, and they join you here after their first dive.' : 'Only you so far.'); $('b-say').hidden = !$('b-say').textContent;
    const may = !out && !!board.row && board.can !== false; $('b-mine').hidden = !may; $('b-in').hidden = account.state !== 'off'; $('b-show').checked = !d.hide;
  }
  ['All time', 'This season'].forEach((s, i) => make('button', $('b-when'), { type: 'button', textContent: s }).addEventListener('click', () => { season = !!i; draw(); }));
  $('b-show').addEventListener('change', () => { locker.d.hide = !$('b-show').checked; locker.save(); draw(); });
  return { draw };
}
