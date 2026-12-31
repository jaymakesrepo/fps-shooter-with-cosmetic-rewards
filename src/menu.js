// The choices on the title, the list of controls, and the small bits of page furniture around the game.
import { CREW, SKILL } from './data.js';
import { drawFlag } from './growth.js';

export const $ = (id) => document.getElementById(id);
const make = (tag, parent, props = {}) => { const e = Object.assign(document.createElement(tag), props); parent.append(e); return e; };

const KEYS = {
  Keyboard: [['Move', 'W A S D'], ['Look and fire', 'Mouse', 'Left click'], ['Aim', 'Right click'], ['Jump, climb', 'Space'], ['Sprint', 'Shift'], ['Crouch, slide while sprinting', 'C'], ['Take, open, help up', 'E'], ['Point your crew', 'Z', 'Wheel click'], ['Reload', 'R'], ['Anything in your bag', '1 to 9, 0'], ['Change your knife', '4 twice'], ['Quick knife', 'V'], ['Heal or shield up', 'F'], ['Throw a depth charge', 'G'], ['Put up a breakwater', 'Q'], ['Chart', 'M'], ['Emote', 'B'], ['First or third person', 'N'], ['Admire your weapon', 'T'], ['Pause', 'Esc']],
  Touch: [['Move', 'Left thumb'], ['Sprint', 'Push it to the edge'], ['Look', 'Right thumb'], ['Fire', 'Hold the sight'], ['Aim', 'Tap the ring'], ['Jump, climb', 'Up arrows'], ['Crouch, slide', 'Down arrow'], ['Take, open, help up', 'Tap the name'], ['Point your crew', 'Tap the pin'], ['Use an item, swap weapon', 'Tap it in your bag'], ['Change your knife', 'Tap it again'], ['Emote', 'Tap the raised arms'], ['First or third person', 'Tap the diver'], ['Chart', 'Tap the small chart']],
  Gamepad: [['Move, look', 'Sticks'], ['Fire', 'RT'], ['Aim', 'LT'], ['Jump, climb', 'A'], ['Crouch, slide', 'B'], ['Reload, take, help up', 'X'], ['Point your crew', 'D-pad left'], ['Next weapon', 'Y'], ['Sprint', 'L3'], ['Knife', 'R3'], ['Depth charge', 'LB'], ['Breakwater', 'RB'], ['Heal or shield up', 'D-pad up'], ['Emote', 'D-pad down'], ['First or third person', 'D-pad right'], ['Chart', 'View'], ['Pause', 'Menu']],
};

const LEAD = {
  solo: 'Twenty divers land on a seabed the tide has left dry. The sea is coming back in a ring. Be the last one dry.',
  crew: 'Five crews of four land on a seabed the tide has left dry. Everyone but you is a bot. Be the last crew dry.',
};

export function seg(box, name, list, value, onpick) {
  for (const [v, label] of list) { const l = make('label', box), i = make('input', l, { type: 'radio', name, value: v, id: `${name}-${v}`, checked: v === value }); l.append(label); i.addEventListener('change', () => i.checked && onpick(v)); }
}

export const lead = (mode) => { document.querySelector('.lead').textContent = LEAD[mode]; };
export function buildMenus(set, changed) {
  const v = set.v, put = (k, x) => { set.set(k, x); changed(k, x); }; lead(v.mode); seg($('mode'), 'mode', [['solo', 'Solo'], ['crew', `Crew of ${CREW.size}`]], v.mode, (x) => { lead(x); put('mode', x); });
  seg($('skill'), 'skill', Object.entries(SKILL).map(([k, s]) => [k, s.name]), v.skill, (x) => put('skill', x));
  const pick = (name) => { for (const b of $('how').children) b.setAttribute('aria-pressed', b.textContent === name); $('keys').replaceChildren(...KEYS[name].map(([what, ...ks]) => { const d = document.createElement('div'); make('dt', d, { textContent: what }); const dd = make('dd', d); for (const k of ks.flatMap((s) => (/^[A-Z]( [A-Z])+$/.test(s) ? s.split(' ') : [s]))) make('kbd', dd, { textContent: k }); return d; })); };
  for (const n of Object.keys(KEYS)) make('button', $('how'), { textContent: n, type: 'button', onclick: () => pick(n) }); pick(set.touch ? 'Touch' : 'Keyboard');
  // The name again, spelled out in signal flags.
  const c = $('hoist'), g = c.getContext('2d'); [...'SLACKWATER'].forEach((l, i) => { g.save(); g.translate(i * 100, 0); drawFlag(g, l.charCodeAt(0) - 65, 0, 0, 84, 78); g.restore(); });
}
export { make };
