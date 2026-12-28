// The daily challenge: one goal a day, the same for everybody, picked by the date on your own clock.
// Pure rules. Nothing here draws, saves or looks at the page.

// n and of: do it that many times in one dive. win: come first, with 'off' saying what would spoil it.
export const GOALS = [
  { id: 'far', text: 'Reel in a diver from over 30 metres', hud: 'Reel in from over 30 m', n: 1, of: (s) => s.far, note: 'Any gun counts. A scope helps.', prize: 'rainbow-longfin' },
  { id: 'five', text: 'Reel in 5 divers in one dive', hud: 'Reel in 5', n: 5, of: (s) => s.kills, prize: 'rainbow-marlin' },
  { id: 'knife', text: 'Win using only the knife', hud: 'Knife only', win: true, off: (s) => s.shots > 0 || s.tossed > 0, why: 'you used something else', note: 'No shots and no depth charges.', prize: 'gilt' },
  { id: 'boom', text: 'Reel in a diver with a depth charge', hud: 'Reel in with a depth charge', n: 1, of: (s) => s.killsBy.charge || 0, prize: 'rainbow-grouper' },
  { id: 'sprat', text: 'Reel in 2 divers with the Sprat', hud: 'Reel in 2 with the Sprat', n: 2, of: (s) => s.killsBy.sprat || 0, prize: 'rainbow-sprat' },
  { id: 'slide', text: 'Reel in a diver out of a slide', hud: 'Reel in out of a slide', n: 1, of: (s) => s.slid, note: 'Sprint, then crouch. Just after counts too.', prize: 'rainbow-minnow' },
  { id: 'helmets', text: 'Land 6 helmet shots in one dive', hud: 'Helmet shots', n: 6, of: (s) => s.heads, prize: 'rainbow-longfin' },
  { id: 'dry', text: 'Win without healing up', hud: 'No healing up', win: true, off: (s) => s.healed > 0, why: 'you healed up', note: 'No shields, kelp wraps or med kits.', prize: 'rainbow-marlin' },
  { id: 'stab', text: 'Reel in 2 divers with the knife', hud: 'Reel in 2 with the knife', n: 2, of: (s) => s.killsBy.knife || 0, prize: 'gilt' },
  { id: 'mix', text: 'Reel in divers with 3 different weapons', hud: 'Weapons that reeled one in', n: 3, of: (s) => Object.keys(s.killsBy).length, note: 'The knife and depth charges count too.', prize: 'rainbow-grouper' },
  { id: 'leap', text: 'Reel in a diver from mid-air', hud: 'Reel in from mid-air', n: 1, of: (s) => s.leapt, note: 'Jump, fall or ride a vent.', prize: 'rainbow-minnow' },
  { id: 'grouper', text: 'Reel in 2 divers with the Grouper', hud: 'Reel in 2 with the Grouper', n: 2, of: (s) => s.killsBy.grouper || 0, prize: 'rainbow-grouper' },
  { id: 'hot', text: 'Reel in 2 divers before the sea first moves', hud: 'Before the sea moves', n: 2, of: (s) => s.early, why: 'the sea has moved', prize: 'rainbow-sprat' },
  { id: 'minnow', text: 'Reel in 2 divers with the Minnow', hud: 'Reel in 2 with the Minnow', n: 2, of: (s) => s.killsBy.minnow || 0, prize: 'rainbow-minnow' },
];

const two = (n) => String(n).padStart(2, '0');
// The day as people here would write it down, whatever the time zone. Never UTC: it must turn over at local midnight.
export const dayOf = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const isDay = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);
export function goalOf(day) { const [y, m, d] = day.split('-').map(Number), n = Math.round(Date.UTC(y, m - 1, d) / 864e5); return GOALS[(((n + SHIFT) % GOALS.length) + GOALS.length) % GOALS.length]; }
const SHIFT = 0;
// Minutes until the next one.
export const untilNext = (d = new Date()) => Math.max(1, Math.ceil((new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 6e4));

// How a diver is getting on with it. done: earned. off: no longer possible in this dive.
// Being reeled in is not the end of it while your crew is still in the match.
export function progress(goal, a) {
  const s = a.stats, out = !a.alive && !a.still; if (goal.win) { const off = goal.off(s) || (out && a.place !== 1); return { n: 0, need: 1, off, done: !off && a.place === 1 }; }
  const n = Math.min(goal.n, goal.of(s)); return { n, need: goal.n, done: n >= goal.n, off: n < goal.n && (out || (goal.id === 'hot' && a.late === true)) };
}
