// Seasons: three months each, by the calendar on your own clock, four themes taking turns.
// Every dive earns points, points reach levels, and each level is a prize. Nothing is ever for sale.
// Pure rules and colours. Nothing here draws, saves or looks at the page.

// The colours of the sky, the haze, the sea and the sun, as the shaders take them.
export const DAY = { low: '.80,.86,.84', mid: '.30,.57,.78', top: '.075,.235,.50', glow: '1.,.78,.5', haze: '.56,.68,.72', warm: '.55,.38,.20', deep: '.007,.050,.066', near: '.075,.300,.275', thru: '.13,.46,.35', lift: '.03,.10,.085', shade: '.45,.53,.60', cloud: '1.10,1.03,.94', disc: '22.,16.,10.', ground: '.40,.31,.235', sun: 0xffe6c0, power: 5.6, amb: 1, cover: '.50,.72', foam: 1 };

// adj: how its things are named. turns: what happens to a gun in this finish. move, knife: the two that are its own.
const theme = (id, name, adj, turns, wake, knife, move, what, light) => ({ id, name, adj, turns, wake, knife, move, what, light: { ...DAY, ...light }, prizes: [`${id}-wake`, `${id}-minnow`, `${id}-sprat`, move, `${id}-bell`, `${id}-grouper`, `${id}-marlin`, knife, `${id}-longfin`, `${id}-suit`] });
export const THEMES = [
  theme('frost', 'Cold Current', 'Frost', 'turns to ice', 'Snow wake', 'icicle', 'shiver', 'Winter has come down to the seabed. There is frost on the wrecks and snow in the air.',
    { low: '.85,.90,.92', mid: '.44,.63,.80', top: '.105,.255,.50', glow: '1.,.84,.66', haze: '.64,.74,.80', warm: '.46,.36,.25', deep: '.006,.042,.072', near: '.085,.285,.325', thru: '.15,.44,.42', lift: '.035,.10,.11', shade: '.50,.57,.65', cloud: '1.08,1.05,1.0', ground: '.42,.38,.35', sun: 0xfff0da, power: 5.3, cover: '.41,.66' }),
  theme('bloom', 'Coral Bloom', 'Coral', 'turns to coral', 'Petal wake', 'branch', 'anemone', 'The reef is in flower. Everything that can grow is growing, and most of it is pink.',
    { low: '.96,.82,.74', mid: '.55,.62,.82', top: '.13,.24,.52', glow: '1.,.70,.52', haze: '.72,.66,.68', warm: '.56,.34,.24', deep: '.012,.046,.066', near: '.110,.290,.275', thru: '.26,.44,.34', shade: '.58,.52,.60', cloud: '1.14,1.0,.94', ground: '.44,.31,.26', sun: 0xffe0c4 }),
  theme('lagoon', 'Lagoon Light', 'Lagoon', 'turns lagoon blue', 'Bubble wake', 'breaker', 'float', 'Warm, clear and very blue. The sand is almost white and the light goes all the way down.',
    { low: '.82,.93,.95', mid: '.20,.58,.90', top: '.030,.245,.64', glow: '1.,.84,.54', haze: '.58,.77,.83', warm: '.50,.36,.16', deep: '.004,.090,.115', near: '.060,.440,.430', thru: '.16,.60,.44', lift: '.03,.15,.13', shade: '.56,.68,.72', cloud: '1.16,1.10,1.0', ground: '.52,.44,.33', sun: 0xffecc4, power: 6, cover: '.54,.76' }),
  theme('lantern', 'Lantern Night', 'Lantern', 'glows in the dark', 'Glow wake', 'lure', 'moonrise', 'The sun is nearly gone, and everything that lives down here has put its lights on.',
    { low: '.90,.50,.34', mid: '.33,.30,.56', top: '.045,.065,.23', glow: '1.,.52,.28', haze: '.35,.32,.48', warm: '.72,.32,.12', deep: '.006,.018,.056', near: '.060,.130,.235', thru: '.20,.24,.40', lift: '.03,.05,.12', shade: '.26,.22,.36', cloud: '1.0,.62,.48', disc: '22.,11.,5.', ground: '.20,.17,.21', sun: 0xffbe98, power: 3.7, amb: 0.95, foam: 0.72 }),
];

const FIRST = 2026 * 12 + 11;                            // December 2026, counted in months: where season 1 starts
export const seasonAt = (d = new Date()) => Math.max(1, Math.floor((d.getFullYear() * 12 + d.getMonth() - FIRST) / 3) + 1);
export const themeOf = (n) => THEMES[(n - 1) % THEMES.length];
// Days still to go, today included. Whole days on the calendar, so clocks going forward or back do not matter.
export function daysLeft(d = new Date()) { const m = FIRST + seasonAt(d) * 3; return Math.max(1, Math.min(92, Math.round((Date.UTC(Math.floor(m / 12), m % 12, 1) - Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5))); }

// Points that reach each level. After the last one there is a pearl for every further PEARL points.
export const LEVELS = [40, 100, 180, 280, 400, 550, 730, 950, 1210, 1510], PEARL = 200;
const LAST = LEVELS[LEVELS.length - 1];
export const levelOf = (p) => LEVELS.filter((n) => n <= p).length;
export const pearlsAt = (p) => Math.max(0, Math.floor((p - LAST) / PEARL));
// From one level to the next: how far along, and how far to go.
export function stretch(p) { const l = levelOf(p), a = l < LEVELS.length ? LEVELS[l - 1] || 0 : LAST + pearlsAt(p) * PEARL, b = LEVELS[l] ?? a + PEARL; return { level: l, from: a, to: b, k: (p - a) / (b - a), left: b - p }; }

export const POINTS = { dive: 10, outlast: 1, reel: 5, win: 40, day: 30 };
export const earned = ({ won, outlasted = 0, reeled = 0 }) => POINTS.dive + outlasted * POINTS.outlast + reeled * POINTS.reel + (won ? POINTS.win : 0);
