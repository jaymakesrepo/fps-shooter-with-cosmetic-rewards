// The mode maker: everything a mode can be, and up to six rules of your own. What you make is kept the moment you leave.
import { ARMS, GUNS } from './data.js';
import { $, make, seg } from './menu.js';
import { fly } from './modes.js';
import { FIELDS, fits, lines, made, matters, newId, PICTURES, RULES, STANDARD, THEN, tidy, WHEN, WORDS } from './rules.js';

const TABS = { Goal: ['goal', 'n', 'mins', 'lives', 'theirs'], Divers: ['divers', 'team', 'sides', 'boss', 'hp', 'suit'], Gear: ['gear', 'guns', 'loot', 'ammo'], Feel: ['hurt', 'speed', 'jump', 'fall', 'sea'], Rules: [] };
// The things that happen, short enough for a list.
const DOES = { heal: '+50 health', suit: '+50 shield', full: 'good as new', ammo: 'full ammo', any: 'a gun, any gun', next: 'the next gun', ...Object.fromEntries(ARMS.map((id) => [id, `a ${GUNS[id].name}`])), charge: '2 depth charges', wall: '2 breakwaters', med: 'a med kit', fast: 'fast feet for 10 seconds', high: 'high jumps for 10 seconds', point: 'one more on the score', tide: 'the sea comes sooner', boom: 'something blows up' };
const any = (L) => L[Math.floor(Math.random() * L.length)], missing = Object.keys(THEN).filter((k) => !DOES[k]); if (missing.length) console.warn('No short name for', missing);

// done(mode): you are finished with it. go(mode): try it out now.
export function makerView({ locker, thumbs, click, done, go }) {
  let m = null, was = '', fresh = false, tab = 'Goal'; const rows = {}, page = {};
  for (const [name, keys] of Object.entries(TABS)) {
    const b = make('button', $('k-tabs'), { type: 'button', textContent: name }), box = make('div', $('k-body'), { className: 'grid' }); page[name] = { b, box }; b.addEventListener('click', () => { click(); tab = name; draw(); $('k-body').scrollTop = 0; });
    for (const k of keys) {
      const label = k === 'guns' ? 'Guns to find' : FIELDS[k].name, d = make('div', box, { className: 'opt pick wide' }), c = (make('b', d, { textContent: label }), make('div', d, { className: 'chips' })); d.setAttribute('role', k === 'guns' ? 'group' : 'radiogroup'); d.setAttribute('aria-label', label);
      if (k === 'guns') { rows.guns = { d, list: ARMS.map((id) => { const l = make('label', c), i = make('input', l, { type: 'checkbox', id: `k-gun-${id}` }); l.append(GUNS[id].name); i.addEventListener('change', () => { m.rules.guns = ARMS.filter((g) => (g === id ? i.checked : m.rules.guns.includes(g))); draw(); }); return [id, i]; }) }; make('p', d, { className: 'hint', textContent: 'With none of them it is knives only, unless everybody starts with a gun.' }); continue; }
      seg(c, `k-${k}`, FIELDS[k].list, null, (v) => { m.rules = tidy({ ...m.rules, [k]: v }); draw(); }); rows[k] = { d, list: FIELDS[k].list.map(([v]) => [v, $(`k-${k}-${v}`)]) };
    }
  }
  // When something happens, something else does.
  const box = page.Rules.box; make('p', box, { className: 'hint wide', textContent: 'A rule goes for every diver, the rivals too.' }); const list = make('ol', box, { id: 'k-when' }), more = make('button', box, { type: 'button', id: 'k-more', textContent: 'Add a rule' });
  const choose = (parent, label, entries, value, on) => { const s = make('select', parent); s.setAttribute('aria-label', label); for (const [v, t] of entries) make('option', s, { value: v, textContent: t, selected: v === value }); s.addEventListener('change', () => on(s.value)); return s; };
  function when() {
    const L = m.rules.when, key = JSON.stringify(L); if (list._key === key) return; list._key = key; const back = list.contains(document.activeElement) ? [...list.querySelectorAll('select,button')].indexOf(document.activeElement) : -1;
    list.replaceChildren(...L.map((r, i) => { const li = document.createElement('li'); make('b', li, { textContent: 'When' }); choose(li, 'When', Object.entries(WHEN), r.on, (v) => { r.on = v; if (!fits(v, r.then)) r.then = 'heal'; draw(); }); make('b', li, { textContent: 'then' }); choose(li, 'Then', Object.entries(DOES).filter(([k]) => fits(r.on, k)), r.then, (v) => { r.then = v; draw(); }); const x = make('button', li, { type: 'button', textContent: 'Take out' }); x.setAttribute('aria-label', `Take out rule ${i + 1}`); x.addEventListener('click', () => { click(); L.splice(i, 1); draw(); }); return li; }));
    if (back >= 0) [...list.querySelectorAll('select,button')][Math.min(back, list.querySelectorAll('select,button').length - 1)]?.focus({ preventScroll: true });
  }
  more.addEventListener('click', () => { click(); if (m.rules.when.length < RULES) { m.rules.when.push({ on: any(['reel', 'chest', 'back', 'start']), then: any(['heal', 'suit', 'fast', 'any', 'high']) }); draw(); list.lastElementChild.querySelector('select').focus({ preventScroll: true }); list.lastElementChild.scrollIntoView({ block: 'nearest' }); } });
  // Its name, a word at a time, and its picture.
  const name = WORDS.map((L, i) => choose($('k-name'), ['First word', 'Second word', 'Third word'][i], L.map((w) => [w, w]), L[0], (v) => { m.name[i] = v; draw(); }));
  $('k-mix').addEventListener('click', () => { click(); m.name = WORDS.map(any); draw(); }); $('k-art').addEventListener('click', () => { click(); m.art = PICTURES[(PICTURES.indexOf(m.art) + 1) % PICTURES.length]; draw(); });

  function draw() {
    const R = m.rules; for (const [k, { b, box: x }] of Object.entries(page)) { b.setAttribute('aria-pressed', k === tab); x.hidden = k !== tab; } for (const [k, { d, list: L }] of Object.entries(rows)) { d.hidden = !matters(R, k); for (const [v, i] of L) { i.checked = k === 'guns' ? R.guns.includes(v) : R[k] === v; i.disabled = (k === 'boss' && !v && R.goal === 'boss') || (k === 'loot' && !v && R.goal === 'chests') || (k === 'lives' && !v && R.goal === 'stay'); } }
    when(); more.hidden = R.when.length >= RULES; name.forEach((s, i) => { s.value = m.name[i]; }); const c = $('k-pic'), key = `${m.name[0]}|${m.art}`; if (c._key !== key) { c._key = key; fly(c, { name: m.name[0], art: m.art }, thumbs); }
    $('k-read').replaceChildren(...lines(R).map((s) => { const li = document.createElement('li'); li.textContent = s; return li; }));
  }
  // from: the mode to start with, or nothing for a plain dive. own: it is yours, and this is a change to it.
  function open(from, own) {
    const old = own && locker.modes.find((q) => q.id === from.key); m = old ? made(JSON.parse(JSON.stringify(old))) : { id: newId(), at: 0, name: WORDS.map(any), art: from?.art || any(PICTURES), open: false, rules: tidy(from ? from.rules : { ...STANDARD, when: [] }) }; m.rules = tidy(JSON.parse(JSON.stringify(m.rules))); fresh = !old; was = JSON.stringify(m); tab = 'Goal'; $('k-head').textContent = old ? 'Change your mode' : 'Make a mode'; list._key = ''; draw();
  }
  // Leaving: a change is kept. Something new that was never touched is not, unless you say you are done with it.
  function keep(sure = false) { if (!m) return null; const it = m, now = JSON.stringify(m); if (now !== was || (fresh && sure)) { locker.mode(it); was = JSON.stringify(it); fresh = false; } return locker.modes.find((q) => q.id === it.id) || null; }
  $('k-done').addEventListener('click', () => { click(); done(keep(true)); }); $('k-try').addEventListener('click', () => { click(); go(keep(true)); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && m && document.body.dataset.at.includes('maker')) keep(); });
  return { open, keep, close: () => { keep(); m = null; }, get mode() { return m; } };
}
