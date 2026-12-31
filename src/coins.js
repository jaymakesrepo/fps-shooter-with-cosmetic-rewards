// Coins: what a dive brings, what things cost, and how long Couch+ lasts. Coins come from diving and from nowhere else.
// They are not for sale, and nothing they buy makes anybody stronger.
// Pure rules. Nothing here draws, saves or looks at the page.
import { GUN_IDS, PRIZE, SHOP } from './data.js';
import { rng } from './util.js';

export const PAY = { dive: 10, reel: 5, win: 60, day: 40, challenge: 30 };
export const wages = ({ won, reeled = 0 }) => PAY.dive + reeled * PAY.reel + (won ? PAY.win : 0);
// Whoever dived before there were coins has what those dives would have brought.
export const backPay = ({ dives, reeled, wins, days }) => dives * PAY.dive + reeled * PAY.reel + wins * PAY.win + days * PAY.day;

// Couch+: so many coins for so many days. It never goes on by itself: when the days are over, it is over.
export const PLUS = { price: 1000, days: 30 };
const DAY = 864e5, TIME = /^couch@(\d{13})$/;

// What has been paid for, { thing: coins }. Each time of Couch+ is a line of its own, named after the moment it was bought.
export const receipts = (got) => Object.fromEntries(Object.entries(got && typeof got === 'object' && !Array.isArray(got) ? got : {}).filter(([k, n]) => (SHOP.includes(k) || TIME.test(k)) && Number.isInteger(n) && n >= 0 && n <= 1e5).sort(([a], [b]) => (a < b ? -1 : 1)));
export const spent = (got) => Object.values(got).reduce((a, b) => a + b, 0);
// Paid for here and somewhere else as well: once is enough, and the lower price is the one that counts.
export function pooled(a, b) { const all = { ...b }; for (const k in a) all[k] = k in b ? Math.min(a[k], b[k]) : a[k]; return receipts(all); }
// The moment Couch+ runs out, or 0 if there has never been any. Bought again while it lasts, it lasts that much longer.
export const until = (got) => Object.keys(got).map((k) => +(TIME.exec(k)?.[1] || 0)).filter(Boolean).sort((a, b) => a - b).reduce((end, t) => Math.max(end, t) + PLUS.days * DAY, 0);

// Four things a day for less: an emote, a gun, something else to wear or ride in, and one more. The same for everybody, picked by the date on your own clock.
export function deals(day) {
  const [y, m, d] = day.split('-').map(Number), r = rng(y * 372 + m * 31 + d), of = (f) => SHOP.filter((p) => f(PRIZE[p].of)), L = [r.pick(of((k) => k === 'emote')), r.pick(of((k) => GUN_IDS.includes(k))), r.pick(of((k) => k !== 'emote' && !GUN_IDS.includes(k)))]; L.push(r.pick(SHOP.filter((p) => !L.includes(p)))); return L;
}
export const CUT = { deal: 0.75, plus: 0.5 };
// What something costs today. plus: Couch+ is on.
export function priceOf(p, day, plus = false) { const n = PRIZE[p].price; return deals(day).includes(p) ? Math.round((n * (plus ? CUT.plus : CUT.deal)) / 10) * 10 : n; }
