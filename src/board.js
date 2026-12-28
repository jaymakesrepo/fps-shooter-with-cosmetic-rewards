// The wins board: everyone who plays this copy of the game, most wins first.
// Each diver can write one line, their own, and read everybody's.
import { BONUS, PRIZE, SKINS, WON } from './data.js';
import { $, make } from './menu.js';

const ALL = [...WON, ...BONUS], SHOW = 100, SLOW = 10000;
const num = (v, max = 99999) => (Number.isFinite(v) && v > 0 ? Math.min(max, Math.floor(v)) : 0);

// What a diver shares, and also the gate for what comes back: a line is only ever numbers, and things we have a name for.
export function tidy(v) {
  const wins = num(v?.wins), got = Array.isArray(v?.prizes) ? v.prizes : [];
  return { wins, dives: Math.max(wins, num(v?.dives)), best: wins ? 1 : num(v?.best, 20), prizes: ALL.filter((p) => got.includes(p)), skin: SKINS.some((k) => k.id && k.id === v?.skin && k.need <= wins) ? v.skin : '', days: num(v?.days, 9999) };
}
export const lineOf = (d) => tidy({ wins: d.wins, dives: d.dives, best: d.best, prizes: d.owned, skin: d.skin, days: d.days.length });
// Most wins first. The same number of wins is the same place; among those, more prizes and then fewer dives go on top.
export function rank(rows) {
  const L = [...rows].sort((a, b) => b.wins - a.wins || b.prizes.length - a.prizes.length || a.dives - b.dives || (a.id < b.id ? -1 : 1)); let n = 0;
  return L.map((r, i) => ({ ...r, place: i && L[i - 1].wins === r.wins ? n : (n = i + 1) }));
}

export class Board {
  // state: wait (no answer yet), on, lost (it stopped answering), none (this view has no board)
  constructor(locker) { Object.assign(this, { locker, state: 'wait', rows: [], id: null, row: null, user: null, names: {}, can: null, owner: false, busy: false, again: false, first: false, onchange: () => {} }); this.late = setTimeout(() => this.state === 'wait' && this.#turn('lost'), SLOW); }
  #turn(s) { this.state = s; clearTimeout(this.late); this.onchange(); }
  none() { this.#turn('none'); }

  async connect({ id, db, user }) {
    try {
      this.user = user; this.id = id; this.row = id ? db.doc(`board/${id}`) : null; if (!id) this.can = false; const ask = async (f) => { try { return await f(); } catch { return null; } };
      db.collection('board').orderBy('wins', 'desc').limit(SHOW).onSnapshot((s) => { this.rows = rank(s.docs.map((d) => ({ id: d.id, ...tidy(d.data()) })).filter((r) => r.dives)); this.#turn('on'); this.call(); }, () => this.#turn(this.rows.length ? 'on' : 'lost'));
      if (id) this.can = await ask(() => user.can('data.write')); this.owner = (await ask(() => user.isOwner())) === true; this.onchange(); if (this.wanted) this.sync();
    } catch { this.#turn('lost'); }
  }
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
const COLS = 6, CW = 100, CH = 40, TINT = '#7f999c';
export function boardView({ board, locker, thumbs, faces, keyFor }) {
  const ghost = new Map(), rows = new Map(), shade = (k) => { if (!ghost.has(k)) { const im = thumbs.get(k), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = TINT; g.fillRect(0, 0, c.width, c.height); ghost.set(k, c); } return ghost.get(k); };
  const say = (e, s) => { if (e.textContent !== s) e.textContent = s; };
  function rowFor(id) {
    if (rows.has(id)) return rows.get(id); const li = document.createElement('li'), n = make('b', li, { className: 'n' }), face = make('canvas', li, { className: 'face', width: 128, height: 128 }), who = make('div', li, { className: 'who' }), name = make('b', who), more = make('span', who), haul = make('canvas', li, { className: 'haul', width: COLS * CW, height: 2 * CH }), w = make('p', li, { className: 'w' }), wn = make('b', w), wt = make('span', w); haul.setAttribute('role', 'img'); face.setAttribute('role', 'img');
    const o = { li, n, face, name, more, haul, wn, wt, key: '' }; rows.set(id, o); return o;
  }
  function fill(r) {
    const o = rowFor(r.id), me = r.id === board.id || r.id === 'you'; o.li.className = me ? 'me' : ''; say(o.n, r.place ? String(r.place) : ''); say(o.name, board.names[r.id] || (me ? 'You' : 'A diver')); say(o.more, `${r.dives === 1 ? '1 dive' : `${r.dives} dives`}${r.days ? `, ${r.days === 1 ? '1 daily challenge' : `${r.days} daily challenges`}` : ''}`); say(o.wn, String(r.wins)); say(o.wt, r.wins === 1 ? 'win' : 'wins');
    const key = `${r.skin}|${r.prizes}`; if (o.key !== key) {
      o.key = key; const f = o.face.getContext('2d'); f.clearRect(0, 0, 128, 128); f.drawImage(faces.get(r.skin), 0, 0, 128, 128); o.face.setAttribute('aria-label', SKINS.find((k) => k.id === r.skin).name); const g = o.haul.getContext('2d'); g.clearRect(0, 0, o.haul.width, o.haul.height);
      ALL.forEach((p, i) => { const has = r.prizes.includes(p), k = keyFor(p); g.globalAlpha = has ? 1 : 0.34; g.drawImage(has ? thumbs.get(k) : shade(k), (i % COLS) * CW + 3, Math.floor(i / COLS) * CH + 1, CW - 6, CH - 2); }); o.haul.setAttribute('aria-label', r.prizes.length ? r.prizes.map((p) => PRIZE[p].name).join(', ') : 'No prizes yet');
    } return o.li;
  }
  function draw() {
    const { state, id } = board, d = locker.d, mine = board.mine, out = state !== 'on', self = { id: 'you', place: 0, ...lineOf(d) }; let list = out ? (d.dives ? [self] : []) : board.rows.slice();
    if (!out && !mine && d.dives) { if (d.hide || !board.row || board.can === false) list.push(self); else list = rank([...list, self]); }   // yours is on its way: show it where it will be
    $('b-rows').replaceChildren(...list.map(fill)); const others = !out && list.some((r) => r.id !== id && r.id !== 'you');
    say($('b-say'), state === 'wait' ? 'Fetching the board' : state === 'none' ? 'The shared board is not available in this view, so this is only your own line.' : state === 'lost' ? 'The board is not answering right now. Your own wins are safe.' : board.can === false ? 'You can look at the board but not add to it. Whoever shared the game with you can change that.' : d.hide ? 'You are not on the board. Only you can see your own line here.' : !list.length ? 'Nobody has finished a dive yet.' : others ? '' : board.owner ? 'Only you so far. Share the game with people who can edit or contribute, and they join you here after their first dive.' : 'Only you so far.'); $('b-say').hidden = !$('b-say').textContent;
    const may = !out && !!board.row && board.can !== false; $('b-mine').hidden = !may; $('b-show').checked = !d.hide;
  }
  $('b-show').addEventListener('change', () => { locker.d.hide = !$('b-show').checked; locker.save(); draw(); });
  return { draw };
}
