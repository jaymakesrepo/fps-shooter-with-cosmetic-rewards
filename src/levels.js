// The season on the page: the strip on the title, the card behind it, and the line on the score card.
import { PRIZE } from './data.js';
import { $, make } from './menu.js';
import { daysLeft, LEVELS, PEARL, POINTS } from './season.js';

const say = (e, s) => { if (e.textContent !== s) e.textContent = s; }, points = (n) => `${n} point${n === 1 ? '' : 's'}`;
const left = () => { const n = daysLeft(); return n === 1 ? 'Last day' : `${n} days left`; }, title = (s) => `Season ${s.n}: ${s.theme.name}`;
const HOW = [['Finish a dive', POINTS.dive], ['Each rival you outlast', POINTS.outlast], ['Each rival you reel in', POINTS.reel], ['Win', POINTS.win], ["Today's challenge", POINTS.day]];

export function seasonView({ locker, thumbs, keyFor, pick }) {
  // What the next level brings. After the last one, always a pearl.
  const next = (s) => s.theme.prizes[s.level] || 'pearl', gives = (p) => (locker.has(p) ? 'pearl' : p), show = (c, p) => { if (c._p !== p) { c._p = p; thumbs.into(c, keyFor(p)); } }, fill = (e, k) => { e.style.width = `${(k * 100).toFixed(1)}%`; };
  function strip() {
    const s = locker.season, p = gives(next(s)), [c, t] = $('strip').children; show(c, p); say(t.children[0].children[0], `Season ${s.n}: `); say(t.children[0].children[1], s.theme.name); fill(t.children[1].firstElementChild, s.k); say(t.children[2], `${points(s.left)} to ${s.level < LEVELS.length ? `level ${s.level + 1}: ${PRIZE[p].name}` : 'the next pearl'}`); say(t.children[3], left());
  }
  function card() {
    const s = locker.season, end = s.level >= LEVELS.length; say($('n-head'), title(s)); say($('n-what'), s.theme.what); say($('n-level'), `Level ${s.level}`); say($('n-left'), left()); fill($('n-bar'), s.k); say($('n-next'), `${points(s.points)} so far. ${s.left} more ${end ? 'for the next pearl' : `to level ${s.level + 1}`}.`);
    $('n-list').replaceChildren(...s.theme.prizes.map((p, i) => { const li = document.createElement('li'), b = make('button', li, { type: 'button', className: i < s.level ? 'got' : i === s.level ? 'next' : '' }); make('em', b, { textContent: i + 1 }); thumbs.into(make('canvas', b, { width: 300, height: 120 }), keyFor(p)); make('span', b, { textContent: PRIZE[p].name }); make('small', b, { textContent: i < s.level ? 'Yours' : points(LEVELS[i]) }); b.addEventListener('click', () => pick(p)); return li; }));
    say($('n-note'), `After level ${LEVELS.length} there is a pearl for every ${PEARL} points. Everything here is earned by diving, and there is nothing to buy. This season comes round again next year, so whatever you miss, you can earn then.`);
  }
  for (const [what, n] of HOW) { const d = make('div', $('n-how')); make('dt', d, { textContent: what }); make('dd', d, { textContent: `+${n}` }); }
  // What one dive brought. run: from the locker, or nothing if there was no dive.
  function line(run) {
    const e = $('e-season'); e.hidden = !run?.points; if (e.hidden) return; const s = locker.season, up = run.got.filter((p) => PRIZE[p].season).length; e.classList.toggle('done', up > 0);
    say(e.children[0], title(s)); say(e.children[1], `+${points(run.points)}`); say(e.children[2], up ? `Level ${s.level} reached` : `${s.left} to ${s.level < LEVELS.length ? `level ${s.level + 1}` : 'the next pearl'}`); fill(e.children[3].firstElementChild, s.k);
  }
  return { strip, card, line };
}
