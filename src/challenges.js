// The season's challenges: eight for each theme, counted over all your dives in it. The daily one is on top of these.
// Pure rules. Nothing here draws, saves or looks at the page.
import { GUN_IDS, GUNS } from './data.js';

const by = (w) => (s) => s.killsBy[w] || 0, reel = (how, of) => [(n) => `Reel in ${n} rivals ${how}`, of];
// What can be counted: how to say it, and how much of it one dive has brought so far. end: how that dive ended for you, once it has.
const COUNT = {
  reel: [(n) => `Reel in ${n} rivals`, (s) => s.kills], outlast: [(n) => `Outlast ${n} rivals`, (s, end) => end.outlasted], win: [(n) => `Win ${n} dives`, (s, end) => (end.won ? 1 : 0)], crew: [(n) => `Finish ${n} dives with a crew`, (s, end) => (end.crew ? 1 : 0)],
  ...Object.fromEntries(GUN_IDS.map((g) => [g, reel(`with the ${GUNS[g].name}`, by(g))])), knife: reel('with the knife', by('knife')), charge: reel('with depth charges', by('charge')),
  far: reel('from over 30 metres', (s) => s.far), slid: reel('out of a slide', (s) => s.slid), leapt: reel('from mid-air', (s) => s.leapt), early: reel('before the sea first moves', (s) => s.early),
  heads: [(n) => `Land ${n} helmet shots`, (s) => s.heads], healed: [(n) => `Heal or shield up ${n} times`, (s) => s.healed], chests: [(n) => `Open ${n} chests`, (s) => s.chests], vents: [(n) => `Ride ${n} vents`, (s) => s.vents], walls: [(n) => `Put up ${n} breakwaters`, (s) => s.walls],
  days: [(n) => `Finish ${n} daily challenges`, () => 0],   // the locker counts these, whenever one is done
};
// A dive brings about four rivals reeled in, six helmet shots, fifteen outlasted and four rounds of healing, so each of these takes ten to fifteen dives, or fewer if you go after it.
const SETS = {
  frost: { outlast: 150, chests: 25, healed: 30, longfin: 8, slid: 5, knife: 5, far: 4, win: 2 },
  taffy: { reel: 40, chests: 30, walls: 15, sprat: 12, leapt: 8, days: 5, crew: 4, charge: 3 },
  thunder: { outlast: 150, heads: 50, vents: 12, marlin: 14, early: 8, leapt: 8, charge: 3, win: 2 },
  bloom: { reel: 40, healed: 30, chests: 25, minnow: 10, crew: 4, walls: 15, days: 5, slid: 5 },
  starfall: { outlast: 150, heads: 50, leapt: 10, longfin: 8, vents: 12, far: 4, days: 5, win: 2 },
  lagoon: { reel: 40, chests: 25, vents: 12, grouper: 10, slid: 5, crew: 4, healed: 30, charge: 3 },
  ember: { outlast: 150, vents: 15, grouper: 10, early: 8, walls: 15, knife: 5, charge: 4, win: 2 },
  lantern: { reel: 40, heads: 50, minnow: 10, marlin: 14, knife: 5, days: 5, far: 4, win: 2 },
};
const made = {};
export const setOf = (theme) => (made[theme.id] ||= Object.entries(SETS[theme.id]).map(([id, need]) => ({ id, need, text: COUNT[id][0](need), of: COUNT[id][1] })));
