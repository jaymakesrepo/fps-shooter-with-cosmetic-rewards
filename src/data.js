// Numbers and names that define a match. No code lives here.
import { ENOUGH, THEMES } from './season.js';

export const GUNS = {
  minnow: { name: 'Minnow', kind: 'Pistol', ammo: 'light', dmg: 24, head: 1.8, rate: 6.5, mag: 14, reload: 1.3, hip: 0.9, ads: 0.22, bloom: 0.34, auto: false, kick: 1.15, side: 0.3, near: 26, far: 62, low: 0.55, zoom: 1.18, adsT: 0.13, move: 1.0, range: [6, 24], price: 1 },
  sprat: { name: 'Sprat', kind: 'SMG', ammo: 'light', dmg: 14, head: 1.6, rate: 13, mag: 32, reload: 1.9, hip: 2.1, ads: 1.05, bloom: 0.16, auto: true, kick: 0.42, side: 0.34, near: 16, far: 42, low: 0.5, zoom: 1.16, adsT: 0.14, move: 1.0, range: [4, 18], price: 2 },
  marlin: { name: 'Marlin', kind: 'Rifle', ammo: 'heavy', dmg: 28, head: 1.7, rate: 6.2, mag: 30, reload: 2.2, hip: 1.35, ads: 0.24, bloom: 0.2, auto: true, kick: 0.78, side: 0.26, near: 48, far: 110, low: 0.62, zoom: 1.45, adsT: 0.19, move: 0.96, range: [12, 48], price: 3 },
  grouper: { name: 'Grouper', kind: 'Shotgun', ammo: 'shells', dmg: 9, pellets: 10, head: 1.35, rate: 1.1, mag: 6, reload: 0.5, single: true, hip: 4.3, ads: 3.4, bloom: 0, auto: false, kick: 4.6, side: 0.8, near: 9, far: 26, low: 0.22, zoom: 1.12, adsT: 0.18, move: 0.96, range: [2, 10], price: 2 },
  longfin: { name: 'Longfin', kind: 'Sniper', ammo: 'bolts', dmg: 95, head: 2.2, rate: 0.75, mag: 5, reload: 2.6, hip: 5, ads: 0.0, bloom: 0, auto: false, kick: 5.2, side: 0.9, near: 300, far: 400, low: 1, zoom: 4, scope: true, adsT: 0.28, move: 0.9, range: [30, 90], price: 3 },
  // Fires a torpedo, which swims straight on and blows up on whatever it meets. swim: metres a second. r: how far the blast reaches. wall: what it does to a breakwater.
  mako: { name: 'Mako', kind: 'Torpedo launcher', ammo: 'torps', dmg: 88, head: 1, rate: 0.9, mag: 1, reload: 2.5, hip: 0.7, ads: 0.1, bloom: 0, auto: false, kick: 5.6, side: 1.1, near: 300, far: 90, low: 1, zoom: 1.3, adsT: 0.24, move: 0.88, range: [9, 42], price: 4, swim: 34, r: 5.2, wall: 380 },
};
// ARMS: every gun there is. GUN_IDS: those that come in finishes to win. The launcher is only ever found on the sand.
export const ARMS = Object.keys(GUNS), GUN_IDS = ARMS.filter((g) => !GUNS[g].swim);
export const KNIFE = { plain: 'shucker', name: 'Shucker', dmg: 45, back: 1.6, reach: 2.1, rate: 2.1 };

// Loot grades, flown as signal flags: white, blue, red, yellow.
export const TIERS = [
  { name: 'Salvage', color: '#f2efe4', hex: 0xf2efe4, mul: 1.0, reload: 1.0 },
  { name: 'Shipshape', color: '#3f8cff', hex: 0x2f7bff, mul: 1.08, reload: 0.95 },
  { name: "Captain's", color: '#ff4a4f', hex: 0xff3038, mul: 1.16, reload: 0.9 },
  { name: 'Relic', color: '#ffc800', hex: 0xffc800, mul: 1.25, reload: 0.8 },
];

export const AMMO = {
  light: { name: 'Light rounds', tin: 30, max: 180, start: 0 },
  heavy: { name: 'Heavy rounds', tin: 30, max: 150, start: 0 },
  shells: { name: 'Shells', tin: 6, max: 30, start: 0 },
  bolts: { name: 'Bolts', tin: 5, max: 20, start: 0 },
  torps: { name: 'Torpedoes', tin: 2, max: 8, start: 0 },
};
export const AMMO_IDS = Object.keys(AMMO);

// Everything you can carry besides guns. 'heal' goes to health and 'suit' to the shield, after 'time' seconds. max: how many fit in one place.
export const ITEMS = {
  small: { name: 'Small shield', what: '+25 shield', max: 6, time: 1.6, suit: 25 },
  big: { name: 'Big shield', what: '+50 shield', max: 3, time: 3.0, suit: 50 },
  wrap: { name: 'Kelp wrap', what: '+40 health', max: 5, time: 2.4, heal: 40 },
  med: { name: 'Med kit', what: 'Full health', max: 3, time: 5.0, heal: 100 },
  charge: { name: 'Depth charge', what: 'Thrown', max: 4 },
  wall: { name: 'Breakwater', what: 'Cover', max: 5 },
};
export const ITEM_IDS = Object.keys(ITEMS), HEALS = ITEM_IDS.filter((k) => ITEMS[k].time);
// The bag has ten places. The knife never leaves place 0. Guns go in from place 1, and each kind of item has a place it goes to if it can,
// so that it is always under the same key. guns: how many you pick up just by walking over them; beyond that you have to ask.
// order: the places as they are on screen, from left to right, under the keys 1 to 9 and then 0.
export const BAG = { size: 10, guns: 3, home: { small: 4, big: 5, wrap: 6, med: 7, charge: 8, wall: 9 }, start: { small: 1, med: 1, wall: 1 }, order: [1, 2, 3, 0, 4, 5, 6, 7, 8, 9] };
export const CHARGE = { dmg: 95, r: 6.2, fuse: 1.9, speed: 19, wall: 260 };
export const WALL = { w: 3.2, h: 2.15, d: 0.34, hp: 250, rise: 0.32 };

// The sea comes in five steps: wait, then close to the next radius.
export const TIDE = [
  { hold: 45, close: 35, r: 92, dps: 3 },
  { hold: 30, close: 30, r: 56, dps: 5 },
  { hold: 25, close: 25, r: 32, dps: 8 },
  { hold: 20, close: 22, r: 15, dps: 12 },
  { hold: 12, close: 25, r: 0.1, dps: 18 },
];

// Whether the sea, once it is where s says, leaves this place dry.
export const spared = (p, s) => Math.hypot(p.x - s.x, p.z - s.z) < s.r - 3;

export const PLAYERS = 20;

// Diving with a crew: five crews of four, each under its own signal flag. The first is yours, in your colours.
// help: seconds to get somebody back on their feet, and up: the health they get up with. air: how many seconds they
// last on the ground without help, less each time. reach: how close you have to be to help.
// guard: how much of the damage your crewmates take while you are the one on the ground, so that they can get to you.
export const CREW = { size: 4, names: ['Alfa', 'Bravo', 'Charlie', 'Delta', 'Echo'], suits: [19, 0, 5, 2, 3], help: 4, up: 40, guard: 0.45, air: [45, 30, 18], reach: 2.5 };
// One rival in every dive is the boss: bigger, tougher (see SKILL), and waiting at one of the named places with the best guns there are.
// big: how much bigger than anybody else. rest: seconds it takes between bursts, which is when to shoot back. keep: how far from that place the boss will go for something, and sees: from how far off a fight starts.
export const BOSS = { name: 'The Dredger', skin: 'dredger', big: 1.16, keep: 20, sees: 30, rest: [1.1, 1.8], guns: [['mako', 3], ['marlin', 2]], ammo: { torps: 7, heavy: 120 }, items: { big: 2, med: 1, charge: 2, wall: 2 } };
export const NAMES = ['Barnaby', 'Old Kettle', 'Pickle', 'Mrs. Tansy', 'Dogfish', 'Wick', 'Moss', 'Juno Reef', 'Tollan', 'Bosun Bea', 'Captain Nim', 'Eel', 'Salt', 'Cobble', 'Marlow', 'Sprocket', 'Ferris', 'Oona', 'Quill', 'Hob'];

// Suit and helmet colours for the other divers (linear light).
export const SUITS = [
  [0x1c4f8a, 0xe8dfc8], [0x8f2a1e, 0xe0b040], [0x2c6b4a, 0xd8d2c0], [0x5a3a7a, 0xe08a30], [0x9a5a1c, 0x2a5a66], [0x2a2e36, 0xc23a2a], [0x1f7a80, 0xe6c050],
  [0xa03a5a, 0xe8e0d0], [0x6a6a30, 0x9a3020], [0x3a5aa8, 0xd05030], [0x7a4a30, 0x60a090], [0x305a30, 0xe0a0a8], [0x8a7a5a, 0x203a6a], [0x602028, 0x8ab0b8], [0x2a7a5a, 0xe8c8a0],
  [0x484848, 0xe8b030], [0x9a6a20, 0xe8e4d8], [0x204a5a, 0xe07050], [0x704060, 0xc0d0a0],
];
export const YOU = [0xd98a16, 0xece4d0];

// What you can keep. Winning a dive earns one of WON, the daily challenge earns the next of BONUS, and SEASONAL comes with the seasons:
// ten levels of the Diver Pass, and a diver for the challenges. 'of' is what it goes on: a weapon, your bell, your suit, what you do
// when you win, or the wake behind your bell. One of each at a time. A diver is somebody to play as.
const kind = (of, name, finish) => ({ name, of, model: of, finish }), knife = (name, model, season) => ({ name, of: 'knife', model, season });
export const PRIZE = {
  rainbow: knife('Rainbow knife', 'rainbow'), gilt: knife('Gold knife', 'gilt'), cutlass: knife('Pearl cutlass', 'cutlass'),
  ...Object.fromEntries(GUN_IDS.flatMap((g) => [[g, kind(g, `Gold ${GUNS[g].name}`, 'gold')], [`rainbow-${g}`, kind(g, `Rainbow ${GUNS[g].name}`, 'rainbow')]])),
  ...Object.fromEntries(['Gold', 'Rainbow'].flatMap((n) => ['bell', 'suit'].map((of) => [`${n.toLowerCase()}-${of}`, kind(of, `${n} ${of}`, n.toLowerCase())]))),
  corkscrew: kind('move', 'Corkscrew', 'corkscrew'), backflip: kind('move', 'Backflip', 'backflip'), hornpipe: kind('move', 'Hornpipe', 'hornpipe'),
  pearl: { name: 'Pearl', of: 'pearl', model: 'pearl' },
};
const OWN = { icicle: 'Icicle', cane: 'Candy twist', bolt: 'Bolt', branch: 'Coral branch', comet: 'Comet', breaker: 'Breaker', obsidian: 'Obsidian', lure: 'Lure', shiver: 'Cold feet', sugar: 'Sugar rush', thunderclap: 'Thunderclap', anemone: 'Anemone', starjump: 'Star jumps', float: 'Float', hotfoot: 'Hot feet', moonrise: 'Moonrise' };
// The season divers: their name, and what is known about them.
const GUESTS = {
  tollan: ['Tollan', 'Came to look at the ice nine years ago. Still looking.'],
  pickle: ['Pickle', 'Runs the sweet shop. Also its best customer.'],
  sprocket: ['Sprocket', 'Built a machine to catch lightning. So far it has caught Sprocket.'],
  moss: ['Moss', 'Gardens the reef. Lately the reef has been gardening back.'],
  quill: ['Quill', 'Is drawing a map of the stars. Goes through a lot of paper.'],
  marlow: ['Marlow', 'Waiting for the right wave. Is standing on a seabed.'],
  cobble: ['Cobble', 'Was a rock until quite recently. Warm to the touch.'],
  hob: ['Hob', 'Carries every light that anybody ever lost.'],
};
for (const { id, adj, wake, knife: k, move, diver } of THEMES) Object.assign(PRIZE, Object.fromEntries([...GUN_IDS, 'bell', 'suit'].map((of) => [`${id}-${of}`, { ...kind(of, `${adj} ${GUNS[of]?.name || of}`, id), season: id }])), { [`${id}-wake`]: { ...kind('wake', wake, id), season: id }, [k]: knife(OWN[k], k, id), [move]: { ...kind('move', OWN[move], move), season: id }, [diver]: { name: GUESTS[diver][0], of: 'diver', model: diver, season: id } });
export const WON = ['rainbow', ...GUN_IDS, 'gold-bell', 'corkscrew', 'cutlass', 'rainbow-bell', 'backflip', 'gold-suit', 'hornpipe', 'rainbow-suit'], BONUS = ['gilt', ...GUN_IDS.map((g) => `rainbow-${g}`)], SEASONAL = THEMES.flatMap((t) => [...t.prizes, t.diver]);

// ---- the shop ----
// What coins buy (see coins.js), what comes with Couch+ and is yours for good, and the emotes everybody has.
// An emote is something your diver does whenever you like. price: in coins, on an ordinary day.
const emote = (id, name, what, price) => { PRIZE[id] = { ...kind('emote', name, id), what, ...(price && { price }) }; return id; };
// A finish for every gun, the bell and the suit.
const DEAR = { bell: 250, suit: 300 }, lot = (id, adj, sold) => [...GUN_IDS, 'bell', 'suit'].map((of) => { const p = `${id}-${of}`; PRIZE[p] = { ...kind(of, `${adj} ${GUNS[of]?.name || of}`, id), ...(sold && { price: DEAR[of] || 200 }) }; return p; });
const trail = (id, name, price) => { const p = `${id}-wake`; PRIZE[p] = { ...kind('wake', name, id), ...(price && { price }) }; return p; }, blade = (id, name, price) => { PRIZE[id] = { ...knife(name, id), ...(price && { price }) }; return id; };
export const FREE = [emote('ahoy', 'Ahoy', 'Hello, from a safe distance.'), emote('ayeaye', 'Aye aye', 'For orders, and for looking as if you heard them.'), emote('hooray', 'Hooray', 'Three cheers. You do all three.')];
const EMOTES = [
  emote('crabwalk', 'Crab walk', 'Sideways is forwards, if you are a crab.', 150), emote('dryswim', 'Dry swim', 'The sea has gone. Nobody told your arms.', 150), emote('basssolo', 'Bass solo', 'It is a fish joke.', 250),
  emote('lighthouse', 'Lighthouse', 'Nobody runs aground near you.', 100), emote('freshcatch', 'Fresh catch', 'Out of the water, and not happy about it.', 250), emote('clockwork', 'Clockwork', 'Somebody has wound you up.', 200),
  emote('rowboat', 'Row your boat', 'There is no boat. The blisters are real.', 200), emote('backwash', 'Backwash', 'You walk forwards. You go backwards.', 300), emote('bigdrum', 'Big drum', 'You bring the beat. The drum is on its way.', 150),
  emote('headstand', 'Headstand', 'The seabed is up there now.', 200), emote('tugofwar', 'Tug of war', 'Against nobody. It is still close.', 150), emote('whirlpool', 'Whirlpool', 'Round and round and down the plughole.', 250),
  emote('cartwheel', 'Cartwheels', 'One that way, and one back.', 200), emote('bellylaugh', 'Belly laugh', 'You will remember what was so funny later.', 100),
];
const LOTS = [lot('duck', 'Duckie', true), lot('neon', 'Neon', true), lot('nacre', 'Pearl', true), lot('galleon', 'Galleon', true)], guns = (L) => L.slice(0, GUN_IDS.length);
export const SHOP = [...EMOTES, ...LOTS.flatMap(guns), ...LOTS.map((L) => L[GUN_IDS.length + 1]), ...LOTS.map((L) => L[GUN_IDS.length]), blade('fishbone', 'Fishbone', 300), blade('paddle', 'Paddle', 200), trail('bunting', 'Bunting wake', 150), trail('ink', 'Ink wake', 150)];
PRIZE.snug = { name: 'Snug', of: 'diver', model: 'snug' };
export const COUCH = ['snug', emote('couchtime', 'Couch time', 'Feet up. The sea can wait.'), ...lot('sofa', 'Sofa').reverse(), blade('remote', 'Remote'), trail('popcorn', 'Popcorn wake')];

// EARNED is what diving has brought you, and what the wins board shows. ALL is everything there is to have.
export const EARNED = [...WON, ...BONUS, ...SEASONAL], ALL = [...EARNED, ...SHOP, ...COUCH, ...FREE], isDiver = (p) => PRIZE[p]?.of === 'diver', isEmote = (p) => PRIZE[p]?.of === 'emote';
// Your emote wheel has this many places. What you do when you win can go on it too.
export const RING = 8, spins = (p) => isEmote(p) || PRIZE[p]?.of === 'move';

// Suits by finish: cloth, gloves, flag. The helmet and the plates take the finish itself.
export const SUIT = { gold: [0x23262e, 0xb87a1c, 0xe0a82c], rainbow: [0xe9e5da, 0x8a34e0, 0xff58b4], frost: [0xc2d9e8, 0x2458a0, 0x86bfe8], taffy: [0xfbe9dc, 0xf0689a, 0x6fd0b8], thunder: [0x39424e, 0x1c222b, 0xffd23c], bloom: [0xf0d6c2, 0xd0405a, 0xf06a50], starfall: [0x1c2c66, 0xd89c2e, 0xf4c95c], lagoon: [0xf0e2c4, 0x0c8c94, 0x1ab4b0], ember: [0x2a2422, 0x8f2c14, 0xff7a26], lantern: [0x2a2450, 0x4a38a0, 0x3cc8e8],
  duck: [0xf2b90f, 0xf06a12, 0xffd12e], neon: [0x17141f, 0x0fb6d8, 0xff2ea6], nacre: [0xe9e0e6, 0xb58a9e, 0xf2c4d0], galleon: [0x6b4a33, 0x33221a, 0xb5322c], sofa: [0x2f5a46, 0x8a4a26, 0xe8c27a] };
export const suitOf = (skin) => (PRIZE[skin]?.of === 'suit' ? PRIZE[skin].finish : '');   // the finish of a suit, or '' for the octopuses and the brass

// The people: divers with a face, a body and clothes of their own (see cast.js). A rival who goes by one of these names looks like this too.
// by: what unlocks them. dives, wins, or days, which are daily challenges done, or season: that season's own challenges, or claude: being signed in. need: how many. The first two are free.
// small: how much smaller than a diver somebody looks. It is only looks: everybody is as easy to hit as everybody else.
export const PEOPLE = [
  { id: 'juno', name: 'Juno Reef', by: 'dives', need: 0, what: 'Grew up on the reef. Quicker in the water than out of it.' },
  { id: 'wick', name: 'Wick', by: 'dives', need: 0, what: 'Keeps the light. Has never once done his coat up.' },
  { id: 'dogfish', name: 'Dogfish', by: 'dives', need: 3, what: 'Bites. Mostly sandwiches.' },
  { id: 'tansy', name: 'Mrs. Tansy', by: 'days', need: 3, what: 'Knits. Has never missed.' },
  { id: 'bea', name: 'Bosun Bea', by: 'dives', need: 10, what: 'Can lift the boat. Has lifted the boat.' },
  { id: 'nim', name: 'Captain Nim', by: 'wins', need: 2, what: 'Has retired four times so far.' },
  { id: 'kettle', name: 'Old Kettle', by: 'dives', need: 20, what: 'Went down with a ship in 1911 and walked home.' },
  { id: 'oona', name: 'Oona', by: 'wins', need: 4, what: 'Nobody saw her arrive. Hums.' },
  { id: 'snug', name: 'Snug', by: 'couch', need: 1, what: 'Went to bed and woke up on the seabed. Has asked for five more minutes.' },
  { id: 'clawd', name: 'Clawd', by: 'claude', need: 1, small: 0.56, what: 'The little mascot of Claude Code, fan-made. Always lends a hand, despite having none.' },
  { id: 'spark', name: 'Spark', by: 'claude', need: 1, what: 'A sea star with twelve arms on its head and a bright idea on each.' },
  { id: 'prompt', name: 'Prompt', by: 'claude', need: 1, what: 'Half diver, half computer. Waiting for you to say something.' },
  ...THEMES.map((t) => ({ id: t.diver, name: GUESTS[t.diver][0], by: 'season', season: t.id, need: ENOUGH, what: GUESTS[t.diver][1] })),
];
// Diver skins, each for more wins than the last.
export const SKINS = [
  { id: '', name: 'Brass and canvas', need: 0, what: 'The suit you came in.' },
  { id: 'reef', name: 'Reef octopus', need: 1, what: 'Rust and cream, with eight arms that never quite settle.' },
  { id: 'ring', name: 'Blue ring', need: 3, what: 'The rings light up one after another. In the wild, that means back away.' },
  { id: 'flapjack', name: 'Flapjack', need: 5, what: 'Webbed from arm to arm, with ears that do nothing useful.' },
  { id: 'blanket', name: 'Blanket octopus', need: 8, what: 'Trails a cape the colours of oil on water.' },
  { id: 'kraken', name: 'Kraken', need: 12, what: 'Gold bands, lit suckers and a crown of spines.' },
];
export const personOf = (skin) => PEOPLE.find((p) => p.id === skin), isOcto = (skin) => !!skin && SKINS.some((k) => k.id === skin), skinOf = (skin) => personOf(skin) || SKINS.find((k) => k.id === skin);
// Can you meet them in a dive? Everybody but the divers of other seasons, and those who come with signing in or with Couch+, who are nobody but you.
export const about = (k, guest) => (k.by === 'season' ? k.id === guest : k.by !== 'claude' && k.by !== 'couch');
// How many more wins, dives or daily challenges it takes to wear one of these, for somebody who has done this many. A season's diver and the one from Couch+ are simply yours or not, and some need you signed in: a member.
export const toGo = (k, { wins, dives, days, owned = [], member = false }) => (k.by === 'claude' ? (member ? 0 : k.need) : k.by === 'season' || k.by === 'couch' ? (owned.includes(k.id) ? 0 : k.need) : Math.max(0, k.need - ({ dives, days }[k.by] ?? wins)));

// Measured over 60 solo matches each with a stand-in player: an ordinary one wins about 8 in 10 calm dives, 2 or 3 in 10 choppy ones and
// next to none in a gale; a beginner about 7 in 10 calm ones and 1 or 2 in 10 choppy ones. Leaving the boss alone costs nobody a win. 'open' and 'first' are the gentler first minute.
// boss: the health and the shield of the boss, four times what anybody else can have. On its own, and with full health and shield, an ordinary
// player needs about 17 seconds for it, and beats it every time on calm, about half the time on choppy and 1 time in 5 in a gale.
export const SKILL = {
  calm: { name: 'Calm', err: 2.2, react: 1.3, toYou: 0.36, onYou: 1, burst: 0.75, sight: 0.75, open: 0.5, first: 1, mercy: 9, boss: [400, 400] },
  choppy: { name: 'Choppy', err: 1.5, react: 0.85, toYou: 0.55, onYou: 2, burst: 1, sight: 0.95, open: 0.5, first: 1, mercy: 1.15, boss: [400, 400] },
  gale: { name: 'Gale', err: 1.1, react: 0.6, toYou: 0.7, onYou: 3, burst: 1.2, sight: 1.1, open: 0.85, first: 2, mercy: 0.95, boss: [400, 400] },
};
// Where you play, if you want it on the wins board. Dives have no server, so this changes nothing in them.
export const REGIONS = { nae: 'NA East', naw: 'NA West', sa: 'South America', eu: 'Europe', me: 'Middle East', af: 'Africa', as: 'Asia', oc: 'Oceania' }, regionOf = (x) => (typeof x === 'string' && Object.hasOwn(REGIONS, x) ? x : '');
// How your own crewmates fight, whatever the rivals are set to. mercy, here and above: how bold a diver must be to finish off somebody who is down.
export const MATE = { err: 1.5, react: 0.85, burst: 1, sight: 1, onYou: 9, first: 9, mercy: 1 };
export const RINGS = { seconds: [0, 60, 120, 180, 230, 270, 300], alive: [20, 16, 12, 7, 4, 2, 1], crews: [20, 19, 17, 13, 9, 5.5, 2.5] };
