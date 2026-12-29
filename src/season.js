// Seasons: a new one every month, by the calendar on your own clock, eight themes taking turns.
// Every dive earns points, points reach levels, and every level of the Diver Pass is a prize.
// Pure rules and colours. Nothing here draws, saves or looks at the page.

// The colours of the sky, the haze, the sea and the sun, as the shaders take them.
export const DAY = { low: '.80,.86,.84', mid: '.30,.57,.78', top: '.075,.235,.50', glow: '1.,.78,.5', haze: '.56,.68,.72', warm: '.55,.38,.20', deep: '.007,.050,.066', near: '.075,.300,.275', thru: '.13,.46,.35', lift: '.03,.10,.085', shade: '.45,.53,.60', cloud: '1.10,1.03,.94', disc: '22.,16.,10.', ground: '.40,.31,.235', sun: 0xffe6c0, power: 5.6, amb: 1, cover: '.50,.72', foam: 1 };

// adj: how its things are named. turns: what happens to a gun in this finish. move, knife: the two that are its own. diver: who comes with it.
const theme = (id, name, adj, turns, wake, knife, move, diver, what, light) => ({ id, name, adj, turns, wake, knife, move, diver, what, light: { ...DAY, ...light }, prizes: [`${id}-wake`, `${id}-minnow`, `${id}-sprat`, move, `${id}-bell`, `${id}-grouper`, `${id}-marlin`, knife, `${id}-longfin`, `${id}-suit`] });
export const THEMES = [
  theme('frost', 'Cold Current', 'Frost', 'turns to ice', 'Snow wake', 'icicle', 'shiver', 'tollan', 'Winter has come down to the seabed. There is frost on the wrecks and snow in the air.',
    { low: '.85,.90,.92', mid: '.44,.63,.80', top: '.105,.255,.50', glow: '1.,.84,.66', haze: '.64,.74,.80', warm: '.46,.36,.25', deep: '.006,.042,.072', near: '.085,.285,.325', thru: '.15,.44,.42', lift: '.035,.10,.11', shade: '.50,.57,.65', cloud: '1.08,1.05,1.0', ground: '.42,.38,.35', sun: 0xfff0da, power: 5.3, cover: '.41,.66' }),
  theme('taffy', 'Taffy Tide', 'Taffy', 'turns to candy', 'Sprinkle wake', 'cane', 'sugar', 'pickle', 'The whole seabed tastes of sugar. There is icing on the rocks and there are sprinkles in the sand.',
    { low: '1.,.83,.80', mid: '.70,.62,.93', top: '.23,.36,.80', glow: '1.,.80,.62', haze: '.82,.70,.80', warm: '.56,.36,.32', deep: '.018,.066,.100', near: '.095,.400,.420', thru: '.34,.60,.50', lift: '.05,.13,.14', shade: '.74,.60,.80', cloud: '1.20,1.02,1.08', ground: '.54,.41,.42', sun: 0xffe4d4, power: 5.4, cover: '.44,.64' }),
  theme('thunder', 'Thunder Swell', 'Thunder', 'crackles with lightning', 'Spark wake', 'bolt', 'thunderclap', 'sprocket', 'The storm came in with the tide and has not left. There is rain on everything and light in the clouds.',
    { low: '.60,.68,.66', mid: '.25,.34,.40', top: '.065,.105,.165', glow: '.96,.88,.66', haze: '.40,.49,.52', warm: '.32,.27,.15', deep: '.004,.026,.036', near: '.050,.190,.200', thru: '.10,.32,.30', lift: '.02,.06,.065', shade: '.16,.20,.25', cloud: '.72,.77,.78', disc: '9.,7.,5.', ground: '.24,.22,.20', sun: 0xe8eeea, power: 3.7, amb: 1.05, cover: '.28,.52', foam: 1.12 }),
  theme('bloom', 'Coral Bloom', 'Coral', 'turns to coral', 'Petal wake', 'branch', 'anemone', 'moss', 'The reef is in flower. Everything that can grow is growing, and most of it is pink.',
    { low: '.96,.82,.74', mid: '.55,.62,.82', top: '.13,.24,.52', glow: '1.,.70,.52', haze: '.72,.66,.68', warm: '.56,.34,.24', deep: '.012,.046,.066', near: '.110,.290,.275', thru: '.26,.44,.34', shade: '.58,.52,.60', cloud: '1.14,1.0,.94', ground: '.44,.31,.26', sun: 0xffe0c4 }),
  theme('starfall', 'Starfall Shoal', 'Starfall', 'fills with stars', 'Star wake', 'comet', 'starjump', 'quill', 'The stars have started coming down. Most of them land quite gently.',
    { low: '.98,.74,.70', mid: '.34,.45,.80', top: '.030,.062,.27', glow: '1.,.86,.66', haze: '.48,.53,.74', warm: '.46,.34,.30', deep: '.005,.028,.082', near: '.070,.220,.400', thru: '.22,.38,.56', lift: '.03,.07,.16', shade: '.38,.40,.66', cloud: '.98,.86,.94', disc: '15.,12.,9.', ground: '.30,.28,.36', sun: 0xfff0de, power: 4.3, amb: 1.03, cover: '.56,.78', foam: 0.95 }),
  theme('lagoon', 'Lagoon Light', 'Lagoon', 'turns lagoon blue', 'Bubble wake', 'breaker', 'float', 'marlow', 'Warm, clear and very blue. The sand is almost white and the light goes all the way down.',
    { low: '.82,.93,.95', mid: '.20,.58,.90', top: '.030,.245,.64', glow: '1.,.84,.54', haze: '.58,.77,.83', warm: '.50,.36,.16', deep: '.004,.090,.115', near: '.060,.440,.430', thru: '.16,.60,.44', lift: '.03,.15,.13', shade: '.56,.68,.72', cloud: '1.16,1.10,1.0', ground: '.52,.44,.33', sun: 0xffecc4, power: 6, cover: '.54,.76' }),
  theme('ember', 'Ember Vents', 'Ember', 'turns to lava', 'Ember wake', 'obsidian', 'hotfoot', 'cobble', 'Something under the seabed has woken up. The sand has gone dark and the cracks are glowing.',
    { low: '1.,.54,.28', mid: '.44,.26,.26', top: '.090,.055,.085', glow: '1.,.50,.20', haze: '.42,.28,.25', warm: '.80,.30,.08', deep: '.010,.020,.032', near: '.070,.130,.150', thru: '.30,.25,.18', lift: '.04,.05,.05', shade: '.20,.14,.14', cloud: '.84,.50,.36', disc: '26.,10.,3.', ground: '.20,.15,.135', sun: 0xffbd90, power: 4.6, amb: 0.96, cover: '.40,.64', foam: 0.85 }),
  theme('lantern', 'Lantern Night', 'Lantern', 'glows in the dark', 'Glow wake', 'lure', 'moonrise', 'hob', 'The sun is nearly gone, and everything that lives down here has put its lights on.',
    { low: '.90,.50,.34', mid: '.33,.30,.56', top: '.045,.065,.23', glow: '1.,.52,.28', haze: '.35,.32,.48', warm: '.72,.32,.12', deep: '.006,.018,.056', near: '.060,.130,.235', thru: '.20,.24,.40', lift: '.03,.05,.12', shade: '.26,.22,.36', cloud: '1.0,.62,.48', disc: '22.,11.,5.', ground: '.20,.17,.21', sun: 0xffbe98, power: 3.7, amb: 0.95, foam: 0.72 }),
];

// Season 1 has two months, December 2026 and January 2027. After that a new one begins on the first of every month.
const FIRST = 2026 * 12 + 11, begins = (n) => FIRST + (n > 1 ? n : 0), MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const seasonAt = (d = new Date()) => Math.max(1, d.getFullYear() * 12 + d.getMonth() - FIRST);
export const themeOf = (n) => THEMES[(n - 1) % THEMES.length];
// Days still to go, today included. Whole days on the calendar, so clocks going forward or back do not matter.
export function daysLeft(d = new Date()) { const m = begins(seasonAt(d) + 1); return Math.max(1, Math.min(62, Math.round((Date.UTC(Math.floor(m / 12), m % 12, 1) - Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5))); }
// The season in which a theme has its next turn, counting season n itself, and the month a season begins in.
export const turnOf = (theme, n) => n + ((THEMES.indexOf(theme) - n + 1) % THEMES.length + THEMES.length) % THEMES.length;
export const monthOf = (n) => MONTHS[begins(n) % 12];

// Points that reach each level. After the last one there is a pearl for every further PEARL points.
export const LEVELS = [40, 100, 180, 280, 400, 550, 730, 950, 1210, 1510], PEARL = 200;
const LAST = LEVELS[LEVELS.length - 1];
export const levelOf = (p) => LEVELS.filter((n) => n <= p).length;
export const pearlsAt = (p) => Math.max(0, Math.floor((p - LAST) / PEARL));
// From one level to the next: how far along, and how far to go.
export function stretch(p) { const l = levelOf(p), a = l < LEVELS.length ? LEVELS[l - 1] || 0 : LAST + pearlsAt(p) * PEARL, b = LEVELS[l] ?? a + PEARL; return { level: l, from: a, to: b, k: (p - a) / (b - a), left: b - p }; }

// The Diver Pass: which prize each level brings. It has one track, which is free, and everybody is on it.
// Another could run beside it: one more line here with its ten prizes for a theme, and Locker.tracks saying who is on it.
export const TRACKS = { free: { name: 'Free', prizes: (t) => t.prizes } };
// The prizes above one level, up to and including another, on the tracks somebody is on.
export const passed = (t, from, to, on = ['free']) => on.flatMap((k) => TRACKS[k].prizes(t).slice(from, to));

export const POINTS = { dive: 10, outlast: 1, reel: 5, win: 40, day: 30, challenge: 60 };
export const ENOUGH = 6;   // this many of a season's challenges bring its diver
export const earned = ({ won, outlasted = 0, reeled = 0 }) => POINTS.dive + outlasted * POINTS.outlast + reeled * POINTS.reel + (won ? POINTS.win : 0);
