// Between dives: prizes being handed over, the locker, and today's challenge on the title screen.
import { dayOf, goalOf, untilNext } from './daily.js';
import { BONUS, GUNS, PRIZE, SKINS, WON } from './data.js';
import { drawFlag } from './growth.js';
import { keyOf } from './guns.js';
import { nth } from './hud.js';
import { $, make } from './menu.js';

const TABS = { won: ['Win prizes', WON], bonus: ['Daily bonus', BONUS], skins: ['Skins', SKINS.map((k) => k.id)] };
const tabOf = (id) => Object.keys(TABS).find((t) => TABS[t][1].includes(id));
const skinOf = (id) => SKINS.find((k) => k.id === id), count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
export const keyFor = (p) => keyOf(PRIZE[p].model, PRIZE[p].finish);
const item = (p) => ({ id: PRIZE[p].model, finish: PRIZE[p].finish || '' });
const does = (p) => (p === 'pearl' ? 'You have every bonus prize already, so today earns a pearl.' : PRIZE[p].of === 'knife' ? 'Replaces the shucker on every dive.' : `Every ${GUNS[PRIZE[p].of].name} you pick up turns ${PRIZE[p].finish === 'gold' ? 'to gold' : 'rainbow'}.`);
const copy = (im, parent, props) => { const c = make('canvas', parent, { width: im.width, height: im.height, ...props }); c.getContext('2d').drawImage(im, 0, 0); return c; };

// How a dive is going against the challenge, in words. Used wherever there is a score card.
export function tell(box, goal, p, why) {
  box.hidden = !goal; if (!goal) return; box.className = `day${p.done ? ' done' : ''}`; box.replaceChildren();
  make('span', box, { textContent: "Today's challenge" }); make('b', box, { textContent: goal.text }); make('em', box, { textContent: p.done ? 'Done' : p.off ? (why ? `Off for this dive, ${why}` : 'Not this time') : goal.win ? 'Still on' : `${p.n} of ${p.need}` });
}

// enter(mode): move to one of these screens. swap(f): dip to dark, then do f. standing(): a line about the wins board, or ''.
export function rewards({ locker, stage, sound, thumbs, faces, pics, enter, swap, click, standing }) {
  const R = { giving: false, chosen: -1, focus: -1, risen: 0, pick: [], drag: 0, tab: 'won', at: 'rainbow', tiles: [], then: null };

  // ---- the title screen ------------------------------------------------------------------------
  function side() {
    const w = locker.waiting[0], box = $('prizes').children[1], next = locker.next, fig = (c, s, small) => { const f = make('figure', box); copy(c, f); const t = make('figcaption', f, { textContent: s }); if (small) make('small', t, { textContent: small }); return f; };
    $('prizes').children[0].textContent = w ? { prize: 'You have a prize waiting', bonus: 'Your bonus is waiting', skin: 'You have a new skin' }[w.kind] : locker.full ? 'Every win prize is yours' : 'Win a dive and keep one'; box.replaceChildren();
    box.className = w ? 'wait' : ''; if (!w) { fig(pics.knife, 'Rainbow knife'); fig(pics.gun, 'Gold gun'); if (next) fig(faces.get(next.id), next.name, locker.d.wins ? count(next.need - locker.d.wins, 'more win') : 'With your first win').className = 'face'; }
    else { if (w.kind === 'skin') fig(faces.get(w.k.id), w.k.name).className = 'face'; else for (const p of w.kind === 'prize' ? w.list : [w.p]) fig(thumbs.get(keyFor(p)), PRIZE[p].name); make('button', box, { className: 'main', textContent: w.kind === 'skin' ? 'See your new skin' : 'Open your chest' }).addEventListener('click', () => { click(); swap(reveal); }); }
    today();
  }
  function today() {
    const now = new Date(), day = dayOf(now), goal = goalOf(day), done = locker.did(day), p = locker.bonus(goal.prize), m = untilNext(now), T = $('today'), put = (c, s) => { const e = T.querySelector(c); if (e.textContent !== s) e.textContent = s; e.hidden = !s; };
    T.classList.toggle('done', done); put('.goal', goal.text); put('.note', done ? '' : goal.note || ''); put('.next', `${done ? 'The next one comes' : 'A new one comes'} in ${m >= 60 ? `${Math.round(m / 60)} h` : `${m} min`}`); put('figcaption', done ? '' : PRIZE[p].name);
    const c = T.querySelector('figure canvas'), im = thumbs.get(keyFor(p)); c.hidden = done; if (c._p !== p) { c._p = p; c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0); }
    const f = T.querySelector('.hoist'), wd = now.getDay(); if (f._d !== wd) { f._d = wd; const g = f.getContext('2d'); g.clearRect(0, 0, f.width, f.height); [...['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][wd]].forEach((l, i) => { g.save(); g.translate(i * 62, 0); drawFlag(g, l.charCodeAt(0) - 65, 0, 0, 54, 48); g.restore(); }); }
  }

  // ---- handing things over -----------------------------------------------------------------------
  // Whatever has been won and not yet seen, one after another: the prize you choose, then a bonus, then a skin.
  function reveal() {
    const w = locker.waiting[0]; Object.assign(R, { giving: true, chosen: -1, focus: -1, risen: 0, pick: [], then: null }); $('picks').classList.remove('on'); $('picks').replaceChildren(); $('z-next').classList.remove('on'); enter('prize');
    if (w?.kind === 'prize') choose(w.list); else if (w?.kind === 'bonus') bonus(w); else if (w) skin(w); else { stage.dress(locker.d.skin, true); head(`Win number ${locker.d.wins}`, 'Every win prize is already in your locker.'); onward(); }
  }
  const head = (a, b) => { $('z-head').textContent = a; $('z-sub').textContent = b; };
  function onward() {
    const w = locker.waiting[0], s = w ? '' : standing(); $('z-more').hidden = !w; $('z-again').hidden = $('z-locker').hidden = !!w; if (w) $('z-more').textContent = { prize: 'Open your chest', bonus: 'Open your bonus', skin: 'See your new skin' }[w.kind]; $('z-note').textContent = s; $('z-note').hidden = !s; $('z-next').classList.add('on'); $(w ? 'z-more' : 'z-again').focus({ preventScroll: true });
  }
  function choose(list) {
    head($('won').firstElementChild.textContent, list.length > 1 ? 'Choose one to keep' : 'The last win prize is yours to take'); stage.show(list.map(item), { chest: true }); const box = $('picks');
    R.pick = list.map((p, i) => {
      const take = () => { if (R.chosen >= 0) return; R.chosen = i; R.at = p; locker.award(p); sound.play('chest', { gain: 0.6 }); sound.play('kill', { gain: 0.6 }); for (const b of R.pick) b.hit.hidden = b.btn.hidden = true; head(PRIZE[p].name, `Yours now. ${p === 'rainbow' ? 'It replaces the shucker on every dive.' : does(p)}`); onward(); };
      const hit = make('button', box, { className: 'hit', tabIndex: -1, ariaHidden: 'true' }), btn = make('button', box, { className: 'main', textContent: p === 'rainbow' ? 'Take the rainbow knife' : `Take the gold ${GUNS[p].name}` }); for (const b of [hit, btn]) { b.addEventListener('click', () => { click(); take(); }); b.addEventListener('pointerenter', () => (R.focus = i)); b.addEventListener('pointerleave', () => (R.focus = -1)); } return { hit, btn };
    });
  }
  function bonus(w) { const n = locker.d.pearls; head('Challenge done', 'Here is your bonus'); stage.show([item(w.p)], { chest: true }); R.then = () => { R.at = w.p; locker.seen(w); sound.play('chest', { gain: 0.6 }); head(w.p === 'pearl' ? (n > 1 ? `Pearl number ${n}` : 'A pearl') : PRIZE[w.p].name, w.p === 'pearl' ? 'You already have every bonus prize, so this one is for the jar.' : `Yours now. ${w.p === 'gilt' ? 'It is the knife on your belt from here on.' : does(w.p)}`); onward(); }; }
  function skin(w) { R.at = w.k.id; stage.dress(w.k.id, true); locker.seen(w); sound.play('chest', { gain: 0.6 }); head(w.k.name, `Unlocked with ${count(w.k.need, 'win')}. You're wearing it now.`); onward(); }

  // ---- the locker -----------------------------------------------------------------------------------
  for (const t in TABS) make('button', $('l-tabs'), { type: 'button', textContent: TABS[t][0] }).addEventListener('click', () => { click(); const [, list] = TABS[t]; R.tab = t; R.at = t === 'skins' ? locker.d.skin : list.find((p) => locker.worn(p)) || list.find((p) => locker.has(p)) || list[0]; shelf(); });
  function rack(at) { R.giving = false; R.at = at ?? locker.d.on.find((p) => WON.includes(p)) ?? WON.find((p) => locker.has(p)) ?? 'rainbow'; if (R.at === 'pearl') R.at = 'gilt'; R.tab = tabOf(R.at); enter('locker'); sound.setMusic('menu'); shelf(); }
  function shelf() { // the six things under one heading
    const skins = R.tab === 'skins', box = $('rack'); [...$('l-tabs').children].forEach((b, i) => b.setAttribute('aria-pressed', Object.keys(TABS)[i] === R.tab)); box.className = R.tab; box.replaceChildren();
    R.tiles = TABS[R.tab][1].map((id) => { const b = make('button', box, { type: 'button' }); copy(skins ? faces.get(id) : thumbs.get(keyFor(id)), b); make('span', b, { textContent: skins ? skinOf(id).name : PRIZE[id].name }); const s = make('small', b); b.addEventListener('click', () => { click(); pick(id); }); return { id, b, s }; }); pick(R.at);
  }
  function pick(id) { R.at = id; if (R.tab === 'skins') stage.dress(id); else stage.show([item(id)]); text(); }
  function text() {
    const d = locker.d, id = R.at, skins = R.tab === 'skins', k = skins && skinOf(id), own = skins ? locker.can(id) : locker.has(id), on = skins ? d.skin === id : locker.worn(id), goal = goalOf(dayOf());
    $('l-sum').textContent = `${d.owned.length} of ${WON.length + BONUS.length} prizes${d.pearls ? ` and ${count(d.pearls, 'pearl')}` : ''}. ${count(d.dives, 'dive')}, ${count(d.wins, 'win')}${d.best ? `, best finish ${nth(d.best)}` : ''}.`;
    $('l-name').textContent = skins ? k.name : PRIZE[id].name; $('l-what').textContent = own ? (skins ? k.what : does(id)) : skins ? `Win ${count(k.need - d.wins, 'more dive')} to unlock it.`.replace('Win 1 more dive ', d.wins ? 'Win 1 more dive ' : 'Win a dive ') : R.tab === 'won' ? 'Win a dive to choose it.' : !locker.did(dayOf()) && locker.bonus(goal.prize) === id ? "Today's challenge earns this one." : 'Finish a daily challenge to earn it.';
    const w = $('l-wear'); w.hidden = !own; w.disabled = skins && on; w.textContent = skins ? (on ? 'Wearing it' : 'Wear it') : on ? 'Put it away' : 'Use it';
    for (const q of R.tiles) { const has = skins ? locker.can(q.id) : locker.has(q.id), use = skins ? d.skin === q.id : locker.worn(q.id); q.b.setAttribute('aria-pressed', q.id === id); q.b.className = has ? '' : 'no'; q.s.textContent = use ? (skins ? 'Wearing' : 'In use') : has ? 'Yours' : skins ? `Win ${skinOf(q.id).need - d.wins} more` : 'Locked'; }
  }
  $('l-wear').addEventListener('click', () => { click(); const id = R.at, skins = R.tab === 'skins', on = !skins && locker.worn(id); if (skins) { locker.dress(id); stage.dress(id, true); } else locker.wear(id, !on); if (!on) sound.play('take', { gain: 0.7 }); text(); });
  const turn = (e) => { if (e.buttons && !e.target.closest('button')) R.drag += e.movementX * 0.012; }; for (const id of ['locker', 'prize']) $(id).addEventListener('pointermove', turn);

  // Move the display room along.
  function update(t, dt) {
    const tall = innerWidth < innerHeight, short = innerHeight < 520, diver = !!stage.who; stage.update(t, dt, { focus: R.giving ? R.focus : -1, chosen: R.giving ? R.chosen : -1, aspect: innerWidth / innerHeight, drag: R.drag, lift: R.giving ? (diver ? (tall ? -0.05 : -0.12) : 0) : tall ? 0.06 : short ? 0.17 : 0.13, small: diver && R.giving ? (short ? 0.74 : 0.8) : short ? 0.8 : 1 }); R.drag *= Math.exp(-6 * dt); if (!R.giving) return;
    R.risen += dt; if (R.then && R.risen > 1.9) { const f = R.then; R.then = null; f(); }
    if (R.pick.length && R.chosen < 0) { $('picks').classList.toggle('on', R.risen > 1.9); const pc = (v) => `${(v * 100).toFixed(2)}%`; R.pick.forEach((p, i) => { const [x, y] = stage.at(i); p.hit.style.left = p.btn.style.left = pc(x); p.hit.style.top = pc(y); p.btn.style.top = tall ? pc(y + 0.09) : ''; }); }
  }
  return { R, side, today, reveal, rack, text, update, again: () => { if (R.giving && $('z-next').classList.contains('on') && !locker.waiting.length) { const s = standing(); $('z-note').textContent = s; $('z-note').hidden = !s; } } };
}
