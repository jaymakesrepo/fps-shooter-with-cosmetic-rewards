// A game mode is a handful of settings, and up to six things that happen when something else does. This file knows what they can be,
// checks them, and puts them into words. The match follows them in game.js. There is no free text in a mode, its name included,
// so one that somebody else made can only ever say what this file can say.
import { ARMS, BOSS, GUNS, ITEMS } from './data.js';

const set = (name, def, list) => ({ name, def, list: list.map((o) => (Array.isArray(o) ? o : [o, String(o)])) });
const a = (s) => `${/^[aeiou]/i.test(s) ? 'an' : 'a'} ${s}`, and = (L) => (L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`), many = (id) => `${GUNS[id].name}s`;

// Everything you can set: what it is called, what a plain dive has, and what else it can be.
export const FIELDS = {
  goal: set('To win', 'last', [['last', 'Be the last one in'], ['reels', 'Be first to reel in enough rivals'], ['most', 'Reel in the most before time is up'], ['chests', 'Be first to open enough chests'], ['boss', `Beat ${BOSS.name}`], ['stay', 'Stay in until time is up']]),
  n: set('How many', 10, [3, 5, 8, 10, 12, 15, 20]),
  mins: set('Time', 5, [2, 3, 4, 5, 8, 10].map((n) => [n, `${n} minutes`])),
  divers: set('Divers', 20, [[2, 'You and one more'], 4, 8, 12, 16, 20]),
  team: set('On your side', 'any', [['any', 'Solo or crew, whichever is picked'], ['solo', 'Nobody'], ['crew', 'A crew of 4']]),
  sides: set('Rivals', 'all', [['all', 'Fight each other too'], ['you', 'Are all against you']]),
  lives: set('Your lives', 1, [[1, 'One'], 2, 3, 5, [0, 'You always come back']]),
  theirs: set("Rivals' lives", 'same', [['same', 'Same as yours'], [1, 'One'], 3, [0, 'They always come back']]),
  boss: set(BOSS.name, 1, [[0, 'Not here'], [1, 'Normal'], [2, 'Twice as tough']]),
  hp: set('Health', 100, [25, 50, 100, 150, 200]),
  suit: set('Shield at the start', 50, [[0, 'None'], 50, 100]),
  hurt: set('Hits', 1, [[0.5, 'Half as hard'], [1, 'Normal'], [2, 'Twice as hard'], [9, 'One is enough']]),
  speed: set('Running', 1, [[0.8, 'Slow'], [1, 'Normal'], [1.3, 'Fast'], [1.6, 'Very fast']]),
  jump: set('Jumps', 1, [[1, 'Normal'], [1.3, 'High'], [1.6, 'Very high']]),
  fall: set('Gravity', 1, [[1, 'Normal'], [0.6, 'Low'], [0.35, 'Moon']]),
  gear: set('Everybody starts with', '', [['', 'Only a knife'], ['any', 'Any gun'], ...ARMS.map((id) => [id, `${GUNS[id].name}, ${GUNS[id].kind === 'SMG' ? 'SMG' : GUNS[id].kind.toLowerCase()}`])]),
  loot: set('Things to find', 1, [[0, 'Nothing'], [1, 'Normal'], [2, 'Plenty']]),
  ammo: set('Ammo', 0, [[0, 'Normal'], [1, 'Never runs out']]),
  sea: set('The sea', 1, [[0, 'Stays back'], [0.5, 'Slow'], [1, 'Normal'], [2, 'Fast']]),
};
// When this happens ... WIDE: things that happen to nobody in particular, so what follows goes for everybody.
export const WHEN = { start: 'a diver lands', reel: 'a diver reels somebody in', chest: 'a diver opens a chest', back: 'a diver comes back', low: 'a diver is nearly beaten', boss: `somebody beats ${BOSS.name}`, sea: 'the sea starts to move', min: 'another minute has gone by' };
const WIDE = ['sea', 'min'], get = (x) => [`get ${x}`, `gets ${x}`];
// ... then this does. Two ways of saying it: for them, and for everybody. One way: it is about something else.
export const THEN = {
  heal: get('50 health'), suit: get('50 shield'), full: ['are as good as new', 'is as good as new'], ammo: get('all their ammo back'), any: get('some gun or other'), next: ['swap their guns for the next one', 'swaps their guns for the next one'],
  ...Object.fromEntries(ARMS.map((id) => [id, get(a(GUNS[id].name))])), charge: get('2 depth charges'), wall: get('2 breakwaters'), med: get('a med kit'),
  fast: ['run fast for 10 seconds', 'runs fast for 10 seconds'], high: ['jump high for 10 seconds', 'jumps high for 10 seconds'], point: ['score one more', 'scores one more'], tide: ['the sea comes 15 seconds sooner'], boom: ['something blows up there'],
};
export const RULES = 6, fits = (on, then) => !(then === 'boom' && WIDE.includes(on));
// "they get 50 health", after what happened.
export const does = (on, k) => (THEN[k].length < 2 ? THEN[k][0] : WIDE.includes(on) ? `everybody ${THEN[k][1]}` : `they ${THEN[k][0]}`);

// A name is one word from each of these.
export const WORDS = [
  ['Bouncy', 'Deep', 'Foggy', 'Frozen', 'Giant', 'Golden', 'Grumpy', 'Lucky', 'Mega', 'Midnight', 'Moon', 'Neon', 'Rainbow', 'Royal', 'Salty', 'Silent', 'Slippery', 'Sneaky', 'Sparkly', 'Stormy', 'Sunken', 'Tiny', 'Turbo', 'Wild'],
  ['Anchor', 'Barnacle', 'Bubble', 'Chest', 'Crab', 'Dredger', 'Flipper', 'Harpoon', 'Jellyfish', 'Kelp', 'Knife', 'Lighthouse', 'Lobster', 'Octopus', 'Pearl', 'Sandcastle', 'Seagull', 'Shark', 'Shipwreck', 'Sofa', 'Squid', 'Torpedo', 'Treasure', 'Whale'],
  ['Brawl', 'Chase', 'Club', 'Cup', 'Dash', 'Derby', 'Disco', 'Duel', 'Festival', 'Games', 'Hunt', 'Madness', 'Party', 'Race', 'Rush', 'Scramble', 'Showdown', 'Splash', 'Storm', 'Trouble'],
];
const words = (n) => WORDS.map((L, i) => (Array.isArray(n) && L.includes(n[i]) ? n[i] : L[0])), nameOf = (n) => n.join(' ');

const PLAIN = { ...Object.fromEntries(Object.entries(FIELDS).map(([k, f]) => [k, f.def])), guns: [...ARMS], when: [] };
// The gate for whatever is stored or shared: only settings we know, with values they can have. Where two of them would leave nobody a way to win, the goal comes first.
export function tidy(v) {
  const r = {}; for (const [k, f] of Object.entries(FIELDS)) r[k] = f.list.some(([x]) => x === v?.[k]) ? v[k] : f.def;
  r.guns = Array.isArray(v?.guns) ? ARMS.filter((id) => v.guns.includes(id)) : [...ARMS]; r.when = (Array.isArray(v?.when) ? v.when : []).filter((b) => b && Object.hasOwn(WHEN, b.on) && Object.hasOwn(THEN, b.then) && fits(b.on, b.then)).slice(0, RULES).map((b) => ({ on: b.on, then: b.then }));
  if (r.goal === 'boss' && !r.boss) r.boss = 1; if (r.goal === 'chests' && !r.loot) r.loot = 1; if (r.goal === 'stay' && !r.lives) r.lives = 3; return r;
}
export const STANDARD = tidy(PLAIN);
const counts = (r) => r.goal === 'reels' || r.goal === 'chests', timed = (r) => r.goal === 'most' || r.goal === 'stay';
// Which of the settings mean anything, given the others.
export const matters = (r, k) => (k === 'n' ? counts(r) : k === 'mins' ? timed(r) : true);
// Knives only: there is no gun to start with, to find or to be given.
export const blades = (r) => !r.gear && (!r.guns.length || !r.loot) && !r.when.some((b) => b.then === 'any' || b.then === 'next' || ARMS.includes(b.then));
// Seconds until it is over whatever happens, or 0 for when the sea sees to that.
export const limitOf = (r) => (timed(r) ? r.mins * 60 : r.goal === 'last' && r.sea && r.lives && r.theirs ? 0 : 600);

// ---- the ones that come with the game ----------------------------------------------------------------------
const own = (id, name, art, text, v = {}) => ({ id, name, art, text, by: '', rules: tidy({ ...PLAIN, ...v }) });
export const OFFICIAL = [
  own('dive', 'Last one dry', 'marlin', 'The one it all began with. The sea closes in, and one diver is left.'),
  own('race', 'First to ten', 'sprat', 'No waiting about. If you are reeled in, you are back in seconds.', { goal: 'reels', n: 10, divers: 12, lives: 0, gear: 'any', boss: 0, sea: 0.5 }),
  own('ladder', 'Gun ladder', 'grouper', 'Every rival you reel in swaps your gun for the next one.', { goal: 'reels', n: 12, divers: 12, lives: 0, loot: 0, ammo: 1, boss: 0, sea: 0, when: [{ on: 'start', then: 'next' }, { on: 'back', then: 'next' }, { on: 'reel', then: 'next' }] }),
  own('moon', 'Moon tide', 'longfin', 'One small step, and you are on top of the lighthouse.', { fall: 0.35, jump: 1.3 }),
  own('knives', 'Knives out', 'shucker', 'No guns anywhere. Fast feet, and a fast sea.', { guns: [], divers: 16, suit: 0, speed: 1.3, boss: 0, sea: 2 }),
  own('bangs', 'Big bangs', 'mako', 'Shotguns, torpedoes, and more of them than you can carry.', { guns: ['grouper', 'mako'], loot: 2, ammo: 1 }),
  own('rip', 'Rip current', 'wall', 'The sea is in a hurry. Everybody lands with a gun.', { gear: 'any', loot: 2, sea: 2 }),
  own('hunt', 'Dredger hunt', 'face*dredger', `Only you and ${BOSS.name}, who is twice as tough. Three lives.`, { goal: 'boss', divers: 2, team: 'solo', lives: 3, theirs: 1, boss: 2, loot: 2, sea: 0 }),
  own('chests', 'Treasure rush', 'charge', 'Chests fill up again. Open eight of them before anybody else.', { goal: 'chests', n: 8, divers: 12, lives: 0, boss: 0, sea: 0 }),
  own('siege', 'Hold out', 'big', 'Everybody is after you, and they keep coming. Three minutes.', { goal: 'stay', mins: 3, divers: 8, sides: 'you', lives: 3, theirs: 0, gear: 'any', boss: 0, sea: 0.5, when: [{ on: 'reel', then: 'heal' }] }),
];
export const officialOf = (id) => OFFICIAL.find((m) => m.id === id);

// ---- a mode that somebody made ----------------------------------------------------------------------------------
const KEY = /^[a-z0-9]{4,16}$/;
export const PICTURES = [...ARMS, 'shucker', ...Object.keys(ITEMS), 'face*dredger'];
// id: its own, for good. at: when it was last changed. open: shared with everybody. gone: thrown away, which has to be remembered so that another device does not bring it back.
export function made(v) {
  if (!v || typeof v !== 'object' || typeof v.id !== 'string' || !KEY.test(v.id)) return null; const at = Number.isFinite(v.at) && v.at > 0 ? Math.floor(v.at) : 0; if (v.gone === true) return { id: v.id, at, gone: true };
  return { id: v.id, at, name: words(v.name), art: PICTURES.includes(v.art) ? v.art : PICTURES[0], open: v.open === true, rules: tidy(v.rules) };
}
export const MINE = 12, SHARED = 6, newId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (n) => (n % 36).toString(36)).join('');
// A list of them, the newer copy of each, and no more than there is room for. Of the ones thrown away only so many are remembered.
export function pile(...lists) {
  const by = new Map(); for (const v of lists.flat()) { const m = made(v); if (m && !(by.get(m.id)?.at >= m.at)) by.set(m.id, m); } const L = [...by.values()].sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : 1));
  return [...L.filter((m) => m.gone).slice(-40), ...L.filter((m) => !m.gone).slice(-MINE)];
}
// Ready to be shown and played, like the official ones. by: whose it is.
export const asMode = (m, by = 'you', name = '') => ({ id: `${by}:${m.id}`, key: m.id, name: nameOf(m.name), art: m.art, text: '', by, who: name, open: m.open, rules: m.rules });

// ---- in words -------------------------------------------------------------------------------------------------------
const mins = (n) => `${n} minutes`, whom = (r) => (r.divers === 2 ? (r.boss ? `Only you and ${BOSS.name}` : 'You and one rival') : `${r.divers} divers`);
export const aim = (r) => ({ last: 'Be the last one in', reels: `First to reel in ${r.n}`, most: `Reel in the most in ${mins(r.mins)}`, chests: `First to open ${r.n} chests`, boss: `Beat ${BOSS.name}`, stay: `Stay in for ${mins(r.mins)}` })[r.goal];
// What sets this mode apart, a sentence each. The goal and who is there always come first.
export function lines(r) {
  const S = STANDARD, off = (k) => r[k] !== S[k], pick = (k, m) => (off(k) && m[r[k]] ? [m[r[k]]] : []), no = ARMS.filter((id) => !r.guns.includes(id)), found = r.loot && r.guns.length < ARMS.length;
  return [aim(r), whom(r),
    ...(r.divers === 2 ? [] : pick('team', { solo: 'Everybody dives alone', crew: 'You dive with a crew' })), ...pick('sides', { you: 'All of them are against you' }),
    ...(r.lives ? (r.lives > 1 ? [`You have ${r.lives} lives`] : []) : ['You always come back']), ...(r.theirs === 'same' || r.theirs === r.lives ? [] : r.divers === 2 && r.boss ? [] : [r.theirs ? (r.theirs > 1 ? `Rivals have ${r.theirs} lives` : 'Rivals have one life') : 'Rivals always come back']),
    ...pick('boss', { 0: `${BOSS.name} stays away`, 2: `${BOSS.name} is twice as tough` }), ...(off('hp') ? [`${r.hp} health`] : []), ...pick('suit', { 0: 'No shield at the start', 100: 'A full shield at the start' }),
    ...pick('hurt', { 0.5: 'Hits are half as hard', 2: 'Hits are twice as hard', 9: 'One hit is enough' }), ...pick('speed', { 0.8: 'Everybody is slow', 1.3: 'Everybody runs fast', 1.6: 'Everybody runs very fast' }),
    ...pick('jump', { 1.3: 'High jumps', 1.6: 'Very high jumps' }), ...pick('fall', { 0.6: 'Low gravity', 0.35: 'Moon gravity' }),
    ...(blades(r) ? ['Knives only'] : [...(off('gear') ? [`Everybody starts with ${r.gear === 'any' ? 'a gun' : a(GUNS[r.gear].name)}`] : []), ...(found ? [!r.guns.length ? 'No guns to find' : no.length < r.guns.length ? `No ${and(no.map(many))}` : `Only ${and(r.guns.map(many))} to find`] : [])]),
    ...pick('loot', { 0: 'Nothing to find', 2: 'Plenty to find' }), ...(blades(r) ? [] : pick('ammo', { 1: 'Ammo never runs out' })), ...pick('sea', { 0: 'The sea stays back', 0.5: 'The sea takes its time', 2: 'The sea is twice as fast' }),
    ...r.when.map((b) => `When ${WHEN[b.on]}, ${does(b.on, b.then)}`)];
}
