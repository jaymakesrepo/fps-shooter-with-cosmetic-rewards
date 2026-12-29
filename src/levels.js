// The season on the page: its row on the title, the card behind that, and the lines on the score card.
// The card has two sides: the Diver Pass, which is ten prizes for points, and the challenges, which bring the season's diver.
import { isDiver, personOf, PRIZE } from './data.js';
import { $, make } from './menu.js';
import { daysLeft, ENOUGH, LEVELS, monthOf, PEARL, POINTS, THEMES, TRACKS } from './season.js';

const say = (e, s) => { if (e.textContent !== s) e.textContent = s; }, points = (n) => `${n} point${n === 1 ? '' : 's'}`, words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const left = () => { const n = daysLeft(); return n === 1 ? 'Last day' : `${n} days left`; }, title = (s) => `Season ${s.n}: ${s.theme.name}`;
const HOW = [['Finish a dive', POINTS.dive], ['Each rival you outlast', POINTS.outlast], ['Each rival you reel in', POINTS.reel], ['Win', POINTS.win], ["Today's challenge", POINTS.day], ['A season challenge', POINTS.challenge]];
const SIDES = { pass: 'Diver Pass', set: 'Challenges' };

// busy: whether there is a dive waiting behind the card. Then it is only for reading, because the locker is on the surface.
export function seasonView({ locker, thumbs, keyFor, faceOf, fullOf, busy, pick }) {
  let side = 'pass';
  // What the next level brings. After the last one, always a pearl.
  const next = (s) => s.theme.prizes[s.level] || 'pearl', gives = (p) => (locker.has(p) ? 'pearl' : p), show = (c, k) => { if (c._k !== k) { c._k = k; c.getContext('2d').clearRect(0, 0, c.width, c.height); thumbs.into(c, k); } }, fill = (e, k) => { e.style.width = `${(k * 100).toFixed(1)}%`; }, friend = (s) => personOf(s.theme.diver).name;
  const gone = (s) => locker.has(s.theme.diver), away = (s) => (gone(s) ? 'All yours' : `${s.done} of ${ENOUGH}`);

  function strip() {
    const s = locker.season, p = gives(next(s)), [c, t] = $('strip').children, [name, bar, what] = t.children, [f, q] = $('quests').children;
    say($('s-n'), `Season ${s.n}: `); say($('s-name'), s.theme.name); say($('s-left'), left());
    show(c, keyFor(p)); say(name.children[1], `Level ${s.level}`); fill(bar.firstElementChild, s.k); say(what.children[0], `${points(s.left)} to ${s.level < LEVELS.length ? `level ${s.level + 1}` : 'the next pearl'}`); say(what.children[1], s.level < LEVELS.length ? `: ${PRIZE[p].name}` : '');
    show(f, faceOf(s.theme.diver)); say(q.children[1], away(s)); $('quests').setAttribute('aria-label', `Season challenges: ${gone(s) ? `${friend(s)} is yours` : `${s.done} of ${ENOUGH} done for ${friend(s)}`}`);
  }

  function card(to = side) {
    side = to; const s = locker.season; say($('n-head'), title(s)); say($('n-what'), s.theme.what); say($('n-left'), left()); [...$('n-tabs').children].forEach((b, i) => b.setAttribute('aria-pressed', Object.keys(SIDES)[i] === side)); $('n-pass').hidden = side !== 'pass'; $('n-set').hidden = side !== 'set'; (side === 'pass' ? pass : set)(s);
  }
  // One row of ten for each track, with a name over it if there are several.
  function pass(s) {
    const end = s.level >= LEVELS.length, on = locker.tracks, all = Object.keys(TRACKS); say($('n-level'), `Level ${s.level}`); fill($('n-bar'), s.k); say($('n-next'), `${points(s.points)} so far. ${s.left} more ${end ? 'for the next pearl' : `to level ${s.level + 1}`}.`);
    $('n-lists').replaceChildren(...all.flatMap((k) => { const ol = document.createElement('ol'); ol.className = 'ten'; TRACKS[k].prizes(s.theme).forEach((p, i) => { const mine = on.includes(k), b = make('button', make('li', ol), { type: 'button', disabled: busy(), className: mine && i < s.level ? 'got' : mine && i === s.level ? 'next' : '' }); make('em', b, { textContent: i + 1 }); thumbs.into(make('canvas', b, { width: 300, height: 120 }), keyFor(p)); make('span', b, { textContent: PRIZE[p].name }); make('small', b, { textContent: mine && i < s.level ? 'Yours' : points(LEVELS[i]) }); b.addEventListener('click', () => pick(p)); }); return all.length > 1 ? [Object.assign(document.createElement('h3'), { textContent: TRACKS[k].name }), ol] : [ol]; }));
    say($('n-note'), `The Diver Pass is free, and everybody has it. After level ${LEVELS.length} there is a pearl for every ${PEARL} points. This season comes round again in ${monthOf(s.n + THEMES.length)}, so whatever you miss, you can earn then.`);
  }
  function set(s) {
    const p = s.theme.diver, who = friend(s), more = ENOUGH - s.done; show($('n-pic'), fullOf(p)); $('n-see').disabled = busy(); say($('n-who'), who); say($('n-is'), personOf(p).what);
    say($('n-ask'), gone(s) ? `${who} is yours to play as.` : `Finish any ${words[ENOUGH]} of these and ${who} is yours to play as. ${s.done ? `${words[more][0].toUpperCase()}${words[more].slice(1)} to go.` : 'They count over all your dives this season.'}`);
    $('n-goals').replaceChildren(...s.set.map((c) => { const li = document.createElement('li'), done = c.n >= c.need; li.className = done ? 'done' : ''; make('b', li, { textContent: c.text }); make('em', li, { textContent: done ? 'Done' : `${c.n} of ${c.need}` }); fill(make('i', make('span', li, { className: 'line' })), c.n / c.need); return li; }));
    say($('n-worth'), `Each one brings ${points(POINTS.challenge)} for the Diver Pass as well. A new set comes with every season.`);
  }
  for (const k in SIDES) make('button', $('n-tabs'), { type: 'button', textContent: SIDES[k] }).addEventListener('click', () => { card(k); $('season').firstElementChild.scrollTop = 0; });
  $('n-see').addEventListener('click', () => pick(locker.season.theme.diver));
  for (const [what, n] of HOW) { const d = make('div', $('n-how')); make('dt', d, { textContent: what }); make('dd', d, { textContent: `+${n}` }); }

  // What one dive brought. run: from the locker, or nothing if there was no dive.
  function line(run) {
    const e = $('e-season'); e.hidden = !run?.points; if (e.hidden) return; const s = locker.season, up = run.got.filter((p) => PRIZE[p].season && !isDiver(p)).length, [name, got, now, bar, did] = e.children; e.classList.toggle('done', up > 0);
    say(name, title(s)); say(got, `+${points(run.points)}`); say(now, up ? `Level ${s.level} reached` : `${s.left} to ${s.level < LEVELS.length ? `level ${s.level + 1}` : 'the next pearl'}`); fill(bar.firstElementChild, s.k);
    did.hidden = !run.did.length; say(did, `${run.did.length > 1 ? 'Challenges' : 'Challenge'} done: ${run.did.map((c) => c.text[0].toLowerCase() + c.text.slice(1)).join(', ')}`);
  }
  return { strip, card, line };
}
