// Signing in with Claude. There is no password here, and there never will be: whoever opens the game in Claude is signed in to
// Claude already. Signing in to the game means saying yes to using that account for your progress and for a line on the wins board.
import { PEOPLE } from './data.js';
import { $ } from './menu.js';

const KEY = 'slackwater.account', SLOW = 10000;

export class Account {
  // state: wait (Claude has not answered), none (no account can be used here), off (one can, and you have not said yes), on.
  // why, with none: 'away' (this copy is not running in Claude), 'out' (Claude offers no account), 'view' (you may look but not save).
  constructor({ locker, board, shelf }) {
    let k = null; try { k = JSON.parse(localStorage.getItem(KEY)); } catch { /* nothing kept, or nothing can be */ }
    Object.assign(this, { locker, board, shelf, state: 'wait', why: '', slow: false, left: false, me: null, onchange: () => {} });
    // Before there was a button, everyone who played was using their account. They stay signed in.
    this.yes = typeof k?.on === 'boolean' ? k.on : locker.d.dives > 0; this.#keep(); locker.member = this.yes && !!locker.owner;   // whoever was signed in here the last time still is, until Claude says otherwise
    locker.oncloud = () => this.onchange();
  }
  #keep() { try { localStorage.setItem(KEY, JSON.stringify({ on: this.yes })); } catch { /* private window: asked again next time */ } }
  #turn(state, why = '') { const { locker } = this, on = state === 'on', new1 = locker.member !== on; this.state = state; this.why = why; this.slow = false; locker.member = on; this.onchange(); if (new1) locker.onchange(); }
  // Someone else's progress is in this browser. It is theirs, so it never goes to your account.
  get others() { return !!this.me && !!this.locker.owner && this.locker.owner !== this.me.id; }

  // Ask Claude who this is. The game never waits for the answer, which can take a minute, or never come.
  async find(claude) {
    const late = setTimeout(() => { if (this.state === 'wait') { this.slow = true; this.onchange(); } }, SLOW);
    try {
      if (!claude?.use) { this.#nobody('away'); return; }
      const [user, db] = await Promise.all([claude.use('user'), claude.use('db')]); if (!user || !db) { this.#nobody('out'); return; }
      this.user = user; this.db = db; this.board.connect({ db, user }); this.shelf.connect({ db, user }); const me = await user.me(); if (!me?.id) { this.#turn('none', 'out'); return; } this.me = me;
      let can = null; try { can = await user.can('data.write'); } catch { /* not told: try, and see */ } if (can === false) { this.#turn('none', 'view'); return; }
      if (this.yes && !this.others) await this.enter(); else this.#turn('off');
    } catch { if (this.state === 'wait') this.#nobody('out'); } finally { clearTimeout(late); }
  }
  async enter() { const { id } = this.me; this.yes = true; this.left = false; this.#keep(); this.#turn('on'); await this.locker.connect({ id, db: this.db }); if (this.state === 'on') { this.board.join(id); this.shelf.join(id); } }
  #nobody(why) { this.board.none(); this.shelf.none(); this.#turn('none', why); }
  // What is on your account stays there, and this browser keeps its copy. From here on the one no longer reaches the other.
  leave() { this.yes = false; this.left = true; this.safe = this.locker.cloud === 'ok'; this.#keep(); this.locker.leave(); this.board.leave(); this.shelf.leave(); this.#turn('off'); }
}

// ---- the button on the title and the card behind it ------------------------------------------------------
const put = (e, s) => { if (e.textContent !== s) e.textContent = s; }, face = (img, url) => { if (url && img.url !== url) { img.url = url; img.bad = false; img.src = url; } img.hidden = !url || !!img.bad; };
// The ones who come with it, what is said beside their pictures, and when.
const THREE_OF = PEOPLE.filter((k) => k.by === 'claude'), NAMES = `${THREE_OF.slice(0, -1).map((k) => k.name).join(', ')} and ${THREE_OF.at(-1).name}`;
export function accountView({ account, locker, click, thumbs, faceOf }) {
  const name = () => account.me?.name || 'Diver', signs = [...document.querySelectorAll('.sign')]; for (const i of document.querySelectorAll('.sign img,#a-pic')) i.addEventListener('error', () => { i.bad = i.hidden = true; });
  const saved = () => ({ busy: 'Saving to your account', ok: locker.d.dives ? 'Everything is saved to your account' : 'Your dives will be saved to your account', late: 'Not on your account yet. This browser has it, and the game keeps trying.', no: 'This game was shared with you without the right to save, so your progress stays in this browser. Whoever shared it can change that.' })[locker.cloud] || '';

  function button() {
    const on = account.state === 'on', wait = account.state === 'wait' && account.yes && !account.slow; for (const [i, b] of signs.entries()) { face(b.children[0], on ? account.me.avatarUrl : ''); put(b.children[1], on ? name() : wait ? 'Signing in' : i ? 'Sign in' : 'Sign in with Claude'); b.classList.toggle('on', on); if (on) b.setAttribute('aria-label', `Your account: ${name()}`); else b.removeAttribute('aria-label'); }
  }
  function text() {
    const { state, why, slow, left, others } = account, here = locker.d.dives > 0; if (state === 'on') return locker.cloud === 'no' ? [] : ['Open the game in Claude on another device, sign in there too, and everything you have won is waiting for you.'];
    if (state === 'wait') return [slow ? 'Claude is not answering yet. Your progress is safe in this browser, and you can play in the meantime.' : 'Asking Claude who you are.'];
    if (why === 'away') return ['Signing in works when the game is opened in Claude. This copy is running somewhere else, so there is no account here to sign in to.', 'Your progress is kept in this browser.'];
    if (why === 'out') return ['Claude offered no account here. Sign in to Claude itself first, then open the game again.', 'Until then your progress is kept in this browser.'];
    if (why === 'view') return ['This game was shared with you without the right to save, so your progress stays in this browser. Whoever shared it can change that.'];
    if (left) return [`You are signed out. What you have won ${account.safe ? 'so far is safe on your account, and in this browser too' : 'is still in this browser'}.`, `New wins stay in this browser until you sign in again.${account.safe && here && !locker.d.hide ? ' Your line on the wins board stays as it is.' : ''}`];
    return [others ? 'The progress in this browser belongs to another account. It stays here for them, and you go on with your own.' : `Your prizes, wins, coins and season are saved to your account, so you have them on every device.${here ? ' What is in this browser comes with you.' : ''}`,
      'You get a line on the wins board. Everyone who can open this game sees your name, wins, prizes and skin there, and your region if you pick one. You can hide it whenever you like.', 'The game sees your name and picture. It never sees your email, your password or your chats.'];
  }
  const crew = () => (account.state === 'on' ? `${NAMES} are yours to play as. They are in the locker.` : account.left ? `${NAMES} wait for you to sign in again.` : `${NAMES} are only for people signed in with Claude.`);
  const faces = THREE_OF.map(() => { const c = document.createElement('canvas'), box = $('a-crew'); c.width = c.height = 128; c.setAttribute('aria-hidden', 'true'); box.insertBefore(c, box.lastElementChild); return c; }); let asked = false;
  function card() {
    if (!asked) { asked = true; faces.forEach((c, i) => thumbs.into(c, faceOf(THREE_OF[i].id))); } put($('a-crew').lastElementChild, crew());
    const { state } = account, on = state === 'on', off = state === 'off'; put($('a-head'), on ? 'Signed in with Claude' : 'Sign in with Claude'); $('a-who').hidden = !account.me; if (account.me) { face($('a-pic'), account.me.avatarUrl); put($('a-name'), name()); put($('a-state'), on ? saved() : 'Signed in to Claude'); }
    const T = text(), L = $('a-text'); if (L.children.length !== T.length) L.replaceChildren(...T.map(() => document.createElement('p'))); T.forEach((s, i) => put(L.children[i], s));
    const back = document.querySelector('#account .back'); $('a-in').hidden = !off; put($('a-in'), account.me?.name ? `Continue as ${account.me.name}` : 'Continue'); $('a-out').hidden = !on; back.classList.toggle('main', !off); put(back, off && !account.left ? 'Not now' : 'Done');
  }
  $('a-in').addEventListener('click', async () => { click(); const f = account.enter(); document.querySelector('#account .back').focus({ preventScroll: true }); await f; account.board.sync(); });
  $('a-out').addEventListener('click', () => { click(); account.leave(); $('a-in').focus({ preventScroll: true }); });
  return { button, card };
}
