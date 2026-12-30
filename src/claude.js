// The three for people who have signed in with Claude: Clawd, who is small and square, Spark, whose head is a sea star, and Prompt, whose head is an old computer.
// Clawd is modelled by hand on the little mascot of Claude Code, which belongs to Anthropic. This is a fan's version and not an official one.
import { egg, limb, melt } from './clay.js';
import { personOf } from './data.js';
import { LOOK, xf } from './kit.js';
import { BONE, hand, NECK, shoe, sleeve, spot } from './people.js';
import { ball, clay, cyl, lin, onto, out, pill, press, rbox, ring, sheet, tube, way } from './tailor.js';
import { clamp, lerp, smooth, TAU } from './util.js';
import { ALL, band, belt, BRASS, cloth, denim, drape, flesh, gloss, knit, metal, rubber, slacks, STEEL, TOP, wellies } from './wardrobe.js';

// The mascot is drawn in squares: a body six wide and four high, an arm one square long at each side, eyes half a square wide and four legs under it.
// U: a square, LOW: how far the body is off the ground. Clawd is posed at the size of a diver and then shrunk, so both are that much bigger here.
const SMALL = personOf('clawd').small, U = 0.17 / SMALL, LOW = 0.24 / SMALL;
const CLAY = 0xd97757, IVORY = 0xf1e9da, INK = 0x2f2b28, GLASS = { color: 0x040303, rough: 0.14 };

export const SIGNED = {
  // ---- Clawd: a body, two arms, four legs, and no knees whatsoever ------------------------------------------
  clawd: {
    name: 'Clawd', P: { small: SMALL, sh: 3 * U, hw: 1.75 * U, eye: [LOW + 2.5 * U - NECK, -1.6 * U], stub: U, arm: LOW + 1.5 * U - 0.92 },
    *make(W) {
      const { K } = W, SKIN = { color: lin(0xd67452), rough: 0.7 }, EYE = { color: 0x010101, rough: 0.55 }; W.flat = true;
      K.on = BONE.chest; K.add(rbox(6 * U, 4 * U, 3.2 * U, 0.075, 4), xf(0, LOW + 2 * U, 0), SKIN); yield; W.sides('farm', null, () => K.add(rbox(U, 1.2 * U, 1.25 * U, 0.05, 3), xf(0, -0.4 * U, 0), SKIN)); yield;
      W.sides('foot', null, () => { for (const [x, z] of [[0.5, 0.42], [-0.5, -0.42]]) K.add(rbox(0.52 * U, 0.66, 0.62 * U, 0.032, 3), xf(x * U, 0.2, z * U), SKIN); }); yield;
      K.on = BONE.lids; for (const s of [1, -1]) K.add(rbox(0.5 * U, U, 0.04, 0.012, 2), xf(s * 1.75 * U, LOW + 2.5 * U, -1.6 * U - 0.004), EYE); yield;
      // Some air, and a way to breathe where it is shallow.
      const y = LOW + 2.1 * U, z = 1.6 * U + 0.14; K.on = BONE.chest; K.add(pill(0.15, 0.62, 18), xf(0, y, z, 0, 0, Math.PI / 2), gloss(0xf6c23c, 0.28)); for (const s of [1, -1]) K.add(ring(0.153, 0.02, 26, 7), xf(s * 0.2, y, z, 0, Math.PI / 2, 0), STEEL); K.add(cyl(0.045, 0.045, 0.1, 14), xf(0.49, y, z, 0, 0, Math.PI / 2), BRASS); K.add(ball(0.055, 14, 10), xf(0.56, y, z), BRASS); yield;
      K.add(tube([[-2.62, 1.7, -1.78], [-2.95, 1.62, -1.72], [-3.2, 1.85, -1.42], [-3.24, 2.5, -1.18], [-3.24, 3.6, -1.05], [-3.2, 4.85, -0.95]].map(([a, b, c]) => [a * U, LOW + b * U, c * U]), 0.056, 40, 12), null, gloss(IVORY, 0.35)); K.add(ball(0.075, 14, 10), xf(-2.62 * U, LOW + 1.7 * U, -1.78 * U, 0, 0, 0, 1, 0.8, 0.8), rubber(INK)); K.add(cyl(0.066, 0.066, 0.15, 18), xf(-3.205 * U, LOW + 4.72 * U, -0.96 * U, -0.05, 0, 0.02), gloss(0x2f86c9, 0.35)); K.add(rbox(0.13, 0.09, 0.15, 0.02, 2), xf(-3.13 * U, LOW + 3.1 * U, -1.1 * U), rubber(INK));
    },
  },
  // ---- Spark: a sun star, which is a real animal, and has a great many arms -----------------------------------
  spark: {
    name: 'Spark', P: { sh: 0.156, hw: 0.08, eye: [0.226, -0.09] },
    *make(W) {
      const { K } = W, MILK = rubber(IVORY, 0.5), TERRA = rubber(CLAY, 0.5), DEEP = rubber(0x9c472c, 0.55), DARK = rubber(INK), NAVY = rubber(0x1d4a58, 0.5), GOLD = metal(0xe9b55a), STAR = { color: lin(0xe27f58), rough: 0.6, look: LOOK.skin }, BUD = { color: lin(0xffe3cd), rough: 0.55 }; W.flat = true;
      const body = flesh({ sh: 0.156, hw: 0.08, chest: [0.12, 0.125, 0.088], waist: [0.096, 0.077], hip: [0.112, 0.085, 0.09], arm: [0.044, 0.036, 0.033, 0.024], thigh: [0.067, 0.05], calf: [0.045, 0.033], trap: 0.046 }), suit = body.wear({ arm: 0.58, neck: 1.46, hem: 0.9 });
      K.on = W.near('hips', ...TOP, 'farm0', 'farm1'); K.add(clay(suit, [-0.52, 0.8, -0.13], [0.52, 1.47, 0.14], 0.0185), null, MILK); yield;
      slacks(W, body, MILK, { leg: 0.24, fat: 0.009, tuck: 0.007 }); yield;
      wellies(W, TERRA, rubber(INK), GOLD, { top: 0.31 }); W.sides('hand', null, () => hand(K, TERRA)); yield;
      band(W, 'uarm', suit, 0.49, 0.555, 0.007, TERRA); band(W, 'uarm', suit, 0.475, 0.49, 0.009, GOLD); band(W, 'uarm', suit, 0.15, 0.2, 0.004, NAVY); belt(W, suit, 0.965, 0.915, 0.011, DARK); { const p = out(suit, [0, 0.94, 0], [0, 0, -1], 0.012); K.add(cyl(0.031, 0.031, 0.012, 20), xf(p[0], p[1], p[2], Math.PI / 2, 0, 0), GOLD); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.add(limbs([p[0] + Math.sin(a) * 0.006, p[1] + Math.cos(a) * 0.006, p[2] - 0.008], [p[0] + Math.sin(a) * 0.023, p[1] + Math.cos(a) * 0.023, p[2] - 0.007], 0.0036), null, DEEP); } } yield;
      // Down the front, a panel, wide at the chest and narrow at the belt.
      K.on = W.near('hips', ...TOP); K.add(sheet((u, v) => { const y0 = lerp(1.4, 0.965, v), w = lerp(0.15, 0.05, smooth(0.1, 1, v)); return out(suit, [0, y0, 0], way((u - 0.5) * 2 * w * TAU, 0), 0.0035 * (1 - Math.abs(u * 2 - 1) ** 8) + 0.0006); }, 18, 18), null, NAVY); for (const s of [1, -1]) K.add(tube(Array.from({ length: 11 }, (_, i) => { const v = i / 10, w = lerp(0.15, 0.05, smooth(0.1, 1, v)); return out(suit, [0, lerp(1.4, 0.965, v), 0], way(s * w * TAU, 0), 0.002); }), 0.0045, 26, 6), null, GOLD); yield;
      // A cape, for no reason that a sea star could give you.
      const back = (a, y) => { const t = clamp((1.39 - y) / 0.56, 0, 1), p = out(suit, [0, Math.max(y, 1.02), 0.004], way(a * TAU, 0), 0.013), k = 1 + 0.42 * t * t + 0.07 * Math.sin(a * TAU * 11) * t; return [p[0] * k, y, p[2] * k + 0.01]; };
      drape(W, { on: 'chest', at: back, y0: 1.385, y1: 0.83, arc: [0.26, 0.74], n: 8, nu: 48, nv: 12, o: cloth(0xb9532f), thigh: 0.11, shin: 0.1, soft: 0.1, top: 0.07 }); belt(W, suit, 1.43, 1.375, 0.013, GOLD, [0, 0.012]); yield;
      // The head: twelve arms round a face. The two that would point down into the collar are short.
      const cy = 0.208, core = egg(0, cy, 0, 0.112, 0.108, 0.088), neck = limb([0, 0.14, 0.012], [0, -0.075, 0.018], 0.046, 0.05), RAYS = Array.from({ length: 12 }, (_, i) => { const a = ((i + 0.5) / 12) * TAU, S = Math.sin(a), C = Math.cos(a), low = i === 5 || i === 6, l = low ? 0.16 : i % 2 ? 0.222 : 0.258; return { S, C, l, low, f: limb([S * 0.07, cy + C * 0.07, 0.004], [S * l, cy + C * l, 0.026], 0.037, low ? 0.02 : 0.0155) }; });
      const turn = (x, y) => ((Math.atan2(x, y - cy) / TAU + 1) % 1) * 12, star = (x, y, z) => { const i = Math.floor(turn(x, y)); let d = 9; for (const k of [11, 0, 1]) d = Math.min(d, RAYS[(i + k) % 12].f(x, y, z)); return melt(melt(core(x, y, z), d, 0.034), neck(x, y, z), 0.03); };
      const swing = RAYS.map(({ S, C, l, low }) => (low ? null : W.string({ on: 'head', pts: [0.105, 0.18, l].map((r) => [S * r, NECK + cy + C * r, lerp(0.008, 0.026, r / l)]), soft: 0.16, weight: 1.5, carry: 0.8 })));
      const on = (x, y, z) => { const r = Math.hypot(x, y - NECK - cy), t = smooth(0.1, 0.15, r), f = t > 0 && swing[Math.floor(turn(x, y - NECK)) % 12]; if (!f) return y < NECK + 0.07 ? W.neck(x, y, z) : [BONE.head, 1]; const s = f(x, y, z); return s.length > 2 ? [BONE.head, 1 - t, s[0], s[1] * t, s[2], s[3] * t] : [BONE.head, 1 - t, s[0], t]; };
      K.on = on; K.push(W.R[BONE.head]); K.add(clay(star, [-0.28, -0.08, -0.1], [0.28, cy + 0.28, 0.1], 0.0128), null, STAR);
      for (const { S, C, l, low } of RAYS) for (const [r, k] of low ? [[0.125, 0.0062]] : [[0.128, 0.0072], [0.162, 0.006], [0.193, 0.0048], [0.222, 0.0036]]) if (r < l - 0.02) { const p = onto(star, S * r, cy + C * r, -0.0006); K.add(ball(k, 9, 7), xf(...p), BUD); } K.pop(); yield;
      W.head(() => {
        const ex = 0.041, [ey] = W.P.eye; for (const s of [1, -1]) { const p = onto(star, s * ex, ey, -0.004); K.on = BONE.lids; K.add(ball(0.0215, 20, 14), xf(p[0], ey, p[2], 0, -s * 0.28, 0, 1, 1.36, 0.5), GLASS); K.add(ball(0.0064, 10, 8), xf(p[0] + 0.0075, ey + 0.0125, p[2] - 0.0102, 0, 0, 0, 1, 1.15, 0.5), { color: 0xffffff, rough: 0.2, glow: 0.4 }); K.add(ball(0.0034, 8, 6), xf(p[0] - 0.0065, ey - 0.0125, p[2] - 0.0098, 0, 0, 0, 1, 1, 0.5), { color: 0xffffff, rough: 0.2, glow: 0.3 }); K.on = BONE.head; spot(K, star, s * 0.072, cy - 0.016, 0.019, 0xe27f58, 0xc4301c, 0.5); }
        K.add(sheet((u, v) => { const t = u * 2 - 1, e = Math.sqrt(Math.max(0, 1 - t * t)); return onto(star, t * 0.0235, cy - 0.019 + 0.0035 * t * t - 0.0205 * e * v, 0.0012); }, 16, 6), null, { color: lin(0x5a1a12), rough: 0.5 }); K.add(sheet((u, v) => { const t = u * 2 - 1, e = Math.sqrt(Math.max(0, 1 - t * t)); return onto(star, t * 0.013, cy - 0.0395 + 0.0085 * e * (1 - v), 0.0024); }, 12, 3), null, { color: lin(0xf08a78), rough: 0.4 });
      });
    },
  },
  // ---- Prompt: an old computer that has gone diving. Unplugged, which does not seem to matter ------------------
  prompt: {
    name: 'Prompt', P: { sh: 0.166, hw: 0.087, eye: [0.172, -0.172] },
    *make(W) {
      const { K } = W, HOOD = cloth(0x34322f), RIB = knit(0x262421), CORD = cloth(IVORY), JEANS = denim(0x56789c), CUFF = denim(0xb4c6d6), CASE = { color: lin(0xeae0cb), rough: 0.5 }, DIM = { color: lin(0xcabfa6), rough: 0.55 }, HOLE = { color: lin(0x3a352e), rough: 0.8 }, MARK = { color: lin(0xff5a26), glow: 0.4, rough: 0.4 }, TEXT = { color: lin(0xffe9d2), glow: 0.62, rough: 0.4 }; W.flat = true;
      const body = flesh({ sh: 0.166, hw: 0.087, chest: [0.13, 0.128, 0.094], waist: [0.108, 0.088], hip: [0.116, 0.088, 0.094], arm: [0.047, 0.038, 0.035, 0.025], thigh: [0.066, 0.051], calf: [0.047, 0.034], trap: 0.05 }), top = body.wear({ neck: 1.45, hem: 0.88, fat: 0.028 });
      K.on = W.near('hips', ...TOP); K.add(clay(top, [-0.23, 0.86, -0.16], [0.23, 1.47, 0.17], 0.018), null, HOOD); yield;
      sleeve(W, [[0.03, 0.068], [0.16, 0.065], [0.3, 0.061], [0.43, 0.062], [0.5, 0.058], [0.535, 0.044]], HOOD, { fold: 0.0055 }); band(W, 'uarm', body.arm, 0.52, 0.565, 0.017, RIB); belt(W, top, 0.915, 0.872, 0.007, RIB); yield;
      // The pocket, the cords, and the hood lying down his back.
      K.on = W.near('hips', ...TOP); K.add(sheet((u, v) => { const y0 = lerp(1.075, 0.925, v), w = lerp(0.075, 0.135, smooth(0, 0.55, v)), k = 1 - Math.max(Math.abs(u * 2 - 1) ** 8, Math.abs(v * 2 - 1) ** 10); return out(top, [0, y0, 0], way((u - 0.5) * 2 * w * TAU, 0), 0.0005 + 0.009 * k); }, 22, 12), null, HOOD);
      for (const s of [1, -1]) { const p = [[s * 0.05, 1.425, -0.08], [s * 0.052, 1.36, -0.11], [s * 0.05, 1.32, -0.12], [s * 0.052, s > 0 ? 1.265 : 1.28, -0.13]].map((q) => press(top, q, 0.006)); K.add(tube(p, 0.0052, 18, 7), null, CORD); K.add(cyl(0.0068, 0.0068, 0.024, 10), xf(p[3][0], p[3][1] - 0.009, p[3][2]), { color: lin(CLAY), rough: 0.4 }); } yield;
      K.on = W.near('chest', 'sho0', 'sho1'); K.add(tube(Array.from({ length: 13 }, (_, i) => { const a = lerp(0.09, 0.91, i / 12) * TAU, b = 1 - Math.cos(a); return [Math.sin(a) * 0.098, 1.452 - 0.018 * b, -Math.cos(a) * 0.092 + 0.012 + 0.01 * b]; }), (t) => 0.026 + 0.017 * Math.sin(Math.PI * t), 40, 12), null, HOOD); K.add(clay((x, y, z) => melt(egg(0, 1.385, 0.142, 0.098, 0.07, 0.042)(x, y, z), egg(0, 1.32, 0.146, 0.05, 0.062, 0.03)(x, y, z), 0.05), [-0.11, 1.24, 0.08], [0.11, 1.47, 0.2], 0.0135), null, HOOD); yield;
      // On the chest, a friend: the same squares as above, only very small.
      { const u = 0.0142, p = out(top, [0, 1.19, 0], [0, 0, -1], 0.004), o = { color: lin(CLAY), rough: 0.7 }, put = (x, y0, w, h, c = o, l = 0) => K.add(rbox(w * u, h * u, 0.01, 0.0012, 1), xf(p[0] - x * u, p[1] + y0 * u, p[2] + 0.0025 - l, 0.09, 0, 0), c); K.on = BONE.chest; put(0, 0, 6, 4); for (const s of [1, -1]) { put(s * 3.5, -0.5, 1.1, 1); put(s * 2.25, -2.45, 0.5, 1); put(s * 1.25, -2.45, 0.5, 1); put(s * 1.75, 0.5, 0.5, 1, { color: 0x050403, rough: 0.4 }, 0.0012); } } yield;
      slacks(W, body, JEANS, { leg: 0.14, fat: 0.012, flare: 0.007 }); band(W, 'thigh', body.slacks({ leg: 0, fat: 0.0205 }), 0.67, 0.724, 0.007, CUFF); W.sides('shin', null, () => K.add(cyl(0.034, 0.034, 0.14, 18), xf(0, -0.33, 0.006), CORD)); yield;
      shoe(W, { upper: cloth(CLAY), sole: rubber(IVORY, 0.5), toe: rubber(IVORY, 0.5), lace: CORD, high: 0.062, wide: 1.06, long: 1.04, thick: 0.036, fat: 1.05 }); W.sides('hand', null, () => hand(K, rubber(IVORY, 0.45))); yield;
      // The head of somebody who has seen a great many questions.
      W.head(() => {
        const cy = 0.205, z = -0.155; K.add(cyl(0.05, 0.06, 0.12, 20), xf(0, 0.0, 0.014), HOLE); K.add(cyl(0.085, 0.11, 0.028, 26), xf(0, 0.045, 0.0), DIM);
        K.add(rbox(0.37, 0.3, 0.2, 0.03, 4), xf(0, cy, z + 0.1), CASE); K.add(rbox(0.285, 0.235, 0.16, 0.045, 3), xf(0, cy + 0.004, z + 0.255), DIM); K.add(rbox(0.316, 0.226, 0.014, 0.02, 3), xf(0, cy + 0.02, z - 0.001), DIM); K.add(rbox(0.29, 0.2, 0.03, 0.026, 4), xf(0, cy + 0.02, z - 0.002), { color: lin(0x1d1815), rough: 0.1 });
        // What it says. It is written for whoever is looking, so it runs from its right hand to its left.
        const q = z - 0.0195, mark = (pts, r, o) => K.add(tube(pts.map(([x, y]) => [x, cy + 0.02 + y, q]), r, pts.length * 4, 8), null, o); mark([[0.092, 0.05], [0.0625, 0.0275]], 0.0088, MARK); mark([[0.0625, 0.0275], [0.036, 0.007], [0.0625, -0.0135]], 0.0088, MARK); mark([[0.0625, -0.0135], [0.092, -0.036]], 0.0088, MARK); for (const [x, y] of [[0.092, 0.05], [0.092, -0.036], [0.036, 0.007]]) K.add(ball(0.0088, 10, 7), xf(x, cy + 0.02 + y, q), MARK);
        K.on = BONE.lids; K.add(rbox(0.088, 0.0185, 0.008, 0.003, 2), xf(-0.045, W.P.eye[0] + 0.0165, q), TEXT); K.on = BONE.head;
        K.add(rbox(0.1, 0.0085, 0.008, 0.002, 1), xf(-0.08, cy - 0.118, z - 0.0015), HOLE); K.add(rbox(0.02, 0.0045, 0.012, 0.002, 1), xf(-0.115, cy - 0.128, z - 0.0015), DIM); K.add(ball(0.0062, 10, 7), xf(0.14, cy - 0.118, z - 0.001), { color: lin(0x6dff9a), glow: 0.6 }); K.add(rbox(0.026, 0.014, 0.006, 0.002, 1), xf(0.1, cy - 0.118, z - 0.001), { color: lin(CLAY), rough: 0.5 });
        for (const s of [1, -1]) for (let i = 0; i < 6; i++) K.add(rbox(0.006, 0.13, 0.0085, 0.002, 1), xf(s * 0.184, cy + 0.02, z + 0.06 + i * 0.019), HOLE); for (let i = 0; i < 5; i++) K.add(rbox(0.17, 0.007, 0.006, 0.002, 1), xf(0, cy + 0.066 - i * 0.022, z + 0.334), HOLE);
      }); yield;
      W.head(() => { // Somebody to explain things to.
        const D = gloss(0xffcf2e, 0.35), y0 = 0.355, x0 = 0.088, z0 = -0.085; K.push(xf(x0, y0, z0, 0, -0.35, 0)); K.add(clay((x, y, z) => melt(melt(egg(0, 0.03, 0.006, 0.036, 0.031, 0.047)(x, y, z), egg(0, 0.05, 0.052, 0.014, 0.012, 0.02, 0)(x, y, z), 0.022), egg(0, 0.082, -0.017, 0.0275, 0.0265, 0.0275)(x, y, z), 0.012), [-0.04, -0.004, -0.05], [0.04, 0.115, 0.08], 0.0078), null, D); K.add(ball(0.0125, 12, 8), xf(0, 0.077, -0.046, 0, 0, 0, 1.05, 0.42, 1), gloss(0xf07a24, 0.4)); for (const s of [1, -1]) { K.add(ball(0.0042, 8, 6), xf(s * 0.0135, 0.0905, -0.038), GLASS); K.add(ball(0.02, 12, 8), xf(s * 0.032, 0.034, 0.012, 0.25, 0, 0, 0.42, 0.8, 1.25), D); } K.pop();
      }); yield;
      { const pts = [[0.07, 1.57, 0.165], [0.12, 1.5, 0.235], [0.14, 1.36, 0.25], [0.145, 1.2, 0.245], [0.14, 1.05, 0.235]]; K.on = W.string({ on: 'head', pts, soft: 0.07, weight: 5 }); K.add(tube(pts, 0.0095, 40, 8), null, rubber(INK)); K.add(rbox(0.036, 0.046, 0.024, 0.006, 2), xf(0.14, 1.032, 0.235), rubber(INK)); for (const s of [1, -1]) K.add(rbox(0.0055, 0.026, 0.0025, 0.0008, 1), xf(0.14 + s * 0.0085, 0.999, 0.235), BRASS); }
    },
  },
};
// A short rod with round ends.
function limbs(a, b, r) { return tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b], r, 4, 6); }
