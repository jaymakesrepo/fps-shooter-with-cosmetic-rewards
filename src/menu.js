// Settings, the list of controls, and the small bits of page furniture around the game.
import { CREW, SKILL } from './data.js';
import { drawFlag } from './growth.js';

export const $ = (id) => document.getElementById(id);
const make = (tag, parent, props = {}) => { const e = Object.assign(document.createElement(tag), props); parent.append(e); return e; };

const KEYS = {
  Keyboard: [['Move', 'W A S D'], ['Look and fire', 'Mouse', 'Left click'], ['Aim', 'Right click'], ['Jump, climb', 'Space'], ['Sprint', 'Shift'], ['Crouch, slide while sprinting', 'C'], ['Take, open, help up', 'E'], ['Point your crew', 'Z', 'Wheel click'], ['Reload', 'R'], ['Anything in your bag', '1 to 9, 0'], ['Change your knife', '4 twice'], ['Quick knife', 'V'], ['Heal or shield up', 'F'], ['Throw a depth charge', 'G'], ['Put up a breakwater', 'Q'], ['Chart', 'M'], ['Admire your weapon', 'T'], ['Pause', 'Esc']],
  Touch: [['Move', 'Left thumb'], ['Sprint', 'Push it to the edge'], ['Look', 'Right thumb'], ['Fire', 'Hold the sight'], ['Aim', 'Tap the ring'], ['Jump, climb', 'Up arrows'], ['Crouch, slide', 'Down arrow'], ['Take, open, help up', 'Tap the name'], ['Point your crew', 'Tap the pin'], ['Use an item, swap weapon', 'Tap it in your bag'], ['Change your knife', 'Tap it again'], ['Chart', 'Tap the small chart']],
  Gamepad: [['Move, look', 'Sticks'], ['Fire', 'RT'], ['Aim', 'LT'], ['Jump, climb', 'A'], ['Crouch, slide', 'B'], ['Reload, take, help up', 'X'], ['Point your crew', 'D-pad left'], ['Next weapon', 'Y'], ['Sprint', 'L3'], ['Knife', 'R3'], ['Depth charge', 'LB'], ['Breakwater', 'RB'], ['Heal or shield up', 'D-pad up'], ['Chart', 'View'], ['Pause', 'Menu']],
};

const LEAD = {
  solo: 'Twenty divers land on a seabed the tide has left dry. The sea is coming back in a ring. Be the last one dry.',
  crew: 'Five crews of four land on a seabed the tide has left dry. Everyone but you is a bot. Be the last crew dry.',
};

export function seg(box, name, list, value, onpick) {
  for (const [v, label] of list) { const l = make('label', box), i = make('input', l, { type: 'radio', name, value: v, id: `${name}-${v}`, checked: v === value }); l.append(label); i.addEventListener('change', () => i.checked && onpick(v)); }
}

export function buildMenus(set, changed) {
  const v = set.v, put = (k, x) => { set.set(k, x); changed(k, x); };
  const lead = () => { document.querySelector('.lead').textContent = LEAD[v.mode]; }; lead(); seg($('mode'), 'mode', [['solo', 'Solo'], ['crew', `Crew of ${CREW.size}`]], v.mode, (x) => { put('mode', x); lead(); });
  seg($('skill'), 'skill', Object.entries(SKILL).map(([k, s]) => [k, s.name]), v.skill, (x) => put('skill', x));
  const O = $('opts'), range = (k, label, a, b, step, show) => { const l = make('label', O, { className: 'opt' }); make('span', l, { textContent: label }); const o = make('output', l, { textContent: show(v[k]) }), i = make('input', l, { type: 'range', id: `o-${k}`, min: a, max: b, step, value: v[k] }); i.addEventListener('input', () => { put(k, +i.value); o.textContent = show(+i.value); }); }, tick = (k, label) => { const l = make('label', O, { className: 'opt tick' }); make('span', l, { textContent: label }); const i = make('input', l, { type: 'checkbox', id: `o-${k}`, checked: v[k] }); i.addEventListener('change', () => put(k, i.checked)); };
  const pc = (x) => `${Math.round(x * 100)}%`; range('sens', 'Look speed', 0.2, 3, 0.05, (x) => x.toFixed(2)); range('fov', 'Field of view', 80, 120, 1, (x) => `${x}°`); range('vol', 'Sound', 0, 1, 0.05, pc); range('music', 'Music', 0, 1, 0.05, pc);
  const q = make('fieldset', O, { className: 'opt wide' }), qs = make('div', q, { className: 'seg' }); make('legend', qs, { textContent: 'Picture' }); seg(qs, 'quality', [['auto', 'Automatic'], ['low', 'Fast'], ['medium', 'Balanced'], ['high', 'Best']], v.quality, (x) => put('quality', x));
  tick('invert', 'Invert up and down'); tick('sprint', 'Always sprint'); tick('sway', 'Camera sway and shake'); tick('autofire', 'Fire by itself on touch');
  const pick = (name) => { for (const b of $('how').children) b.setAttribute('aria-pressed', b.textContent === name); $('keys').replaceChildren(...KEYS[name].map(([what, ...ks]) => { const d = document.createElement('div'); make('dt', d, { textContent: what }); const dd = make('dd', d); for (const k of ks.flatMap((s) => (/^[A-Z]( [A-Z])+$/.test(s) ? s.split(' ') : [s]))) make('kbd', dd, { textContent: k }); return d; })); };
  for (const n of Object.keys(KEYS)) make('button', $('how'), { textContent: n, type: 'button', onclick: () => pick(n) }); pick(set.touch ? 'Touch' : 'Keyboard');
  // The name again, spelled out in signal flags.
  const c = $('hoist'), g = c.getContext('2d'); [...'SLACKWATER'].forEach((l, i) => { g.save(); g.translate(i * 100, 0); drawFlag(g, l.charCodeAt(0) - 65, 0, 0, 84, 78); g.restore(); });
}
export { make };
