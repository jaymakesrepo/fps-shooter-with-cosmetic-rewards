// Between dives: prizes being handed over, the locker, the shop, and today's challenge on the title screen.
import { deals } from './coins.js';
import { dayOf, goalOf, untilNext } from './daily.js';
import { ALL, BONUS, COUCH, EARNED, FREE, GUN_IDS, GUNS, isDiver, isEmote, PEOPLE, PRIZE, SHOP, skinOf, SKINS, spins, WON } from './data.js';
import { middle } from './gallery.js';
import { drawFlag } from './growth.js';
import { keyOf } from './guns.js';
import { nth } from './hud.js';
import { $, make } from './menu.js';
import { monthOf, themeOf, THEMES, turnOf } from './season.js';

const THING = { dives: 'dive', days: 'daily challenge', season: 'season challenge' };   // what unlocks a skin, if it is not wins
// The shelves of the locker and of the shop. What comes after a line is left out where there is little room.
const TABS = { skins: 'Skins', won: 'Win| prizes', bonus: 'Daily| bonus', season: 'Season', emotes: 'Emotes', bought: 'Shop| things' }, STORE = { today: 'Today', moves: 'Emotes', guns: 'Guns', gear: 'Gear', plus: 'Couch+' };
export const count = (n, one) => `${n.toLocaleString('en')} ${one}${n === 1 ? '' : 's'}`;
export const faceOf = (skin) => `face*${skin}`, fullOf = (skin) => `full*${skin}`, keyFor = (p) => (isDiver(p) ? faceOf(p) : keyOf(PRIZE[p].model, PRIZE[p].finish));   // what their pictures are filed under
const item = (p) => ({ id: PRIZE[p].model, finish: PRIZE[p].finish || '' }), of = (p) => PRIZE[p]?.of, themeFor = (p) => THEMES.find((t) => t.id === PRIZE[p].season), levelFor = (p) => themeFor(p).prizes.indexOf(p) + 1;
const small = (p) => PRIZE[p].name[0].toLowerCase() + PRIZE[p].name.slice(1);
const TURNS = { gold: 'turns to gold', rainbow: 'turns rainbow', duck: 'turns into a bath toy', neon: 'lights up like a sign', nacre: 'turns to pearl', galleon: 'is built like a ship', sofa: 'comes upholstered', ...Object.fromEntries(THEMES.map((t) => [t.id, t.turns])) };
const does = (p) => PRIZE[p].what || ({ pearl: 'It goes in the jar with the others.', knife: 'Replaces the shucker on every dive.', bell: 'You go down in it on every dive.', suit: 'Wear it on any dive.', move: 'Your diver does this when you win.', wake: 'It streams out behind your bell on the way down.' }[of(p)] || `Every ${GUNS[of(p)].name} you pick up ${TURNS[PRIZE[p].finish]}.`);

// How a dive is going against the challenge, in words. Used wherever there is a score card.
export function tell(box, goal, p, why) {
  box.hidden = !goal; if (!goal) return; box.className = `day${p.done ? ' done' : ''}`; box.replaceChildren();
  make('span', box, { textContent: "Today's challenge" }); make('b', box, { textContent: goal.text }); make('em', box, { textContent: p.done ? 'Done' : p.off ? (why ? `Off for this dive, ${why}` : 'Not this time') : goal.win ? 'Still on' : `${p.n} of ${p.need}` });
}

// enter(mode): move to one of these screens. swap(f): dip to dark, then do f. standing(): a line about the wins board, or ''.
export function rewards({ locker, stage, sound, thumbs, enter, swap, click, sign, standing, couch }) {
  const R = { giving: false, chosen: -1, focus: -1, risen: 0, pick: [], drag: 0, tab: 'won', at: 'rainbow', tiles: [], then: null, shop: false, sure: '', say: '' };
  const picture = (parent, k, w = 300, h = 120) => { const c = make('canvas', parent, { width: w, height: h }); thumbs.into(c, k); return c; }, face = (parent, skin) => picture(parent, faceOf(skin), 128, 128);

  // How far off a skin is, in a few words, and how to get there.
  const togo = (k) => { const n = locker.left(k); return THING[k.by] ? count(n, `more ${THING[k.by]}`) : k.need === 1 ? 'With your first win' : count(n, 'more win'); };
  const earn = (k) => { const n = locker.left(k), more = n < k.need ? 'more ' : ''; return THING[k.by] ? `Finish ${count(n, more + THING[k.by])}` : k.need === 1 ? 'Win a dive' : `Win ${count(n, `${more}dive`)}`; };

  // ---- the title screen ------------------------------------------------------------------------
  function side() {
    const w = locker.waiting[0], box = $('prizes').children[1], next = locker.next, fig = (k, s, note) => { const f = make('figure', box); if (k.startsWith('face')) { f.className = 'face'; picture(f, k, 128, 128); } else picture(f, k); const t = make('figcaption', f, { textContent: s }); if (note) make('small', t, { textContent: note }); };
    $('prizes').children[0].textContent = w ? { prize: 'You have a prize waiting', bonus: 'Your bonus is waiting', season: 'You reached a new level', skin: 'You have a new skin' }[w.kind] : locker.full ? 'Every win prize is yours' : 'Win a dive and choose one'; box.replaceChildren(); box.className = w ? 'wait' : '';
    if (!w) { // the two you would be offered, as far as anyone can tell before the dive
      const L = locker.full ? ['rainbow', 'marlin'] : locker.offer({}, { marlin: 1 }), many = GUN_IDS.filter((g) => !locker.has(g)).length > 1; for (const p of L) fig(keyFor(p), many && GUN_IDS.includes(p) ? 'Gold gun' : PRIZE[p].name);
      if (next) fig(faceOf(next.id), next.name, togo(next));
    } else { if (w.kind === 'skin') fig(faceOf(w.k.id), w.k.name); else for (const p of w.kind === 'prize' ? w.list : [w.p]) fig(keyFor(p), PRIZE[p].name); make('button', box, { className: 'main', textContent: label() }).addEventListener('click', () => { click(); swap(reveal); }); }
    const me = $('to-locker').firstElementChild, k = faceOf(locker.skin); if (me._k !== k) { me._k = k; thumbs.into(me, k); } $('new').hidden = !locker.news; today();
  }
  function today() {
    const now = new Date(), day = dayOf(now), goal = goalOf(day), done = locker.did(day), p = locker.bonus(goal.prize), m = untilNext(now), T = $('today'), put = (c, s) => { const e = T.querySelector(c); if (e.textContent !== s) e.textContent = s; e.hidden = !s; };
    T.classList.toggle('done', done); put('.goal', goal.text); put('.note', done ? '' : goal.note || ''); put('.next', `${done ? 'The next one comes' : 'A new one comes'} in ${m >= 60 ? `${Math.round(m / 60)} h` : `${m} min`}`); put('figcaption', done ? '' : PRIZE[p].name);
    const c = T.querySelector('figure canvas'); c.hidden = done; if (c._p !== p) { c._p = p; c.width = 300; c.height = 120; thumbs.into(c, keyFor(p)); }
    const f = T.querySelector('.hoist'), wd = now.getDay(); if (f._d !== wd) { f._d = wd; const g = f.getContext('2d'); g.clearRect(0, 0, f.width, f.height); [...['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][wd]].forEach((l, i) => { g.save(); g.translate(i * 62, 0); drawFlag(g, l.charCodeAt(0) - 65, 0, 0, 54, 48); g.restore(); }); }
  }

  // ---- handing things over -----------------------------------------------------------------------
  // Whatever has been won and not yet seen, one after another: the prize you choose, then a bonus, then a skin. first: somebody to meet before all that.
  function reveal(first) {
    const w = locker.waiting.find((o) => o.k && o.k.id === first) || locker.waiting[0]; Object.assign(R, { giving: true, chosen: -1, focus: -1, risen: 0, pick: [], then: null }); $('picks').classList.remove('on'); $('picks').replaceChildren(); $('z-next').classList.remove('on'); enter('prize');
    if (w?.kind === 'prize') choose(w.list); else if (w?.kind === 'skin') skin(w); else if (w) given(w); else { stage.dress(locker.skin, !locker.move, locker.move); head(`Win number ${locker.d.wins}`, 'Every win prize is already in your locker.'); onward(); }
  }
  // What the button for whatever is waiting says.
  const label = () => ({ prize: 'Open your chest', bonus: 'Open your bonus', season: 'Open your season chest', skin: 'See your new skin' }[locker.waiting[0]?.kind] || '');
  const head = (a, b) => { $('z-head').textContent = a; $('z-sub').textContent = b; };
  function onward() {
    const w = locker.waiting[0], s = w ? '' : standing(); $('z-more').hidden = !w; $('z-again').hidden = $('z-locker').hidden = !!w; if (w) $('z-more').textContent = label(); $('z-locker').textContent = skinOf(R.at)?.by ? 'Go to the locker' : 'See it in the locker'; $('z-note').textContent = s; $('z-note').hidden = !s; $('z-next').classList.add('on'); room(); $(w ? 'z-more' : 'z-again').focus({ preventScroll: true });
  }
  function choose(list) {
    head($('won').firstElementChild.textContent, list.length > 1 ? 'Choose one to keep' : 'The last win prize is yours to take'); stage.show(list.map(item), { chest: true }); const box = $('picks');
    R.pick = list.map((p, i) => {
      const take = () => { if (R.chosen >= 0) return; R.chosen = i; R.at = p; locker.award(p); sound.play('chest', { gain: 0.6 }); sound.play('kill', { gain: 0.6 }); for (const b of R.pick) b.hit.hidden = b.btn.hidden = true; head(PRIZE[p].name, `Yours now. ${does(p)}`); onward(); };
      const hit = make('button', box, { className: 'hit', tabIndex: -1, ariaHidden: 'true' }), btn = make('button', box, { className: 'main', textContent: `Take the ${small(p)}` }); for (const b of [hit, btn]) { b.addEventListener('click', () => { click(); take(); }); b.addEventListener('pointerenter', () => (R.focus = i)); b.addEventListener('pointerleave', () => (R.focus = -1)); } return { hit, btn };
    });
  }
  function given(w) { const { p } = w, n = locker.d.pearls; if (w.kind === 'season') head(`Level ${levelFor(p)}`, 'The Diver Pass has something for you'); else head(p === 'pearl' ? 'Well done' : 'Challenge done', p === 'pearl' ? 'Here is a pearl' : 'Here is your bonus'); stage.show([item(p)], { chest: true }); R.then = () => { R.at = p; locker.seen(w); sound.play('chest', { gain: 0.6 }); head(p === 'pearl' ? (n > 1 ? `Pearl number ${n}` : 'A pearl') : PRIZE[p].name, p === 'pearl' ? does(p) : `Yours now. ${does(p)}`); onward(); }; }
  function skin(w) { R.at = w.k.id; stage.dress(w.k.id, true); locker.seen(w); sound.play('chest', { gain: 0.6 }); head(w.k.name, `${w.k.by === 'claude' ? 'Yours for signing in with Claude' : w.k.by === 'couch' ? 'Yours with Couch+' : `Unlocked with ${count(w.k.need, THING[w.k.by] || 'win')}`}. ${locker.skin === w.k.id ? (w.k.by ? 'This is you from now on.' : "You're wearing it now.") : w.k.by ? `Play as ${w.k.name} from the locker.` : 'It is waiting in your locker.'}`); onward(); }

  // ---- the locker -----------------------------------------------------------------------------------
  // First the ones for people who are signed in, then those who come with dives, wins and challenges.
  const ONLY = ['claude', 'couch', 'season'], FOLK = [...ONLY.slice(0, 2).flatMap((by) => PEOPLE.filter((k) => k.by === by)), ...PEOPLE.filter((k) => !ONLY.includes(k.by))].map((k) => k.id);
  // The season's shelf is this season's ten, then what you kept from the others. Suits you own hang with the skins too, and the season divers stand in the order they come round.
  const KEPT = ALL.filter((p) => !EARNED.includes(p) && !isEmote(p) && !isDiver(p)), GEAR = SHOP.filter((p) => !isEmote(p) && !GUN_IDS.includes(of(p))), listOf = (t) => { const { n, theme } = locker.season; return t === 'today' ? deals(dayOf()) : t === 'moves' ? SHOP.filter(isEmote) : t === 'guns' ? SHOP.filter((p) => GUN_IDS.includes(of(p))) : t === 'gear' ? GEAR : t === 'plus' ? COUCH : t === 'emotes' ? [...FREE, ...ALL.filter((p) => spins(p) && !FREE.includes(p) && locker.has(p))] : t === 'bought' ? KEPT.filter((p) => locker.has(p)) : t === 'won' ? WON : t === 'bonus' ? BONUS : t === 'season' ? [...theme.prizes, ...ALL.filter((p) => PRIZE[p].season && !isDiver(p) && PRIZE[p].season !== theme.id && locker.has(p))] : [...FOLK, ...THEMES.map((_, i) => themeOf(n + i).diver), ...SKINS.map((k) => k.id), ...ALL.filter((p) => of(p) === 'suit' && locker.has(p))]; };
  // The season in which a season's diver can be won next.
  const due = (k) => turnOf(themeFor(k.id), locker.season.n);
  const tabOf = (id) => Object.keys(TABS).find((t) => listOf(t).includes(id)) || 'won', owns = (id) => (skinOf(id) ? locker.can(id) : locker.has(id)), wheel = (id) => isEmote(id) || (R.tab === 'emotes' && spins(id)), uses = (id) => (skinOf(id) ? locker.skin === id : wheel(id) ? locker.d.ring.includes(id) : locker.worn(id));
  // Things from the shop have a shelf in the locker as soon as there is one of them.
  const tabs = () => Object.keys(R.shop ? STORE : TABS).filter((t) => t !== 'bought' || listOf(t).length);
  function headings() { $('locker').classList.toggle('shop', R.shop); $('locker').querySelector('h2').textContent = R.shop ? 'Shop' : 'Locker'; $('l-tabs').replaceChildren(); for (const t of tabs()) { const [word, more] = (R.shop ? STORE : TABS)[t].split('|'), b = make('button', $('l-tabs'), { type: 'button', textContent: word }); if (more) make('span', b, { textContent: more }); b._t = t; b.addEventListener('click', () => { click(); const list = listOf(t); R.tab = t; R.at = t === 'skins' ? locker.skin : R.shop ? list.find((p) => !owns(p)) ?? list[0] : list.find(uses) ?? list.find(owns) ?? list[0]; shelf(); }); } }
  // It opens on you, unless there is something in particular to see.
  function rack(at = locker.skin) { locker.look(); Object.assign(R, { giving: false, shop: false, at }); if (R.at === 'pearl') R.at = 'gilt'; R.tab = tabOf(R.at); headings(); enter('locker'); sound.setMusic('menu'); shelf(); }
  // The shop is the same room with other shelves. It opens on the first of today's deals that you do not have.
  function store(tab = 'today') { Object.assign(R, { giving: false, shop: true, tab }); const list = listOf(tab); R.at = list.find((p) => !owns(p)) ?? list[0]; headings(); enter('locker'); sound.setMusic('menu'); shelf(); }
  function shelf() { // everything under one heading, in a row that slides when it is long
    const skins = R.tab === 'skins', acts = R.tab === 'emotes' || R.tab === 'moves', box = $('rack'); for (const b of $('l-tabs').children) b.setAttribute('aria-pressed', b._t === R.tab); const list = listOf(R.tab); box.className = `${skins || acts ? 'skins' : ''}${list.length > 6 ? ' long' : ''}`; box.replaceChildren();
    R.tiles = list.map((id) => { const b = make('button', box, { type: 'button' }); if (skins) face(b, id); else if (acts) thumbs.into(make('canvas', b, { width: 128, height: 128 }), keyFor(id), middle); else picture(b, keyFor(id)); make('span', b, { textContent: skinOf(id)?.name || PRIZE[id].name }); const s = make('small', b); b.addEventListener('click', () => { click(); pick(id); }); return { id, b, s }; }); pick(R.at, true);
  }
  function pick(id, jump) {
    Object.assign(R, { at: id, sure: '', say: '' }); if (skinOf(id) || of(id) === 'suit') stage.dress(id); else if (spins(id)) stage.dress(locker.skin, false, PRIZE[id].finish); else stage.show([item(id)]); sound.dance(spins(id) ? PRIZE[id].finish : ''); $('locker').classList.toggle('who', !!stage.who); text();
    const b = R.tiles.find((q) => q.id === id)?.b, box = $('rack'); if (b) box.scrollTo({ left: b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2, behavior: jump ? 'instant' : 'smooth' }); edges();
  }
  // How to come by something you do not have yet.
  function how(id) {
    const k = skinOf(id); if (COUCH.includes(id)) return `${k ? k.what : does(id)} Comes with Couch+.`; if (SHOP.includes(id)) return does(id); if (k?.by === 'season' && due(k) !== locker.season.n) return `${k.what} Comes with ${themeFor(id).name} in ${monthOf(due(k))}.`; if (k?.by === 'claude') return `${k.what} Only for people signed in with Claude.`; if (k) return `${k.what} ${earn(k)} to unlock ${k.by ? k.name : 'it'}.`;
    if (PRIZE[id].season) return PRIZE[id].season === locker.season.theme.id ? `Reach level ${levelFor(id)} of the Diver Pass.` : '';
    if (BONUS.includes(id)) return !locker.did(dayOf()) && locker.bonus(goalOf(dayOf()).prize) === id ? "Today's challenge earns this one." : 'Finish a daily challenge to earn it.';
    if (GUN_IDS.includes(id)) return GUN_IDS.filter((g) => !locker.has(g)).length > 1 ? `Win a dive with the ${GUNS[id].name} as your best gun to choose it.` : 'Win a dive to choose it.';
    const rest = WON.filter((p) => !GUN_IDS.includes(p) && !locker.has(p)), i = rest.indexOf(id); return i > 0 ? `You can choose it once you have the ${small(rest[i - 1])}.` : 'Win a dive to choose it.';
  }
  const short = (k) => { const n = locker.left(k); return k.by === 'claude' ? 'Sign in' : k.by === 'season' ? (due(k) === locker.season.n ? `${locker.season.done} of ${k.need}` : monthOf(due(k))) : k.by === 'dives' ? count(n, 'more dive') : k.by === 'days' ? count(n, 'challenge') : `Win ${n} more`; };
  function text() {
    const d = locker.d, id = R.at, k = skinOf(id), own = owns(id), on = uses(id), suit = of(id) === 'suit';
    const sale = !own && SHOP.includes(id), n = sale && locker.price(id), lack = n - locker.coins, was = PRIZE[id]?.price;
    if (R.shop) { const m = untilNext(), c = locker.couch; $('l-sum').replaceChildren(make('i', $('l-sum'), { className: 'coin' }), ` ${count(locker.coins, 'coin')}. `, R.tab === 'today' ? `New deals in ${m >= 60 ? `${Math.round(m / 60)} h` : `${m} min`}.` : R.tab === 'plus' && c.on ? `Couch+ is on, with ${count(c.left, 'day')} to go.` : 'You earn them by diving.'); }
    else $('l-sum').textContent = `${count(d.owned.filter((p) => EARNED.includes(p) && !isDiver(p)).length, 'prize')}${d.pearls ? ` and ${count(d.pearls, 'pearl')}` : ''}. ${count(d.dives, 'dive')}, ${count(d.wins, 'win')}${d.best ? `, best finish ${nth(d.best)}` : ''}.`;
    $('l-name').textContent = k ? k.name : PRIZE[id].name; $('l-what').textContent = R.say || (own ? (k ? k.what : does(id)) : sale && R.sure === id ? `You will have ${count(locker.coins - n, 'coin')} left.` : sale && n < was ? `${how(id)} ${was} on other days.` : how(id));
    const w = $('l-wear'), ask = asks(id), plus = !own && COUCH.includes(id); $('l-plus').hidden = !(R.shop && R.tab === 'plus' && own); w.hidden = !own && !ask && !sale && !plus; w.disabled = (!!k && on) || (sale && lack > 0); w.textContent = sale ? (lack > 0 ? `${count(lack, 'more coin')} to go` : R.sure === id ? `Yes, pay ${n} coins` : `Buy for ${n} coins`) : plus ? 'Get Couch+' : own && wheel(id) ? (on ? 'Take it off the wheel' : 'Put it on the wheel') : ask ? 'Sign in with Claude' : k?.by ? `${on ? 'Playing' : 'Play'} as ${k.name}` : k ? (on ? 'Wearing it' : 'Wear it') : suit ? (on ? 'Take it off' : 'Wear it') : on ? 'Put it away' : 'Use it';
    for (const q of R.tiles) { const has = owns(q.id), use = uses(q.id), wear = skinOf(q.id) || of(q.id) === 'suit', s = PRIZE[q.id]?.season, now = !has && SHOP.includes(q.id) && locker.price(q.id), full = PRIZE[q.id]?.price; q.b.setAttribute('aria-pressed', q.id === id); q.b.className = has ? '' : R.shop ? 'sale' : 'no'; if (now) { q.s.replaceChildren(make('i', q.s, { className: 'coin' }), `${now}`); if (now < full) q.s.prepend(make('s', q.s, { textContent: full }), ' '); continue; } q.s.textContent = !has && COUCH.includes(q.id) ? 'Couch+' : use && wheel(q.id) ? 'On the wheel' : use ? (skinOf(q.id)?.by ? 'You' : wear ? 'Wearing' : 'In use') : has ? 'Yours' : skinOf(q.id) ? short(skinOf(q.id)) : s ? `Level ${levelFor(q.id)}` : 'Locked'; }
    room();
  }
  // From where to where there is nothing written, for a diver to stand in; how much of the diver has to fit there, and how tall it may get.
  // Is signing in all it takes?
  const asks = (id) => skinOf(id)?.by === 'claude' && !owns(id);
  const room = () => { const at = (id, k) => $(id).getBoundingClientRect()[k] / innerHeight; R.room = R.giving ? [at('z-sub', 'bottom'), at('z-next', 'top') - 0.02, 1, 0.74] : innerWidth < innerHeight ? [at('l-tabs', 'bottom'), at('l-name', 'top'), 0.86, 0.505] : null; }; window.addEventListener('resize', room);
  $('l-wear').addEventListener('click', () => { if (asks(R.at)) { sign(); return; } click(); const id = R.at, k = skinOf(id), on = !k && uses(id), own = owns(id); R.say = '';
    // Paying takes two taps: the second one is the yes.
    if (!own && COUCH.includes(id)) { couch(); return; } if (!own && SHOP.includes(id)) { if (R.sure !== id) { R.sure = id; text(); return; } R.sure = ''; if (locker.buy(id)) { sound.play('chest', { gain: 0.6 }); sound.play('kill', { gain: 0.5 }); if (of(id) === 'suit') stage.dress(id, true); R.say = isEmote(id) && !uses(id) ? 'Yours for good. Your wheel is full, so it waits here.' : `Yours for good. ${isEmote(id) ? 'It is on your wheel.' : does(id)}`; } text(); return; }
    if (wheel(id)) { if (!locker.spin(id, !on)) R.say = 'Your wheel is full. Take something else off it first.'; else if (!on) sound.play('take', { gain: 0.7 }); text(); return; } if (k) { locker.dress(id); stage.dress(id, true); } else { locker.wear(id, !on); if (of(id) === 'suit') stage.dress(on ? '' : id, !on); } if (!on) sound.play('take', { gain: 0.7 }); text(); });
  $('l-plus').addEventListener('click', () => { click(); couch(); });
  const turn = (e) => { if (e.buttons && !e.target.closest('button,#rack')) R.drag += e.movementX * 0.012; }; for (const id of ['locker', 'prize']) $(id).addEventListener('pointermove', turn);
  // The shelf fades out on a side where there is more of it.
  const edges = () => { const b = $('rack'), l = b.scrollLeft, r = b.scrollWidth - b.clientWidth - l; b.style.setProperty('--fl', l > 4 ? '34px' : '0px'); b.style.setProperty('--fr', r > 4 ? '34px' : '0px'); }; $('rack').addEventListener('scroll', edges, { passive: true }); window.addEventListener('resize', edges);
  $('rack').addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { $('rack').scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });

  // Move the display room along.
  function update(t, dt) {
    const tall = innerWidth < innerHeight, short = innerHeight < 520, diver = !!stage.who; stage.update(t, dt, { focus: R.giving ? R.focus : -1, chosen: R.giving ? R.chosen : -1, aspect: innerWidth / innerHeight, drag: R.drag, lift: R.giving ? (diver ? (tall ? -0.05 : -0.12) : 0) : tall ? 0.06 : short ? 0.17 : 0.13, small: diver && R.giving ? (short ? 0.74 : 0.8) : short ? 0.8 : 1, room: R.room }); R.drag *= Math.exp(-6 * dt); if (!R.giving) return;
    R.risen += dt; if (R.then && R.risen > 1.9) { const f = R.then; R.then = null; f(); }
    if (R.pick.length && R.chosen < 0) { $('picks').classList.toggle('on', R.risen > 1.9); const pc = (v) => `${(v * 100).toFixed(2)}%`; R.pick.forEach((p, i) => { const [x, y, foot] = stage.at(i); p.hit.style.left = p.btn.style.left = pc(x); p.hit.style.top = pc(y); p.btn.style.top = tall ? pc(foot + 0.02) : ''; }); }
  }
  return { R, side, today, reveal, rack, store, text, update, label, again: () => { if (R.giving && $('z-next').classList.contains('on') && !locker.waiting.length) { const s = standing(); $('z-note').textContent = s; $('z-note').hidden = !s; } } };
}
