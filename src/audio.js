// All sound is made here from noise and sine waves; there are no recordings.
import { JIGS } from './jigs.js';
import { clamp, damp, lerp, rng, sat, smooth, TAU } from './util.js';

const SR = 44100;
// ---- tiny signal toolkit -------------------------------------------------------
let R = rng(1);
const N = () => R() * 2 - 1;
const low = (f) => { const k = 1 - Math.exp((-TAU * f) / SR); let y = 0; return (x, m) => (y += (x - y) * (m ? 1 - Math.exp((-TAU * m) / SR) : k)); };
const high = (f) => { const l = low(f); return (x) => x - l(x); };
const band = (f, q) => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; const w = (TAU * f) / SR, a = Math.sin(w) / (2 * q), c = Math.cos(w), n = 1 + a; return (x) => { const y = (a * x - a * x2 + 2 * c * y1 - (1 - a) * y2) / n; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; };
const make = (sec, peak, f) => { const n = (sec * SR) | 0, a = new Float32Array(n); f(a, n); let m = 1e-6; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(a[i])); const k = peak / m, e = Math.min(n, 400); for (let i = 0; i < n; i++) a[i] *= k * (i > n - e ? (n - i) / e : 1); return a; };
const each = (sec, peak, f) => make(sec, peak, (a, n) => { for (let i = 0; i < n; i++) a[i] = f(i / SR, i); });
const tone = (f0, f1, k) => { let p = 0; return (t) => { p += (TAU * (f1 + (f0 - f1) * Math.exp(-t * k))) / SR; return Math.sin(p); }; };
const hits = (list) => (t) => { let s = 0; for (const [at, amp, k] of list) if (t >= at) s += amp * Math.exp(-(t - at) * k); return s; };

const shot = (o) => make(o.len, o.peak, (a, n) => {
  const hp = high(o.crackHz), lb = low(900), lt = low(o.tailHz), th = tone(o.th0, o.th1, o.thK), m1 = band(o.mech, 7), m2 = band(o.mech * 1.7, 9), me = hits(o.clicks || []);
  for (let i = 0; i < n; i++) { const t = i / SR, w = N(); a[i] = Math.tanh((hp(w) * Math.exp(-t * o.crackK) * o.crack + lb(w, lerp(o.b1, o.b0, Math.exp(-t * o.bk))) * Math.exp(-t * o.bodyK) * o.body + th(t) * Math.exp(-t * o.thD) * o.thump) * 1.9) + lt(N()) * Math.exp(-t * o.tailK) * o.tail * sat(t * 60) + (m1(w) + m2(w)) * me(t) * 2.2; }
  for (const [d, g] of [[0.031, 0.26], [0.057, 0.2], [0.093, 0.15], [0.148, 0.1]]) { const k = (d * SR) | 0; for (let i = n - 1; i >= k; i--) a[i] += a[i - k] * g; }
});
const step = (o) => make(o.len || 0.2, o.peak, (a, n) => { const b = band(o.hz, o.q), l = low(o.lp), th = tone(o.th || 90, 55, 40), e = hits([[0, 1, o.k], [0.035 + R() * 0.02, 0.55, o.k * 1.2]]); for (let i = 0; i < n; i++) { const t = i / SR, w = o.grain ? (R() < o.grain ? N() * 3 : 0) : N(); a[i] = l(b(w) * e(t) * 3 + (o.ring ? Math.sin(TAU * o.ring * t) * Math.exp(-t * 26) * 0.3 : 0)) + th(t) * Math.exp(-t * 34) * (o.thump ?? 0.5); } });
const chime = (len, peak, notes) => each(len, peak, (t) => { let s = 0; for (const [at, f, g, k, h = 1] of notes) if (t >= at) { const q = t - at; s += g * Math.exp(-q * k) * sat(q * 900) * (Math.sin(TAU * f * q) + 0.35 * h * Math.sin(TAU * f * 2.756 * q) * Math.exp(-q * k * 1.6) + 0.18 * h * Math.sin(TAU * f * 5.404 * q) * Math.exp(-q * k * 3)); } return s; });
const blub = (len, peak, n, f0, f1) => { const b = Array.from({ length: n }, (_, i) => [((i + R() * 0.7) / n) * len * 0.75, lerp(f0, f1, R()), 0.5 + R() * 0.5]); return each(len, peak, (t) => { let s = 0; for (const [at, f, g] of b) if (t >= at && t < at + 0.12) { const q = t - at; s += g * Math.sin(TAU * f * q * (1 + q * 6)) * Math.exp(-q * 34) * sat(q * 300); } return s; }); };
const swish = (len, peak, f0, f1, mid = 0.4) => make(len, peak, (a, n) => { let b = null; for (let i = 0; i < n; i++) { const t = i / n; if (i % 220 === 0) { b = band(lerp(f0, f1, Math.sin(t * Math.PI)), 1.6); } a[i] = b(N()) * Math.pow(Math.sin(Math.PI * Math.pow(t, mid + 0.3)), 2); } });
const loopNoise = (sec, peak, lp, hp, lfo) => make(sec, peak, (a, n) => { const l = low(lp), l2 = low(lp * 1.3), h = high(hp); const f = (SR * 0.6) | 0, raw = new Float32Array(n + f); for (let i = 0; i < n + f; i++) { const t = i / SR; raw[i] = h(l2(l(N()))) * (1 + lfo * (0.6 * Math.sin((TAU * t * 2) / sec) + 0.4 * Math.sin((TAU * t * 5) / sec + 1))); } for (let i = 0; i < n; i++) a[i] = i < f ? raw[i] * (i / f) + raw[n + i] * (1 - i / f) : raw[i]; });

const BANK = {
  minnow: () => shot({ len: 0.5, peak: 0.8, crackHz: 1900, crackK: 70, crack: 1.1, b0: 5200, b1: 700, bk: 26, bodyK: 24, body: 1.7, th0: 260, th1: 78, thK: 30, thD: 26, thump: 0.9, tailHz: 900, tailK: 8, tail: 0.32, mech: 2900, clicks: [[0.035, 0.25, 160]] }),
  sprat: () => shot({ len: 0.34, peak: 0.66, crackHz: 2300, crackK: 95, crack: 1, b0: 4600, b1: 900, bk: 40, bodyK: 38, body: 1.5, th0: 210, th1: 92, thK: 40, thD: 38, thump: 0.8, tailHz: 1100, tailK: 12, tail: 0.24, mech: 3400, clicks: [[0.03, 0.4, 190]] }),
  marlin: () => shot({ len: 0.62, peak: 0.84, crackHz: 1500, crackK: 60, crack: 1.25, b0: 4800, b1: 480, bk: 22, bodyK: 18, body: 2.1, th0: 230, th1: 58, thK: 24, thD: 17, thump: 1.2, tailHz: 760, tailK: 6.5, tail: 0.42, mech: 2300, clicks: [[0.05, 0.3, 140]] }),
  grouper: () => shot({ len: 0.9, peak: 0.95, crackHz: 1100, crackK: 42, crack: 1.2, b0: 3800, b1: 300, bk: 13, bodyK: 11, body: 2.6, th0: 190, th1: 40, thK: 16, thD: 10, thump: 1.7, tailHz: 560, tailK: 4.6, tail: 0.6, mech: 1500 }),
  longfin: () => shot({ len: 1.3, peak: 0.98, crackHz: 1700, crackK: 36, crack: 1.7, b0: 5600, b1: 300, bk: 12, bodyK: 9, body: 2.3, th0: 260, th1: 38, thK: 15, thD: 8, thump: 1.5, tailHz: 620, tailK: 3, tail: 0.7, mech: 1900 }),
  far: () => shot({ len: 0.8, peak: 0.6, crackHz: 700, crackK: 40, crack: 0.3, b0: 900, b1: 220, bk: 14, bodyK: 12, body: 2, th0: 130, th1: 45, thK: 18, thD: 12, thump: 1.2, tailHz: 320, tailK: 4.4, tail: 0.8, mech: 800 }),
  pump: () => each(0.34, 0.4, ((b, c, e) => (t) => (b(N()) + c(N()) * 0.6) * e(t))(band(1700, 3), band(3600, 5), hits([[0, 0.7, 60], [0.05, 0.5, 40], [0.19, 1, 70], [0.23, 0.5, 60]]))),
  bolt: () => each(0.5, 0.38, ((b, c, e) => (t) => (b(N()) + c(N())) * e(t))(band(2400, 6), band(4600, 8), hits([[0, 0.8, 90], [0.1, 0.5, 60], [0.3, 0.7, 80], [0.38, 1, 100]]))),
  dry: () => each(0.08, 0.3, ((b, e) => (t) => b(N()) * e(t))(band(3000, 8), hits([[0, 1, 120], [0.02, 0.5, 160]]))),
  magout: () => each(0.24, 0.34, ((b, c, e) => (t) => (b(N()) + c(N()) * 0.5) * e(t))(band(1500, 4), band(3800, 6), hits([[0, 0.7, 70], [0.07, 1, 50]]))),
  magin: () => each(0.26, 0.42, ((b, c, e, th) => (t) => (b(N()) + c(N()) * 0.7) * e(t) + th(t) * Math.exp(-t * 40) * 0.12)(band(1100, 3), band(2900, 6), hits([[0, 0.5, 50], [0.06, 1.2, 60]]), tone(160, 80, 30))),
  shell: () => each(0.18, 0.34, ((b, c, e) => (t) => (b(N()) + c(N()) * 0.6) * e(t))(band(1300, 3), band(3200, 7), hits([[0, 0.8, 70], [0.05, 0.6, 90]]))),
  equip: () => each(0.24, 0.26, ((b, c, e) => (t) => (b(N()) * 0.8 + c(N()) * 0.5) * e(t))(band(900, 1.4), band(3100, 6), hits([[0, 0.5, 22], [0.1, 0.8, 80]]))),
  swing: () => swish(0.26, 0.34, 500, 2400), rswing: () => { const s = swish(0.42, 0.3, 700, 3600), c = chime(0.42, 0.16, [[0.02, 1175, 1, 9], [0.06, 1480, 0.8, 9], [0.1, 1760, 0.8, 9], [0.14, 2349, 0.7, 10]]); return s.map((v, i) => v + (c[i] || 0)); },
  stab: () => each(0.24, 0.55, ((b, th) => (t) => b(N()) * Math.exp(-t * 34) + th(t) * Math.exp(-t * 22) * 0.6)(band(1300, 1.5), tone(210, 70, 26))),
  sand0: () => step({ hz: 1700, q: 0.7, lp: 5200, k: 32, peak: 0.3 }), sand1: () => step({ hz: 2100, q: 0.7, lp: 5600, k: 36, peak: 0.28 }), sand2: () => step({ hz: 1400, q: 0.8, lp: 4800, k: 30, peak: 0.3 }),
  rock0: () => step({ hz: 2400, q: 1.4, lp: 7000, k: 70, peak: 0.3, thump: 0.7 }), rock1: () => step({ hz: 2900, q: 1.4, lp: 7000, k: 80, peak: 0.28, thump: 0.7 }), rock2: () => step({ hz: 2000, q: 1.4, lp: 7000, k: 64, peak: 0.3, thump: 0.7 }),
  metal0: () => step({ hz: 1900, q: 5, lp: 8000, k: 40, peak: 0.34, ring: 410 }), metal1: () => step({ hz: 2300, q: 5, lp: 8000, k: 44, peak: 0.32, ring: 520 }), metal2: () => step({ hz: 1600, q: 5, lp: 8000, k: 38, peak: 0.34, ring: 350 }),
  wood0: () => step({ hz: 620, q: 2.4, lp: 3600, k: 44, peak: 0.36, th: 150, thump: 0.9 }), wood1: () => step({ hz: 760, q: 2.4, lp: 3600, k: 48, peak: 0.34, th: 170, thump: 0.9 }), wood2: () => step({ hz: 540, q: 2.4, lp: 3600, k: 40, peak: 0.36, th: 135, thump: 0.9 }),
  water0: () => { const s = step({ len: 0.34, hz: 1100, q: 0.8, lp: 4200, k: 17, peak: 0.3, thump: 0.2 }), b = blub(0.34, 0.16, 5, 380, 1100); return s.map((v, i) => v + (b[i] || 0)); }, water1: () => { const s = step({ len: 0.34, hz: 1350, q: 0.8, lp: 4600, k: 19, peak: 0.3, thump: 0.2 }), b = blub(0.34, 0.16, 6, 420, 1300); return s.map((v, i) => v + (b[i] || 0)); }, water2: () => { const s = step({ len: 0.34, hz: 950, q: 0.8, lp: 4000, k: 16, peak: 0.3, thump: 0.2 }), b = blub(0.34, 0.16, 4, 340, 1000); return s.map((v, i) => v + (b[i] || 0)); },
  jump: () => swish(0.2, 0.16, 300, 900), thud: () => each(0.3, 0.5, ((l, th) => (t) => l(N()) * Math.exp(-t * 26) * 0.7 + th(t) * Math.exp(-t * 18))(low(900), tone(130, 48, 22))), slide: () => make(0.8, 0.26, (a, n) => { const b = band(1500, 0.6), l = low(4200); for (let i = 0; i < n; i++) { const t = i / n; a[i] = l(b(N())) * Math.pow(1 - t, 1.3) * sat(t * 24) * (0.8 + 0.4 * R()); } }), cloth: () => swish(0.3, 0.2, 500, 1300, 0.6),
  isand: () => step({ hz: 1200, q: 0.7, lp: 3400, k: 40, peak: 0.34, thump: 0.8 }), irock: () => step({ hz: 3300, q: 2, lp: 9000, k: 74, peak: 0.34, thump: 0.3 }), imetal: () => chime(0.36, 0.3, [[0, 1720, 1, 16], [0, 2630, 0.6, 20], [0, 940, 0.4, 14]]), iwood: () => step({ hz: 780, q: 3, lp: 4200, k: 52, peak: 0.4, th: 180 }), whizz: () => swish(0.2, 0.3, 2600, 900, 0.2),
  hit: () => each(0.09, 0.42, ((b) => (t) => b(N()) * Math.exp(-t * 90) + Math.sin(TAU * 1250 * t) * Math.exp(-t * 62) * 0.35)(band(2600, 2))), head: () => chime(0.75, 0.42, [[0, 1318, 1, 7], [0, 1976, 0.45, 9], [0, 659, 0.35, 8]]), kill: () => { const c = chime(0.95, 0.4, [[0, 880, 0.8, 6], [0.085, 1318, 1, 5], [0.085, 1760, 0.3, 7]]), b = blub(0.95, 0.2, 9, 300, 900); return c.map((v, i) => v + b[i]); },
  suit: () => { const h = make(0.6, 0.4, (a, n) => { const b = band(4200, 0.8); for (let i = 0; i < n; i++) { const t = i / SR; a[i] = b(N()) * Math.exp(-t * 7) * sat(t * 200); } }), p = each(0.6, 0.5, ((th) => (t) => th(t) * Math.exp(-t * 28))(tone(900, 160, 30))); return h.map((v, i) => v + p[i]); },
  hurt: () => each(0.32, 0.6, ((l, th) => (t) => l(N()) * Math.exp(-t * 30) * 0.8 + th(t) * Math.exp(-t * 16))(low(700), tone(150, 55, 20))), breath: () => make(0.7, 0.16, (a, n) => { const b = band(900, 1.2); for (let i = 0; i < n; i++) { const t = i / n; a[i] = b(N()) * Math.sin(Math.PI * t) ** 2; } }), cold: () => { const b = blub(0.5, 0.3, 8, 160, 480), h = each(0.5, 0.3, ((th) => (t) => th(t) * Math.exp(-t * 12))(tone(110, 50, 10))); return b.map((v, i) => v + h[i]); },
  pop: () => each(0.13, 0.36, ((th) => (t) => th(t) * Math.exp(-t * 46) + N() * Math.exp(-t * 300) * 0.3)(tone(420, 1500, 40))), take: () => { const p = each(0.3, 0.3, ((th) => (t) => th(t) * Math.exp(-t * 46))(tone(420, 1500, 40))), m = each(0.3, 0.26, ((b, e) => (t) => b(N()) * e(t))(band(2300, 4), hits([[0.04, 1, 60], [0.1, 0.8, 70]]))); return p.map((v, i) => v + m[i]); },
  chest: () => { const c = chime(1.5, 0.3, [[0.1, 587, 0.8, 3.4], [0.18, 740, 0.8, 3.2], [0.26, 880, 0.8, 3], [0.34, 1175, 1, 2.6], [0.42, 1480, 0.6, 2.8]]), k = make(1.5, 0.2, (a, n) => { let p = 0; const b = band(700, 5); for (let i = 0; i < n; i++) { const t = i / SR; p += (TAU * (60 + 90 * t + 20 * Math.sin(t * 40))) / SR; a[i] = b(Math.sign(Math.sin(p)) * (0.6 + 0.4 * R())) * (t < 0.42 ? Math.sin((Math.PI * t) / 0.42) : 0); } }); return c.map((v, i) => v + k[i]); },
  wrap: () => make(2.2, 0.18, (a, n) => { const b = band(1500, 0.9); for (let i = 0; i < n; i++) { const t = i / SR; a[i] = b(N()) * Math.pow(Math.max(0, Math.sin(t * 8.6)), 2) * (0.7 + 0.3 * R()); } }), patch: () => make(2.8, 0.2, (a, n) => { const b = band(3100, 5), e = hits([[0.2, 1, 40], [0.7, 0.8, 40], [1.2, 1, 40], [1.7, 0.9, 40], [2.2, 1, 40]]), h = band(4200, 0.8); for (let i = 0; i < n; i++) { const t = i / SR; a[i] = b(N()) * e(t) * 2 + h(N()) * (t > 2.3 ? 0.3 * Math.exp(-(t - 2.3) * 5) : 0); } }), healed: () => chime(0.8, 0.26, [[0, 587, 0.9, 5], [0.09, 880, 1, 4.5], [0.18, 1175, 0.6, 5]]),
  wall: () => each(0.5, 0.5, ((b, th, e) => (t) => b(N()) * e(t) + th(t) * Math.exp(-t * 14) * 0.5)(band(520, 2), tone(140, 60, 14), hits([[0, 0.8, 30], [0.09, 0.7, 32], [0.17, 0.8, 32], [0.3, 1.2, 26]]))), crack: () => each(0.7, 0.65, ((b, c, e, th) => (t) => (b(N()) + c(N()) * 0.6) * e(t) + th(t) * Math.exp(-t * 12) * 0.4)(band(800, 1.2), band(2400, 2), hits([[0, 1.2, 20], [0.07, 0.8, 26], [0.15, 0.6, 22], [0.27, 0.4, 20]]), tone(120, 45, 14))),
  toss: () => swish(0.3, 0.26, 300, 1000), clink: () => chime(0.24, 0.24, [[0, 980, 1, 22], [0, 1630, 0.5, 26]]),
  boom: () => make(2.2, 1, (a, n) => { const l = low(500), l2 = low(2600), th = tone(120, 26, 5), h = high(300); for (let i = 0; i < n; i++) { const t = i / SR, w = N(); a[i] = Math.tanh((l(w, lerp(160, 1500, Math.exp(-t * 7))) * Math.exp(-t * 3.2) * 3.4 + th(t) * Math.exp(-t * 3) * 1.6) * 1.5) + h(l2(N())) * Math.exp(-Math.abs(t - 0.55) * 3) * 0.24 * sat(t * 3); } }),
  vent: () => make(1.6, 0.6, (a, n) => { const l = low(1800), h = high(200), th = tone(60, 150, 3); for (let i = 0; i < n; i++) { const t = i / SR; a[i] = h(l(N(), lerp(700, 5200, Math.sin(Math.min(1, t * 1.4) * Math.PI)))) * Math.exp(-t * 2.4) * sat(t * 30) * 1.6 + th(t) * Math.exp(-t * 6) * 0.4; } }),
  horn: () => make(3.4, 0.6, (a, n) => { const l = low(620); let p = 0, q = 0; for (let i = 0; i < n; i++) { const t = i / SR, e = sat(t * 5) * sat((3.2 - t) * 2.4); p += (73.4 / SR) * (1 - 0.03 * Math.exp(-t * 6)); q += 110.3 / SR; a[i] = l((((p % 1) * 2 - 1) + ((q % 1) * 2 - 1) * 0.7) * (0.9 + 0.1 * R())) * e; } }),
  bell: () => chime(2.4, 0.36, [[0, 659, 1, 1.9], [0, 1318, 0.5, 2.6], [0.42, 659, 0.8, 1.9], [0.42, 1318, 0.4, 2.6]]), dong: () => { const c = chime(2.6, 0.5, [[0, 98, 1, 1.7], [0, 233, 0.6, 2.4], [0, 392, 0.35, 3]]), b = each(2.6, 0.6, ((l, th) => (t) => l(N()) * Math.exp(-t * 12) + th(t) * Math.exp(-t * 8))(low(420), tone(110, 34, 10))); return c.map((v, i) => v + b[i]); },
  winch: () => make(1.9, 0.3, (a, n) => { const b = band(1500, 6), c = band(2900, 8); let k = 0, e = 0; for (let i = 0; i < n; i++) { const t = i / SR; k += (9 + t * 17) / SR; if (k > 1) { k -= 1; e = 1; } e *= 0.9965; a[i] = (b(N()) + c(N()) * 0.6) * e * sat((1.9 - t) * 1.2); } }), reel: () => blub(1.2, 0.36, 22, 220, 1100),
  tick: () => each(0.05, 0.16, (t) => Math.sin(TAU * 1650 * t) * Math.exp(-t * 130)), click: () => each(0.12, 0.3, ((b) => (t) => b(N()) * Math.exp(-t * 90) + Math.sin(TAU * 620 * t) * Math.exp(-t * 60) * 0.5)(band(1900, 3))), nope: () => each(0.2, 0.22, (t) => Math.sin(TAU * (t < 0.08 ? 233 : 196) * t) * Math.exp(-((t < 0.08 ? t : t - 0.08)) * 26)),
  gull: () => make(1.3, 0.2, (a, n) => { let p = 0; const l = low(5200); for (let i = 0; i < n; i++) { const t = i / SR, c = t % 0.42, on = t < 1.2 ? Math.sin(Math.PI * sat(c / 0.32)) ** 0.7 : 0, f = 950 + 620 * Math.sin(Math.PI * sat(c / 0.3)) - 260 * (c / 0.4); p += (TAU * f) / SR; a[i] = l(Math.tanh(Math.sin(p) * 2 + 0.6 * Math.sin(p * 2.01))) * on * (1 - t * 0.5); } }),
  wind: () => loopNoise(6, 0.5, 620, 90, 0.5), roar: () => loopNoise(7, 0.8, 420, 30, 0.22), under: () => loopNoise(5, 0.8, 170, 18, 0.35), rush: () => loopNoise(4, 0.6, 1500, 160, 0.2), hum: () => loopNoise(4, 0.4, 260, 60, 0.4),
  // The launcher, and what its torpedoes do at the other end. New sounds go last: each one is made from its place in this list.
  mako: () => { const s = shot({ len: 1.1, peak: 0.92, crackHz: 640, crackK: 26, crack: 0.5, b0: 2100, b1: 170, bk: 11, bodyK: 8.5, body: 2.6, th0: 150, th1: 34, thK: 14, thD: 8, thump: 2.2, tailHz: 420, tailK: 3.4, tail: 0.8, mech: 900 }), w = swish(1.1, 0.34, 420, 1900, 0.1); return s.map((v, i) => v + (w[i] || 0)); },
  blast: () => make(2.5, 1, (a, n) => { const l = low(700), h = high(1500), r = low(260), c = band(2100, 1.1), th = tone(105, 24, 4.5); for (let i = 0; i < n; i++) { const t = i / SR, w = N(), bit = R() < 0.004 * Math.exp(-t * 1.4) ? N() * 5 : 0; a[i] = Math.tanh((h(w) * Math.exp(-t * 34) * 0.9 + l(w, lerp(190, 2600, Math.exp(-t * 9))) * Math.exp(-t * 4) * 3.1 + th(t) * Math.exp(-t * 3.2) * 1.9) * 1.7) + r(N()) * Math.exp(-t * 1.5) * 1.1 * sat(t * 9) + c(bit) * sat((t - 0.12) * 8) * 1.5; } }),
};
const STEP = ['sand', 'rock', 'metal', 'wood', 'rock', 'rock', 'water', 'wood'];

// ---- an original tune in D dorian, 6/8: [eighths, midi note] with 0 as a rest -------
const LEAD = [[2, 74], [1, 76], [2, 77], [1, 74], [3, 76], [2, 72], [1, 67], [2, 69], [1, 74], [2, 77], [1, 76], [3, 76], [3, 69], [2, 74], [1, 77], [2, 81], [1, 79], [2, 77], [1, 76], [3, 72], [2, 71], [1, 74], [2, 79], [1, 76], [5, 74], [1, 0],
  [3, 81], [2, 84], [1, 81], [2, 79], [1, 76], [3, 72], [2, 77], [1, 81], [2, 79], [1, 77], [3, 76], [3, 72], [1, 74], [1, 76], [1, 77], [3, 81], [2, 84], [1, 83], [3, 79], [2, 81], [1, 77], [2, 76], [1, 72], [6, 74]];
const CHORD = ['Dm', 'C', 'Dm', 'Am', 'Dm', 'F', 'G', 'Dm', 'F', 'C', 'Dm', 'Am', 'Dm', 'G', 'F', 'Dm'], VOICE = { Dm: [38, 62, 65, 69], C: [36, 60, 64, 67], Am: [33, 60, 64, 69], F: [41, 60, 65, 69], G: [43, 59, 62, 67] };
const hz = (m) => 440 * 2 ** ((m - 69) / 12), LOW = 0.12;   // LOW: how much of the music is left under an emote

export class Sound {
  constructor() { this.buf = {}; this.ctx = null; this.vol = 0.8; this.mus = 0.6; this.l = { x: 0, y: 0, z: 0, yaw: 0 }; this.mode = 'none'; this.loops = {}; this.lvl = {}; this.live = 0; this.gullT = 6; this.names = Object.keys(BANK); }
  // Build one sound per call while loading. Returns progress 0..1.
  prepare() { const n = this.names[this.i || 0]; if (!n) return 1; R = rng(77 + (this.i || 0) * 13); this.buf[n] = BANK[n](); this.i = (this.i || 0) + 1; return this.i / this.names.length; }
  // Browsers only allow sound after a click or key press, so this is called from one.
  // If anything goes wrong the game carries on without sound: it must never cost you the picture.
  start() {
    if (this.dead) return; if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { this.#open(new AC({ latencyHint: 'interactive' })); } catch (e) { console.warn('No sound:', e); this.dead = true; this.ctx = null; }
  }
  #open(c) {
    this.ctx = c;
    while ((this.i || 0) < this.names.length) this.prepare(); for (const n of this.names) { const a = this.buf[n], b = c.createBuffer(1, a.length, SR); b.copyToChannel(a, 0); this.buf[n] = b; }
    this.out = c.createGain(); this.out.gain.value = this.vol; const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.16; this.out.connect(comp).connect(c.destination);
    this.muffle = c.createBiquadFilter(); this.muffle.type = 'lowpass'; this.muffle.frequency.value = 20000; this.muffle.connect(this.out); this.sfx = c.createGain(); this.sfx.connect(this.muffle); this.amb = c.createGain(); this.amb.gain.value = 0.9; this.amb.connect(this.out); this.music = c.createGain(); this.music.gain.value = this.mus; this.music.connect(this.out);
    // A long soft echo off the walls of water.
    // The echo has to be made at whatever rate this device plays at, 44.1 or 48 kHz or something else; anything different is refused.
    const rate = c.sampleRate, len = Math.round(rate * 1.5), ir = c.createBuffer(2, len, rate), g = rng(5); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let y = 0; for (let i = 0; i < len; i++) { const t = i / rate; y += ((g() * 2 - 1) - y) * lerp(0.5, 0.09, t / 1.5); d[i] = y * Math.exp(-t * 3.6) * (t < 0.012 ? 0 : 1); } } this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.5; this.rev.connect(rg).connect(this.muffle);
    for (const n of ['wind', 'roar', 'under', 'rush']) { const s = c.createBufferSource(); s.buffer = this.buf[n]; s.loop = true; const q = c.createGain(); q.gain.value = 0; s.connect(q).connect(this.amb); s.start(); this.loops[n] = q; this.lvl[n] = 0; }
    this.setMusic(this.mode, true);
  }
  volume(v, m) { this.vol = v; this.mus = m; if (this.ctx) { this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); this.music.gain.setTargetAtTime(m * (this.jig ? LOW : 1), this.ctx.currentTime, 0.05); } }
  pause(on) { if (!this.ctx) return; if (on) this.ctx.suspend().catch(() => {}); else this.ctx.resume().catch(() => {}); }

  play(name, { gain = 1, rate = 1, pan = 0, lp = 0, wet = 0.1, delay = 0, bus = null } = {}) {
    const c = this.ctx; if (!c || c.state !== 'running' || gain < 0.004 || this.live > 46) return null; const s = c.createBufferSource(); s.buffer = this.buf[name]; if (!s.buffer) return null; s.playbackRate.value = rate; let n = s; if (lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; n.connect(f); n = f; } const g = c.createGain(); g.gain.value = gain; n.connect(g); n = g; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); n.connect(p); n = p; } n.connect(bus || this.sfx); if (wet > 0.01) { const w = c.createGain(); w.gain.value = wet; n.connect(w).connect(this.rev); } this.live++; s.onended = () => { this.live--; }; s.start(c.currentTime + delay); return { s, g };
  }
  // Play at a place in the world: quieter, duller and to one side with distance.
  at(name, x, y, z, { gain = 1, ref = 6, max = 90, rate = 1, wet = 0.16 } = {}) { const l = this.l, dx = x - l.x, dy = y - l.y, dz = z - l.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > max) return; const side = (dx * Math.cos(l.yaw) - dz * Math.sin(l.yaw)) / (d + 1.2); this.play(name, { gain: (gain * ref) / (ref + Math.max(0, d - 1)) * smooth(max, max * 0.6, d), rate, pan: side * 0.85, lp: d > 14 ? clamp(15000 * Math.exp(-(d - 14) / 34), 700, 16000) : 0, wet: Math.min(0.6, wet + d * 0.006), delay: Math.min(0.2, d / 400) }); }
  stepAt(a, surf, you, soft) { const n = STEP[surf] + ((Math.random() * 3) | 0); if (you) this.play(n, { gain: soft ? 0.22 : 0.5, rate: 0.94 + Math.random() * 0.12, wet: 0.04 }); else this.at(n, a.x, a.y, a.z, { gain: soft ? 0.35 : 1.3, ref: 3.6, max: 34, rate: 0.9 + Math.random() * 0.14 }); }
  shotAt(id, x, y, z, d) { if (d < 42) this.at(id, x, y, z, { gain: 1.0, ref: 9, max: 120, rate: 0.95 + Math.random() * 0.08 }); if (d > 26) this.at('far', x, y, z, { gain: id === 'longfin' || id === 'grouper' || id === 'mako' ? 0.95 : 0.6, ref: 26, max: 190, rate: ({ sprat: 1.3, minnow: 1.2, mako: 0.72 }[id] || 1) * (0.95 + Math.random() * 0.1), wet: 0.4 }); }

  // Beds: s = { wall: metres to the water, inside, fall, calm, hush }
  update(dt, s) {
    const c = this.ctx; if (!c) return; const t = c.currentTime, set = (n, v, k = 3) => { this.lvl[n] = damp(this.lvl[n], v, k, dt); this.loops[n].gain.setTargetAtTime(this.lvl[n], t, 0.04); }; const near = 1 / (1 + Math.max(0, s.wall) / 11); set('wind', s.inside ? 0 : 0.10 + (s.high || 0) * 0.25); set('roar', s.inside ? 0.25 : 0.05 + near * 0.62); set('under', s.inside ? 0.95 : 0, 7); set('rush', s.fall ? 0.5 : 0, 4); this.muffle.frequency.setTargetAtTime(s.inside ? 620 : 20000, t, 0.09);
    if ((this.gullT -= dt) < 0) { this.gullT = 7 + Math.random() * 15; if (!s.inside && !s.hush) this.play('gull', { gain: 0.16 + Math.random() * 0.14, rate: 0.85 + Math.random() * 0.35, pan: Math.random() * 1.6 - 0.8, wet: 0.5 }); }
    this.#tune(); this.#steps();
  }

  // ---- music ------------------------------------------------------------------------
  setMusic(m, force) { if (m === this.mode && !force) return; this.mode = m; const c = this.ctx; if (!c) return; if (this.bus) { const b = this.bus; b.gain.setTargetAtTime(0, c.currentTime, 0.35); setTimeout(() => b.disconnect(), 2600); } this.bus = c.createGain(); this.bus.gain.value = 1; this.bus.connect(this.music); this.next = c.currentTime + 0.12; this.bar = 0; if (m === 'win') this.#fanfare(); }
  #reed(f, t, d, g, bright = 1) { // squeezebox: two slightly sour saws through a soft filter
    const c = this.ctx, a = c.createGain(), l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = Math.min(6000, f * 3.6 * bright + 500); l.Q.value = 0.6; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.045); a.gain.setValueAtTime(g * 0.86, t + Math.max(0.06, d - 0.07)); a.gain.linearRampToValueAtTime(0, t + d + 0.03); for (const k of [-5, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = k; o.connect(l); o.start(t); o.stop(t + d + 0.06); } l.connect(a).connect(this.bus); const w = c.createGain(); w.gain.value = 0.25; a.connect(w).connect(this.rev);
  }
  #pluck(f, t, g, d = 0.5) { const c = this.ctx, o = c.createOscillator(), a = c.createGain(); o.type = 'triangle'; o.frequency.value = f; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(a).connect(this.bus); o.start(t); o.stop(t + d + 0.02); }
  #drum(t, g, f = 92) { const c = this.ctx, o = c.createOscillator(), a = c.createGain(); o.frequency.setValueAtTime(f * 1.7, t); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.12); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0008, t + 0.3); o.connect(a).connect(this.bus); o.start(t); o.stop(t + 0.32); }
  #shaker(t, g) { const c = this.ctx, s = c.createBufferSource(), a = c.createGain(), f = c.createBiquadFilter(); s.buffer = this.buf.sand1; s.playbackRate.value = 1.9; f.type = 'highpass'; f.frequency.value = 3800; a.gain.value = g; s.connect(f).connect(a).connect(this.bus); s.start(t); }
  #tune() {
    const c = this.ctx; if (!c || c.state !== 'running' || this.mode === 'none' || this.mode === 'win') return; if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.1; const e = this.mode === 'final' ? 0.196 : 0.208, bar = e * 6;
    while (this.next < c.currentTime + 0.5) {
      const b = this.bar % 16, t = this.next, V = VOICE[CHORD[b]], loop = (this.bar / 16) | 0;
      if (this.mode === 'menu') {
        this.#pluck(hz(V[0]), t, 0.30, 0.9); this.#pluck(hz(V[0] + 12), t + e * 3, 0.16, 0.6); for (const i of [2, 5]) for (const m of V.slice(1)) this.#reed(hz(m), t + e * i, e * 0.75, 0.016, 0.7); if (this.bar > 1) { this.#drum(t, 0.30); this.#drum(t + e * 3, 0.17, 120); for (let i = 0; i < 6; i++) this.#shaker(t + e * i, i % 3 ? 0.10 : 0.2); }
        if (b === 0 && loop % 3 !== 2) { let q = t; for (const [n, m] of LEAD) { if (m) this.#reed(hz(m - (loop % 3 === 1 ? 12 : 0)), q, n * e * 0.94, 0.05); q += n * e; } }
      } else if (this.mode === 'calm') { if (b % 4 === 0) { const r = V[0]; this.#reed(hz(r), t, bar * 1.9, 0.018, 0.4); this.#reed(hz(r + 7), t + bar * 0.5, bar * 1.6, 0.010, 0.4); } if (b % 8 === 4) this.#pluck(hz(V[1 + (loop % 3)] + 12), t + e * 3, 0.05, 1.8); }
      else { this.#drum(t, 0.42, 70); this.#drum(t + e * 2, 0.2, 100); this.#drum(t + e * 3, 0.36, 76); this.#drum(t + e * 5, 0.22, 104); for (let i = 0; i < 6; i++) this.#shaker(t + e * i, i % 3 ? 0.13 : 0.24); const r = [38, 38, 41, 36][(this.bar >> 1) % 4]; for (const i of [0, 3, 5]) this.#pluck(hz(r), t + e * i, 0.24, 0.32); if (b % 4 === 3) this.#reed(hz(r + 24), t + e * 3, e * 2.6, 0.026); }
      this.next += bar; this.bar++;
    }
  }
  // An emote's own tune, from jigs.js, with the rest of the music turned down for as long as it plays. '' or one that has none: quiet again.
  dance(id) {
    const c = this.ctx, J = JIGS[id], old = this.jig; if (!c || (!J && !old)) return; if (old) { old.bus.gain.setTargetAtTime(0, c.currentTime, 0.05); setTimeout(() => old.bus.disconnect(), 700); }
    if (J) { const bus = c.createGain(); bus.gain.value = 0.6; bus.connect(this.sfx); const from = c.currentTime + 0.05 + (J.at || 0); this.jig = { J, bus, from, t: from, i: 0 }; } else this.jig = null; this.music.gain.setTargetAtTime(this.mus * (J ? LOW : 1), c.currentTime, J ? 0.1 : 0.7);
  }
  #steps() {
    const q = this.jig, c = this.ctx; if (!q || c.state !== 'running') return; const { J } = q, was = this.bus; this.bus = q.bus;
    while (q.t < c.currentTime + 0.3) {
      const { i, t } = q, d = J.D?.[i], h = J.H?.[i], p = J.P?.[i]; if (t > c.currentTime - 0.04) { // whatever is late is left out
        if (d === 'X') this.#drum(t, 0.5, 74); else if (d === 'x') this.#drum(t, 0.28, 92); else if (d === 'o') this.#drum(t, 0.2, 150); if (h === 'X' || h === 'x') this.#shaker(t, h === 'X' ? 0.26 : 0.1); if (p) this.#pluck(hz(p), t, p < 58 ? 0.34 : 0.2, p < 58 ? 0.42 : 0.3); for (const [at, len, m, g = 1] of J.R || []) if (at >= i && at < i + 1) this.#reed(hz(m), t + (at - i) * J.s, len * J.s * 0.94, 0.05 * g); }
      if (++q.i >= J.n) { q.i = 0; q.from += J.n * J.s; } q.t = q.from + q.i * J.s;
    }
    this.bus = was;
  }
  #fanfare() { const t = this.ctx.currentTime + 0.1, e = 0.19; let q = t; for (const [n, m] of [[1, 74], [1, 78], [1, 81], [3, 86], [1, 83], [1, 81], [1, 83], [3, 85], [1, 81], [1, 83], [1, 85], [7, 86]]) { this.#reed(hz(m), q, n * e * 0.95, 0.075, 1.3); this.#reed(hz(m - 5), q, n * e * 0.95, 0.03); q += n * e; } for (const [i, ch] of [[0, [50, 62, 66, 69]], [3, [50, 62, 66, 69]], [6, [43, 59, 62, 67]], [9, [45, 61, 64, 69]], [12, [45, 61, 64, 67]], [15, [38, 62, 66, 69, 74]]]) { for (const m of ch) this.#reed(hz(m), t + i * e, e * (i === 15 ? 7 : 2.8), 0.022, 0.8); this.#pluck(hz(ch[0] - 12), t + i * e, 0.35, 1); this.#drum(t + i * e, 0.5, 74); } for (let i = 0; i < 4; i++) this.play('bell', { gain: 0.3, rate: [1.335, 1.498, 1.782, 2][i] / 1.12, delay: 15 * e + i * 0.13, wet: 0.5, bus: this.music }); }
}
