// The game modes, under the first screen: the ones that come with the game, the ones players have shared, and your own.
import { drawFlag } from './growth.js';
import { $, make } from './menu.js';
import { aim, asMode, lines, MINE, OFFICIAL, officialOf, pile, SHARED } from './rules.js';

const FRESH = 60000, SLOW = 10000, ROOM = 60, PAGE = 24;   // how long an answer is good for, how long to wait for one, how many people's modes are fetched, and how many modes are shown at once
const open = (list) => pile(Array.isArray(list) ? list : []).filter((m) => !m.gone && m.open).slice(-SHARED);

// What players have shared. Everybody has one place there, under their own account, and only they can write to it.
export class Shelf {
  // state: wait (not asked yet, or no answer yet), on, lost (no answer), none (this view has no shelf)
  constructor(locker) { Object.assign(this, { locker, state: 'wait', rows: [], names: {}, id: null, doc: null, db: null, can: null, at: 0, wanted: false, asking: false, busy: false, again: false, late: false, have: undefined, onchange: () => {} }); }
  #turn(s) { this.state = s; this.onchange(); }
  none() { this.#turn('none'); }
  async connect({ db, user }) { this.db = db; this.user = user; if (this.wanted) this.look(); try { this.can = await user.can('data.write'); } catch { /* not told: try, and see */ } this.onchange(); }
  join(id) { this.id = id; this.doc = this.db.doc(`modes/${id}`); this.have = undefined; this.onchange(); if (this.owed) this.sync(); }
  leave() { this.id = this.doc = null; this.have = undefined; this.onchange(); }

  // Somebody wants to see them. Nothing is fetched before that, and not again while the last answer is still fresh.
  async look() {
    this.wanted = true; if (!this.db || this.asking || (this.state === 'on' && Date.now() - this.at < FRESH)) return; this.asking = true; if (this.state === 'lost') this.#turn('wait'); const late = setTimeout(() => this.state === 'wait' && this.#turn('lost'), SLOW);
    try {
      const s = await this.db.collection('modes').limit(ROOM).get(); this.rows = s.docs.map((d) => ({ id: d.id, list: open(d.data()?.list) })).filter((r) => r.list.length); this.at = Date.now(); this.#turn('on');
      try { const ids = this.rows.map((r) => r.id), p = ids.length ? await this.user.profiles(ids) : {}; this.names = Object.fromEntries(ids.map((i) => [i, p[i]?.name || ''])); this.onchange(); } catch { /* they stay 'a diver' */ }
    } catch { if (this.state === 'wait') this.#turn('lost'); } clearTimeout(late); this.asking = false;
  }
  // Everything on it, the latest first. Yours come straight from your locker, so they are always as you left them.
  get list() { const { id, locker, names } = this; return [...this.rows.filter((r) => r.id !== id).flatMap((r) => r.list.map((m) => ({ m, by: r.id, who: names[r.id] || 'a diver' }))), ...(id ? open(locker.d.modes).map((m) => ({ m, by: id, who: 'you' })) : [])].sort((a, b) => b.m.at - a.m.at).map(({ m, by, who }) => asMode(m, by === id ? 'you' : by, who)); }
  // Bring your own place up to date with what you share: when that has changed, never by just loading the game.
  async sync() {
    if (!this.doc) { this.owed = true; return; } this.owed = false; if (this.can === false || (this.have === undefined && !this.locker.d.modes.length)) return; if (this.busy) { this.again = true; return; } this.busy = true;
    try {
      if (this.have === undefined) { const s = await this.doc.get(); if (!s.exists && s.metadata?.fromCache) throw 0; this.have = s.exists ? open(s.data()?.list) : []; }
      const want = open(this.locker.d.modes); if (JSON.stringify(want) !== JSON.stringify(this.have)) { if (want.length) await this.doc.set({ list: want }); else await this.doc.delete(); this.have = want; } this.late = false; this.onchange();
    } catch (e) { if (e?.code === 'invalid_argument' || e?.code === 'not_granted') this.can = false; else this.late = true; this.onchange(); }   // late: tried again after the next save
    this.busy = false; if (this.again) { this.again = false; this.sync(); }
  }
}

// ---- what a mode looks like: the signal flag of its first letter, with a picture in front of it ----------------------
export function fly(c, m, thumbs) {
  const id = (m.name.charCodeAt(0) - 65 + 26) % 26, flag = (g, w, h) => {
    const x = w * 0.13, y = h * 0.1, W = w * 0.74, H = h * 0.8; g.clearRect(0, 0, w, h); g.save(); g.shadowColor = 'rgba(3,25,30,.6)'; g.shadowBlur = h * 0.07; g.shadowOffsetY = h * 0.03; g.fillStyle = '#062b33'; g.fillRect(x, y, W, H); g.restore(); drawFlag(g, id, x, y, W, H);
    const f = g.createLinearGradient(x, 0, x + W, H * 0.3); for (const [k, a] of [[0, 0.3], [0.16, 0], [0.34, 0.24], [0.52, 0], [0.7, 0.26], [0.86, 0.02], [1, 0.22]]) f.addColorStop(k, `rgba(3,25,30,${a})`); g.fillStyle = f; g.fillRect(x, y, W, H);   // the folds of the cloth
  };
  flag(c.getContext('2d'), c.width, c.height);
  thumbs.into(c, m.art, (c, im) => { const g = c.getContext('2d'), w = c.width, h = c.height, k = Math.min((w * 0.98) / im.width, (h * (im.width > im.height * 1.5 ? 1 : 0.8)) / im.height); flag(g, w, h); g.save(); g.shadowColor = 'rgba(3,25,30,.95)'; g.shadowBlur = h * 0.09; g.shadowOffsetY = h * 0.04; for (let i = 0; i < 2; i++) g.drawImage(im, (w - im.width * k) / 2, (h - im.height * k) / 2, im.width * k, im.height * k); g.restore(); });
}

// ---- the page and the card ----------------------------------------------------------------------------------------------
const say = (e, s) => { if (e.textContent !== s) e.textContent = s; };
// o: set, locker, account, shelf, thumbs, click, dive (set out), show (open the card), hide (close it), sign, sofa (what to do about signing in and Couch+), edit (the mode maker), picked (another mode is on)
export function modesView(o) {
  const { set, locker, account, shelf, thumbs, click } = o, tiles = new Map(); let at = null, sure = false, room = PAGE; if (/^(?!you:).+:/.test(set.v.game)) shelf.wanted = true;   // somebody else's mode is on, so it is needed right away
  // Your own by its number, somebody's by theirs, or one of the official ones. One that is not there any more is a plain dive.
  const find = (id) => officialOf(id) || locker.modes.filter((m) => `you:${m.id}` === id).map((m) => asMode(m))[0] || shelf.list.find((m) => m.id === id) || null, now = () => find(set.v.game) || OFFICIAL[0];

  function tile(m) {
    let t = tiles.get(m.id); if (!t) { const b = make('button', $('g-own'), { className: 'tile', type: 'button' }), c = make('canvas', b, { width: 216, height: 156 }), s = make('span', b); c.setAttribute('aria-hidden', 'true'); t = { b, c, name: make('b', s), what: make('span', s), who: make('small', s), key: '' }; b.addEventListener('click', () => { click(); card(t.m); o.show(); }); tiles.set(m.id, t); }
    t.m = m; const on = `${now().id}+` === `${m.id.replace('+', '')}+`, key = `${m.name}|${m.art}`; if (t.key !== key) { t.key = key; fly(t.c, m, thumbs); } say(t.name, m.name); say(t.what, m.text || [aim(m.rules), ...lines(m.rules).slice(2, 4)].join('. ')); say(t.who, [on && 'Picked', m.by === 'you' ? m.open && 'Shared' : m.by && `By ${m.who}`].filter(Boolean).join(', ')); t.b.classList.toggle('on', on); return t.b;
  }
  const fill = (box, L) => { const want = L.map(tile), have = [...box.children].filter((e) => e.matches('.tile')); if (want.length !== have.length || want.some((b, i) => b !== have[i])) box.prepend(...want), have.forEach((b) => want.includes(b) || b.remove()); };
  // What you still need before you can make one.
  const need = () => (!locker.member ? 'sign' : !locker.couch.on ? 'couch' : locker.modes.length >= MINE ? 'room' : ''), allowed = () => { const n = need(); if (n === 'sign') o.sign(); else if (n === 'couch') o.sofa(); return !n; };
  function draw() {
    const fans = shelf.list, mine = locker.modes.map((m) => asMode(m)), { state } = shelf, n = need(); fill($('g-own'), OFFICIAL); fill($('g-fans'), fans.slice(0, room).map((m) => (m.by === 'you' ? { ...m, id: `${m.id}+` } : m))); $('g-more').hidden = fans.length <= room; fill($('g-mine'), mine);
    say($('g-say'), fans.length ? 'Made by people who can open this game. Just for fun: no coins, wins or prizes.' : state === 'wait' ? (shelf.db || account.state === 'wait' ? 'Fetching what players have shared.' : '') : state === 'none' ? 'Shared modes are not available in this view.' : state === 'lost' ? 'The shared modes are not answering right now. Scroll down again in a moment.' : 'Nobody has shared a mode yet. Yours could be the first.'); $('g-say').hidden = !$('g-say').textContent;
    say($('g-new').querySelector('small'), { sign: 'With your account and Couch+', couch: 'With Couch+, which costs coins', room: `You have ${MINE}, and there is no room for more` }[n] || 'With your own rules'); $('g-new').disabled = n === 'room';
  }
  // On the first screen: which mode is on, and what the buttons there are about.
  function front() {
    const m = now(), plain = m.id === 'dive', b = $('to-modes'), c = b.querySelector('canvas'), key = `${m.name}|${m.art}`; say(b.querySelector('b'), m.name); if (c._key !== key) { c._key = key; fly(c, m, thumbs); } $('mode').hidden = m.rules.team !== 'any'; if (!plain) say(document.querySelector('.lead'), `${m.name}: ${lines(m.rules).slice(0, 5).join('. ')}.`);
  }
  const pick = (m) => { set.set('game', m.id.replace(/\+$/, '')); o.picked(); };

  // One mode, with everything there is to it.
  function card(m = at, fresh = true) {
    if (fresh) sure = false; m = m.by === 'you' ? find(m.id.replace(/\+$/, '')) || m : m; at = m; const mine = m.by === 'you', on = now().id === m.id, R = m.rules, L = lines(R), no = shelf.can === false || !shelf.doc; fly($('g-pic'), m, thumbs); say($('g-name'), m.name); say($('g-by'), !m.by ? 'Official' : mine ? (!m.open || shelf.can === false ? 'Yours' : shelf.late ? 'Yours, and shared as soon as Claude answers' : 'Yours, and shared with everybody') : `Made by ${m.who}`); say($('g-text'), m.text || `${L[0]}.`);
    $('g-lines').replaceChildren(...L.slice(m.text ? 0 : 1).map((s) => { const li = document.createElement('li'), w = /^When (.*?), (.*)$/.exec(s); if (w) { li.className = 'when'; make('b', li, { textContent: 'When' }); li.append(` ${w[1]}, `); make('b', li, { textContent: 'then' }); li.append(` ${w[2]}`); } else li.textContent = s; return li; }));
    say($('g-note'), sure ? 'Throw it away for good?' : !m.by ? '' : mine && shelf.can === false ? 'Just for fun: no coins, wins or prizes. You can look at this game but not save to it, so nobody else sees this mode.' : mine && !m.open && !no ? 'Just for fun: no coins, wins or prizes. If you share it, everybody who can open this game sees it, with the name on your Claude profile.' : 'Just for fun: no coins, wins or prizes.'); $('g-note').hidden = !$('g-note').textContent;
    $('g-pick').hidden = sure; $('g-pick').disabled = on; say($('g-pick'), on ? 'Picked' : 'Pick it'); $('g-dive').hidden = sure; $('g-edit').hidden = sure; say($('g-edit'), mine ? 'Change it' : 'Make my own version'); $('g-share').hidden = !mine || sure || (no && !m.open); say($('g-share'), m.open ? 'Stop sharing' : 'Share it'); $('g-gone').hidden = !mine; say($('g-gone'), sure ? 'Yes, throw it away' : 'Throw it away');
  }
  const on = (id, f) => $(id).addEventListener('click', () => { click(); f(); });
  on('g-dive', () => { pick(at); o.dive(); }); on('g-pick', () => { pick(at); o.hide(); o.top(); });
  on('g-edit', () => { if (at.by === 'you' ? !locker.couch.on && !allowed() : !allowed()) return; o.edit(at, at.by === 'you'); });
  on('g-share', () => { const m = locker.modes.find((q) => q.id === at.key); if (!m) return; if (!m.open && open(locker.d.modes).length >= SHARED) { say($('g-note'), `You share ${SHARED} already, which is as many as there is room for. Stop sharing another one first.`); $('g-note').hidden = false; return; } locker.mode({ ...m, open: !m.open }); card(); });
  on('g-gone', () => { if (!sure) { sure = true; card(at, false); return; } locker.mode({ id: at.key, gone: true }); o.hide(); });
  on('g-more', () => { const n = room; room += PAGE; draw(); $('g-fans').children[n]?.focus({ preventScroll: true }); });
  on('g-new', () => { if (allowed()) o.edit(null, false); });
  return { now, draw, front, card, get at() { return at; } };
}
