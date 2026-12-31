// Every gun, knife and pick-up, built from the geometry kit. Barrels point along -Z,
// up is +Y, and the origin sits in the palm of the right hand.
import * as THREE from 'three';
import { ball, box, cyl, dome, Kit, lathe, LOOK, pill, profile, rbox, ring, tube, xf } from './kit.js';
import { rng } from './util.js';

const Q = -Math.PI / 2, TAU = Math.PI * 2;
// Round section along the barrel, from z=a (back) to z=b (front).
const bar = (K, r0, r1, a, b, y, o, seg = 16, x = 0, open = false) => K.add(cyl(r0, r1, a - b, seg, open), xf(x, y, (a + b) / 2, Q, 0, 0), o);
const slab = (K, w, h, l, x, y, z, o, r = 0.006, rx = 0, ry = 0, rz = 0) => K.add(rbox(w, h, l, r, 2), xf(x, y, z, rx, ry, rz), o);
const hoop = (K, r, t, z, y, o, seg = 20) => K.add(ring(r, t, seg, 6), xf(0, y, z), o);
const side = (K, pts, w, x, y, z, o, bevel = 0.004, holes = []) => K.add(profile(pts, w, bevel, holes), xf(x, y, z), o);

// Colours are linear light. Gold swaps every surface for polished or engraved gold, with a little pearl.
// Rainbow is the winner's knife turned into a gun: shifting enamel, pearl grips, pale gold fittings.
// The season finishes: a skin (a look of its own), metal for the working parts and the trim, and something pale or dark for the grips.
const SEASONS = {
  frost: { steel: 0xb8cfe4, dark: 0x0a1c38, trim: 0xe4f0fc, grip: 0xe6f0f8 }, bloom: { steel: 0xe8b8a4, dark: 0x3a0a1c, trim: 0xf08a62, grip: 0xfae6d4 },
  lagoon: { steel: 0xc8dcd8, dark: 0x04303c, trim: 0xffc24a, grip: 0xf6eedc }, lantern: { steel: 0x5a5878, dark: 0x0a0818, trim: 0x8a78c0, grip: 0x1c1638, night: true },
  taffy: { steel: 0xf2c2cc, dark: 0x45102a, trim: 0xffdcae, grip: 0xfff2e4 }, thunder: { steel: 0x7c8896, dark: 0x0b0f16, trim: 0xffbe2a, grip: 0x141a22, night: true },
  starfall: { steel: 0xaab6e4, dark: 0x060a2c, trim: 0xffc04a, grip: 0x0c1450, night: true }, ember: { steel: 0x4c4440, dark: 0x0b0706, trim: 0xd8682c, grip: 0x1a100c, night: true },
};
// The shop's finishes, and the one that comes with Couch+, are put together from surfaces other things have already: bath-toy rubber, light
// tubes on black, mother-of-pearl with rose gold, a ship's planks, and buttoned leather. fit: what a gun has in place of the usual parts.
const TUBE = (color) => ({ color, look: LOOK.lit, rough: 0.2, uv: [0.3, 1] }), BEAK = { color: 0xff3806, rough: 0.24 };
Object.assign(SEASONS, {
  duck: { skin: { color: 0xffa005, rough: 0.2 }, steel: BEAK, dark: { color: 0x1c0a04, rough: 0.3 }, trim: BEAK, grip: { color: 0xff8a02, rough: 0.4, look: LOOK.rubber } },
  neon: { skin: { color: 0x0b0716, metal: 0.6, rough: 0.16 }, steel: 0x34345a, dark: 0x05040c, trim: TUBE(0x08d8ff), grip: 0x0e0a1e, night: true, fit: { stripe: TUBE(0xff0c62), rope: TUBE(0xff0c62), wood: { color: 0x1a0f36, metal: 0.4, rough: 0.2 } } },
  nacre: { skin: { color: 0xe6c2d8, look: LOOK.pearl, rough: 0.12 }, steel: 0xf2bfae, dark: 0x4c2030, trim: 0xffab92, grip: 0xffe9ee },
  galleon: { skin: { color: 0x260d04, look: LOOK.wood, uv: [0.6, 4] }, steel: 0x3c4246, dark: { color: 0x101214, metal: 0.7, rough: 0.5 }, trim: 0xd99a3c, grip: { color: 0x4a1f09, look: LOOK.wood, uv: [0.5, 3] }, fit: { rope: { color: 0xbfa577, rough: 0.95, look: LOOK.rubber }, stripe: { color: 0x8c0f0c, rough: 0.5 } } },
  sofa: { skin: { color: 0x3a0c04, rough: 0.42, look: LOOK.rubber }, steel: 0xb98a4a, dark: 0x1c0e08, trim: 0xe0a84c, grip: { color: 0x0a2a1a, rough: 0.8, look: LOOK.rubber }, fit: { stripe: { color: 0xe6cfa0, rough: 0.6 } } },
});
const made_of = (v, o) => (typeof v === 'number' ? { color: v, ...o } : v);
const seasonal = (id) => { const T = SEASONS[id]; return { skin: T.skin || { color: 0xffffff, look: LOOK[id], rough: 0.12 }, steel: made_of(T.steel, { metal: 1, rough: 0.18 }), dark: made_of(T.dark, { metal: 0.7, rough: 0.3 }), trim: made_of(T.trim, { metal: 1, rough: 0.16 }), grip: made_of(T.grip, T.night ? { rough: 0.4, look: LOOK.rubber } : { rough: 0.24, look: LOOK.pearl }) }; };
const GOLD = { color: 0xffb23c, metal: 1, rough: 0.2 }, SHINE = { color: 0xffffff, look: LOOK.rainbow, rough: 0.14, metal: 0.5 };
// What something bigger is made of in a finish: its shell, its fittings and its dark parts. Bells and suits.
// plain: your own brass-yellow paint, for a bell that nobody is riding in.
export const coat = (f) => { if (!SEASONS[f]) return { shell: f === 'plain' ? { color: 0xd98a16, rough: 0.34, metal: 0.25, look: LOOK.paint } : f === 'rainbow' ? SHINE : { color: 0xffa01e, metal: 0.88, rough: 0.2 }, trim: f === 'gold' ? { color: 0xffe0a0, metal: 1, rough: 0.12 } : { color: 0xffc865, metal: 1, rough: 0.14 }, dark: { color: 0x0d0f10, metal: 0.6, rough: 0.45 } }; const { skin, trim, dark } = seasonal(f); return { shell: skin, trim, dark }; };
function paint(finish, enamel) {
  if (SEASONS[finish]) { const { skin, steel, dark, trim, grip: g } = seasonal(finish); return { steel, dark, brass: trim, enamel: skin, stripe: trim, wood: SEASONS[finish].night ? skin : g, rope: trim, leather: g, rubber: dark, ...SEASONS[finish].fit }; }
  if (finish === 'rainbow') {
    const r = { color: 0xffffff, look: LOOK.rainbow, rough: 0.14, metal: 0.5 }, p = { color: 0xf6f0ea, look: LOOK.pearl, rough: 0.2 }, g = { color: 0xffc865, metal: 1, rough: 0.14 };
    return { steel: { color: 0xd8dcec, metal: 1, rough: 0.15 }, dark: { color: 0x1c1638, metal: 0.8, rough: 0.28 }, brass: g, enamel: r, stripe: g, wood: p, rope: { color: 0xffb23c, metal: 1, rough: 0.3 }, leather: p, rubber: { color: 0x1c1638, metal: 0.6, rough: 0.4 } };
  }
  if (finish) {
    const g = { color: 0xffb23c, metal: 1, rough: 0.2, look: LOOK.gold }, s = { color: 0xffc865, metal: 1, rough: 0.16 };
    return { steel: s, dark: { color: 0xb87414, metal: 1, rough: 0.3 }, brass: { color: 0xffe0a0, metal: 1, rough: 0.12 }, enamel: g, stripe: { color: 0xf4ead8, rough: 0.2, look: LOOK.pearl }, wood: { color: 0xff9f1e, metal: 1, rough: 0.27 }, rope: g, leather: { color: 0xf0e8dc, rough: 0.25, look: LOOK.pearl }, rubber: { color: 0xb87414, metal: 1, rough: 0.34 } };
  }
  return {
    steel: { color: 0x565d61, metal: 1, rough: 0.27 }, dark: { color: 0x0c0e10, metal: 0.6, rough: 0.4 }, brass: { color: 0xd9a548, metal: 1, rough: 0.24 },
    enamel: { color: enamel, metal: 0.12, rough: 0.24 }, stripe: { color: 0xe9e2cf, rough: 0.3 }, wood: { color: 0x3a1809, rough: 0.34, look: LOOK.rubber }, rope: { color: 0xbfa577, rough: 0.95, look: LOOK.rubber },
    leather: { color: 0x220d05, rough: 0.55, look: LOOK.rubber }, rubber: { color: 0x101314, rough: 0.75, look: LOOK.rubber },
  };
}
const TAG = { rough: 0.45, tint: 1 };   // the loot-grade band, coloured per gun

// Shared trigger and guard.
function trigger(K, P, z, y = 0.022) {
  K.add(tube([[0, y, z - 0.012], [0, y - 0.034, z - 0.02], [0, y - 0.04, z - 0.045], [0, y - 0.034, z - 0.066], [0, y + 0.004, z - 0.074]], 0.0042, 18, 6), null, P.dark);
  K.add(tube([[0, y + 0.004, z - 0.04], [0, y - 0.014, z - 0.046], [0, y - 0.026, z - 0.04]], 0.0036, 8, 6), null, P.brass);
}
function grip(K, P, o = {}) {
  const w = o.w ?? 0.034, h = o.h ?? 0.115, lean = o.lean ?? 0.3;
  side(K, [[0.022, 0.03], [-0.026, 0.03], [-0.03 - h * lean * 0.55, -h * 0.55], [-0.03 - h * lean, -h], [0.012 - h * lean, -h - 0.006], [0.014 - h * lean * 0.4, -h * 0.45], [0.02, -0.01]], w, 0, 0, 0, P.wood, 0.011);
  for (const s of [1, -1]) K.add(cyl(0.0052, 0.0052, 0.003, 10), xf(s * w * 0.5, -0.03, 0.012, 0, 0, Q), P.brass);
}

// Each builder returns where hands, sights, muzzle and ejected cases go.
export const BUILD = {
  // Snub brass pistol with an enamel frame and a fishtail hammer.
  minnow(K, P) {
    K.into('body'); grip(K, P);
    side(K, [[0.150, 0.066], [0.150, 0.040], [0.074, 0.032], [0.06, 0.018], [0.0, 0.016], [-0.034, 0.03], [-0.046, 0.05], [-0.046, 0.066]], 0.028, 0, 0, 0, P.enamel, 0.005);
    trigger(K, P, -0.01, 0.024);
    bar(K, 0.0098, 0.0098, -0.13, -0.196, 0.083, P.steel, 14); hoop(K, 0.0098, 0.0028, -0.194, 0.083, P.brass);
    bar(K, 0.0062, 0.0062, -0.15, -0.1965, 0.083, { color: 0x050505, rough: 0.9 }, 10);
    slab(K, 0.031, 0.011, 0.036, 0, 0.052, -0.118, TAG, 0.003);
    K.add(profile([[-0.044, 0.07], [-0.058, 0.09], [-0.066, 0.106], [-0.056, 0.1], [-0.05, 0.108], [-0.036, 0.09], [-0.034, 0.072]], 0.009, 0.002), null, P.dark);
    K.into('slide');
    side(K, [[0.156, 0.068], [0.162, 0.076], [0.158, 0.098], [0.146, 0.104], [-0.036, 0.104], [-0.044, 0.096], [-0.044, 0.068]], 0.031, 0, 0, 0, P.brass, 0.006);
    for (let i = 0; i < 6; i++) slab(K, 0.0325, 0.022, 0.0028, 0, 0.087, 0.03 - i * 0.0078, P.dark, 0.001, 0.2);
    slab(K, 0.0324, 0.012, 0.04, 0.0006, 0.095, -0.052, P.dark, 0.002);
    K.add(rbox(0.004, 0.011, 0.009, 0.0015, 2), xf(0, 0.109, -0.142), { color: 0xffe28a, glow: 0.3 }); for (const s of [1, -1]) slab(K, 0.006, 0.009, 0.007, s * 0.0072, 0.108, 0.034, P.dark, 0.001);
    K.into('mag'); side(K, [[0.008, 0.02], [-0.026, 0.02], [-0.062, -0.118], [-0.062, -0.127], [-0.016, -0.127], [-0.016, -0.118]], 0.022, 0, 0, 0.004, P.dark, 0.003);
    return { fore: [0.004, -0.028, -0.02], foreRot: [0.25, -0.5, 0.3], sight: [0, 0.114, 0.035], muzzle: [0, 0.083, -0.2], eject: [0.018, 0.098, -0.05], len: 0.25, hold: 'pistol' };
  },

  // Tube-steel submachine gun fed from a sardine tin on its side.
  sprat(K, P) {
    K.into('body'); grip(K, P, { lean: 0.2 }); trigger(K, P, -0.012, 0.03);
    bar(K, 0.0245, 0.0245, 0.085, -0.175, 0.066, P.enamel, 20); for (const z of [0.08, -0.028, -0.168]) hoop(K, 0.0245, 0.0032, z, 0.066, P.brass);
    slab(K, 0.03, 0.03, 0.13, 0, 0.036, -0.03, P.dark, 0.004);
    bar(K, 0.0195, 0.0195, -0.175, -0.285, 0.066, P.steel, 18); bar(K, 0.0105, 0.0105, -0.285, -0.33, 0.066, P.dark, 14); hoop(K, 0.0112, 0.0034, -0.328, 0.066, P.brass);
    for (let i = 0; i < 4; i++) for (let a = 0; a < 6; a++) { const t = (a / 6) * TAU + (i % 2) * 0.52; K.add(cyl(0.0056, 0.0056, 0.003, 8), xf(Math.cos(t) * 0.0192, 0.066 + Math.sin(t) * 0.0192, -0.195 - i * 0.024, 0, 0, t + Q), { color: 0x040505, rough: 0.9 }); }
    slab(K, 0.036, 0.034, 0.052, -0.034, 0.066, -0.092, P.dark, 0.004); slab(K, 0.0045, 0.0365, 0.054, -0.05, 0.066, -0.092, TAG, 0.001);
    K.add(tube([[0, 0.066, 0.08], [0, 0.066, 0.17], [0, 0.056, 0.205], [0, 0.0, 0.215], [0, -0.052, 0.21]], 0.0072, 22, 8), null, P.steel); K.add(tube([[0, 0.03, 0.03], [0, 0.026, 0.12], [0, 0.0, 0.205]], 0.0056, 14, 7), null, P.steel); slab(K, 0.032, 0.118, 0.016, 0, 0.006, 0.217, P.leather, 0.007);
    K.add(ring(0.0105, 0.0024, 16, 6), xf(0, 0.106, 0.048), P.dark); K.add(cyl(0.0022, 0.0022, 0.012, 6), xf(0, 0.0945, 0.048), P.dark); slab(K, 0.004, 0.022, 0.006, 0, 0.098, -0.155, P.dark, 0.001); K.add(ball(0.0032, 8, 6), xf(0, 0.108, -0.155), { color: 0xff7a40, glow: 0.35 });
    slab(K, 0.003, 0.016, 0.052, 0.0236, 0.07, -0.058, { color: 0x060606, rough: 0.8 }, 0.001);
    K.into('bolt'); bar(K, 0.0045, 0.0045, 0.012, -0.012, 0.0, P.brass, 8, 0); K.add(cyl(0.004, 0.004, 0.03, 8), xf(0.014, 0, 0, 0, 0, Q), P.brass); K.add(ball(0.0088, 12, 8), xf(0.032, 0, 0), P.brass);
    K.into('mag'); // the tin: rounded, ribbed, with its key still on
    K.add(rbox(0.128, 0.05, 0.074, 0.021, 3), xf(-0.112, 0.066, -0.092), { ...P.steel, rough: 0.2 }); K.add(rbox(0.1, 0.0535, 0.05, 0.016, 2), xf(-0.112, 0.066, -0.092), P.enamel.look ? P.enamel : { ...P.enamel, color: 0xc08a06 }); K.add(rbox(0.086, 0.0545, 0.018, 0.006, 2), xf(-0.112, 0.066, -0.092), P.enamel.look ? P.stripe : { color: 0x700a05, rough: 0.35 });
    for (const x of [-0.074, -0.15]) K.add(rbox(0.004, 0.0525, 0.077, 0.002, 1), xf(x, 0.066, -0.092), P.steel); K.add(ring(0.011, 0.0022, 14, 6), xf(-0.186, 0.074, -0.092, 0, Math.PI / 2, 0), P.brass); K.add(cyl(0.0028, 0.0028, 0.05, 7), xf(-0.178, 0.066, -0.092, Q, 0, 0), P.brass);
    return { fore: [0, 0.048, -0.232], foreRot: [0.1, 0, 0], sight: [0, 0.106, 0.075], muzzle: [0, 0.066, -0.335], eject: [0.028, 0.072, -0.058], bolt: [0.022, 0.078, -0.02], len: 0.55, hold: 'long' };
  },

  // Long-billed rifle in hull enamel with a white boot stripe.
  marlin(K, P) {
    K.into('body'); grip(K, P, { lean: 0.36 }); trigger(K, P, -0.014, 0.03);
    side(K, [[0.17, 0.10], [0.196, 0.086], [0.196, 0.046], [0.11, 0.028], [-0.045, 0.03], [-0.085, 0.044], [-0.085, 0.09], [-0.06, 0.102]], 0.04, 0, 0, 0, P.enamel, 0.007);
    side(K, [[0.19, 0.074], [0.19, 0.066], [-0.084, 0.066], [-0.084, 0.074]], 0.0412, 0, 0, 0, P.stripe, 0.0005);
    side(K, [[-0.078, 0.084], [-0.13, 0.082], [-0.262, 0.076], [-0.288, 0.066], [-0.294, -0.052], [-0.278, -0.062], [-0.22, -0.02], [-0.13, 0.032], [-0.078, 0.044]], 0.036, 0, 0, 0, P.wood, 0.012); side(K, [[-0.284, 0.074], [-0.298, 0.07], [-0.304, -0.058], [-0.284, -0.066]], 0.038, 0, 0, 0, P.brass, 0.004);
    side(K, [[0.196, 0.094], [0.40, 0.084], [0.415, 0.074], [0.40, 0.05], [0.196, 0.042]], 0.042, 0, 0, 0, P.wood, 0.012);
    for (let i = 0; i < 6; i++) for (const s of [1, -1]) slab(K, 0.003, 0.018, 0.013, s * 0.0205, 0.068, -0.23 - i * 0.027, P.dark, 0.001);
    hoop(K, 0.024, 0.0045, -0.202, 0.068, P.brass); hoop(K, 0.0205, 0.0042, -0.402, 0.068, P.brass);
    bar(K, 0.0125, 0.0092, -0.4, -0.56, 0.07, P.steel, 16); bar(K, 0.0148, 0.0112, -0.55, -0.62, 0.07, P.dark, 16); hoop(K, 0.0126, 0.003, -0.555, 0.07, P.brass); bar(K, 0.006, 0.006, -0.6, -0.6215, 0.07, { color: 0x040404, rough: 0.9 }, 10);
    side(K, [[0.555, 0.084], [0.47, 0.09], [0.40, 0.108], [0.41, 0.088], [0.555, 0.076]], 0.006, 0, 0, 0, P.enamel, 0.002);   // sail-fin front sight
    slab(K, 0.0036, 0.017, 0.007, 0, 0.116, -0.402, { color: 0xffe28a, glow: 0.3 }, 0.001);
    side(K, [[0.17, 0.10], [0.17, 0.106], [-0.05, 0.106], [-0.05, 0.10]], 0.018, 0, 0, 0, P.dark, 0.002); K.add(ring(0.0125, 0.003, 20, 6), xf(0, 0.124, 0.03), P.dark); slab(K, 0.02, 0.01, 0.014, 0, 0.109, 0.03, P.dark, 0.002);
    slab(K, 0.042, 0.024, 0.02, 0, 0.066, -0.176, TAG, 0.002); slab(K, 0.003, 0.02, 0.062, 0.0205, 0.082, -0.062, { color: 0x060606, rough: 0.8 }, 0.001);
    K.into('bolt'); K.add(cyl(0.0042, 0.0042, 0.026, 8), xf(0.012, 0, 0, 0, 0, Q), P.steel); K.add(pill(0.007, 0.012, 8), xf(0.026, 0, 0, Q, 0, 0), P.brass);
    K.into('mag'); side(K, [[0.128, 0.045], [0.072, 0.045], [0.066, -0.03], [0.082, -0.094], [0.108, -0.138], [0.158, -0.116], [0.134, -0.068], [0.126, -0.02]], 0.027, 0, 0, 0, P.dark, 0.004); for (let i = 0; i < 3; i++) side(K, [[0.13 + i * 0.006, -0.02 - i * 0.032], [0.073 + i * 0.007, -0.026 - i * 0.034], [0.074 + i * 0.007, -0.032 - i * 0.034], [0.132 + i * 0.006, -0.026 - i * 0.032]], 0.0285, 0, 0, 0, P.brass, 0.001);
    return { fore: [0, 0.04, -0.29], foreRot: [0, 0, 0], sight: [0, 0.124, 0.075], muzzle: [0, 0.07, -0.625], eject: [0.024, 0.084, -0.06], bolt: [0.02, 0.084, -0.02], len: 0.92, hold: 'long' };
  },

  // Fat-mouthed pump gun with a rope-bound slide.
  grouper(K, P) {
    K.into('body'); grip(K, P, { lean: 0.42, h: 0.1 }); trigger(K, P, -0.012, 0.03);
    side(K, [[0.12, 0.112], [0.135, 0.10], [0.135, 0.036], [-0.04, 0.03], [-0.07, 0.05], [-0.07, 0.094], [-0.04, 0.112]], 0.046, 0, 0, 0, P.enamel, 0.009);
    side(K, [[-0.062, 0.09], [-0.12, 0.076], [-0.27, 0.056], [-0.282, 0.046], [-0.286, -0.076], [-0.268, -0.086], [-0.19, -0.032], [-0.1, 0.018], [-0.062, 0.036]], 0.042, 0, 0, 0, P.wood, 0.014); side(K, [[-0.276, 0.054], [-0.292, 0.05], [-0.297, -0.082], [-0.274, -0.09]], 0.044, 0, 0, 0, P.rubber, 0.005);
    bar(K, 0.0205, 0.0205, -0.13, -0.5, 0.086, P.steel, 20); K.add(lathe([[0.0205, 0], [0.0215, 0.03], [0.026, 0.055], [0.034, 0.072], [0.036, 0.078], [0.031, 0.079], [0.024, 0.06], [0.0165, 0.03]], 22), xf(0, 0.086, -0.488, Q, 0, 0), P.brass); bar(K, 0.0165, 0.0165, -0.5, -0.53, 0.086, { color: 0x040404, rough: 0.9 }, 14);
    bar(K, 0.0125, 0.0125, -0.13, -0.44, 0.048, P.dark, 14); for (const z of [-0.15, -0.44]) { hoop(K, 0.0225, 0.004, z, 0.086, P.brass); hoop(K, 0.0145, 0.0036, z, 0.048, P.brass); }
    slab(K, 0.048, 0.03, 0.022, 0, 0.076, -0.106, TAG, 0.002); slab(K, 0.003, 0.028, 0.07, 0.0235, 0.082, -0.052, { color: 0x060606, rough: 0.8 }, 0.001); K.add(ball(0.0056, 10, 8), xf(0, 0.115, -0.47), P.brass); slab(K, 0.012, 0.006, 0.09, 0, 0.1145, -0.03, P.dark, 0.002);
    for (let i = 0; i < 4; i++) { const z = 0.034 - i * 0.026; K.add(cyl(0.0088, 0.0088, 0.04, 12), xf(-0.033, 0.07, z), P.enamel.look ? P.stripe : { color: 0x7a0b06, rough: 0.4 }); K.add(cyl(0.0094, 0.0094, 0.01, 12), xf(-0.033, 0.052, z), P.brass); } slab(K, 0.012, 0.014, 0.112, -0.027, 0.07, -0.005, P.leather, 0.003);
    K.into('pump'); bar(K, 0.0215, 0.0235, 0.055, -0.055, 0, P.wood, 18); for (let i = 0; i < 8; i++) K.add(ring(0.0232, 0.0046, 18, 6), xf(0, 0, 0.032 - i * 0.0092, 0, 0, 0), P.rope); for (const z of [0.052, -0.053]) K.add(ring(0.0225, 0.0036, 18, 6), xf(0, 0, z), P.brass);
    return { fore: [0, 0.028, -0.27], foreRot: [0, 0, 0], sight: [0, 0.122, 0.07], muzzle: [0, 0.086, -0.57], eject: [0.026, 0.084, -0.05], pump: [0, 0.05, -0.27], len: 0.87, hold: 'long' };
  },

  // Slim bolt-action under a brass ship's telescope.
  longfin(K, P) {
    K.into('body'); grip(K, P, { lean: 0.5, h: 0.092 }); trigger(K, P, -0.014, 0.026);
    side(K, [[0.17, 0.066], [0.36, 0.062], [0.52, 0.056], [0.53, 0.046], [0.36, 0.03], [0.16, 0.018], [-0.05, 0.02], [-0.1, 0.03], [-0.2, -0.01], [-0.292, -0.074], [-0.306, -0.066], [-0.306, 0.05], [-0.29, 0.066], [-0.16, 0.072], [-0.11, 0.058], [-0.06, 0.066]], 0.04, 0, 0, 0, P.wood, 0.013); side(K, [[-0.298, 0.064], [-0.314, 0.06], [-0.316, -0.072], [-0.298, -0.08]], 0.042, 0, 0, 0, P.brass, 0.005);
    side(K, [[0.17, 0.092], [0.18, 0.066], [-0.075, 0.062], [-0.085, 0.078], [-0.07, 0.092]], 0.034, 0, 0, 0, P.enamel, 0.007);
    bar(K, 0.0135, 0.0098, -0.165, -0.76, 0.08, P.steel, 16); bar(K, 0.0155, 0.0155, -0.745, -0.83, 0.08, P.brass, 16); for (let i = 0; i < 3; i++) hoop(K, 0.0152, 0.0028, -0.765 - i * 0.022, 0.08, P.dark); bar(K, 0.0072, 0.0072, -0.81, -0.8315, 0.08, { color: 0x040404, rough: 0.9 }, 10);
    for (const z of [-0.24, -0.47]) { hoop(K, 0.019, 0.004, z, 0.07, P.brass); } slab(K, 0.0365, 0.028, 0.022, 0, 0.077, -0.15, TAG, 0.002); side(K, [[0.77, 0.094], [0.72, 0.108], [0.66, 0.094]], 0.005, 0, 0, 0, P.enamel, 0.0015);
    // The telescope: three brass draws, leather between, glass at both ends.
    const y = 0.134; bar(K, 0.0185, 0.0185, 0.03, -0.1, y, P.leather, 22); bar(K, 0.0165, 0.0165, 0.085, 0.03, y, P.brass, 22); bar(K, 0.0225, 0.0225, -0.1, -0.19, y, P.brass, 22); bar(K, 0.0205, 0.0225, 0.108, 0.085, y, P.brass, 22);
    for (const [z, r] of [[0.03, 0.019], [-0.1, 0.0228], [-0.188, 0.0232], [0.106, 0.0208], [-0.035, 0.0192]]) hoop(K, r, 0.003, z, y, P.brass); K.add(cyl(0.0205, 0.0205, 0.002, 22), xf(0, y, -0.1885, Q, 0, 0), { color: 0x0b3038, rough: 0.04, look: LOOK.glass }); K.add(cyl(0.0178, 0.0178, 0.002, 22), xf(0, y, 0.1085, Q, 0, 0), { color: 0x0a1c20, rough: 0.04, look: LOOK.glass });
    for (const z of [0.0, -0.13]) { slab(K, 0.016, 0.032, 0.016, 0, 0.105, z, P.dark, 0.003); } K.add(cyl(0.0088, 0.0088, 0.016, 14), xf(0, y + 0.024, -0.036), P.brass);
    K.into('bolt'); bar(K, 0.0088, 0.0088, 0.05, -0.03, 0, P.steel, 12); K.add(tube([[0, 0, 0.036], [0.022, -0.006, 0.036], [0.042, -0.024, 0.04]], 0.0046, 12, 7), null, P.steel); K.add(ball(0.0115, 14, 10), xf(0.046, -0.029, 0.041), P.brass);
    K.into('mag'); side(K, [[0.13, 0.03], [0.06, 0.03], [0.062, -0.022], [0.126, -0.03]], 0.026, 0, 0, 0, P.dark, 0.004);
    return { fore: [0, 0.024, -0.3], foreRot: [0, 0, 0], sight: [0, 0.134, 0.16], muzzle: [0, 0.08, -0.835], eject: [0.022, 0.092, -0.03], bolt: [0.004, 0.084, 0.03], len: 1.15, hold: 'long' };
  },

  // A torpedo tube with a mako painted on it, jaws and all. What it fires looks out of the mouth.
  mako(K, P) {
    const y = 0.112, blue = P.enamel, belly = { color: 0xe4dfd0, rough: 0.34 }, tooth = { color: 0xfff8ea, rough: 0.2 }, black = { color: 0x050607, rough: 0.7 }, half = (r0, r1, l, a, b) => new THREE.CylinderGeometry(r1, r0, l, 22, 1, true, a, b);
    K.into('body'); grip(K, P, { lean: 0.3, h: 0.108 }); trigger(K, P, -0.012, 0.03); slab(K, 0.034, 0.03, 0.12, 0, 0.044, -0.02, P.dark, 0.006);
    // The tube: blue above, pale below, ribbed in brass, open behind.
    bar(K, 0.054, 0.054, 0.24, -0.47, y, blue, 26); K.add(half(0.0548, 0.0548, 0.66, Math.PI * 0.62, Math.PI * 0.76), xf(0, y, -0.135, Q, 0, 0), belly); for (const z of [0.232, 0.06, -0.19, -0.45]) hoop(K, 0.0545, 0.0048, z, y, P.brass, 28); bar(K, 0.0575, 0.0575, -0.095, -0.13, y, TAG, 26);
    K.add(lathe([[0.05, 0], [0.056, 0.012], [0.05, 0.05], [0.066, 0.1], [0.07, 0.104], [0.062, 0.104], [0.044, 0.05]], 26), xf(0, y, 0.23, -Q, 0, 0), P.dark);
    // Its head: a lower jaw, a snout over it, eyes, and gills down the sides.
    K.add(lathe([[0.054, 0], [0.062, 0.04], [0.067, 0.085], [0.066, 0.118], [0.058, 0.122], [0.05, 0.09], [0.046, 0.0]], 28), xf(0, y, -0.465, Q, 0, 0), blue); K.add(new THREE.LatheGeometry([[0.0552, 0], [0.0632, 0.04], [0.0682, 0.085], [0.0672, 0.1185]].map(([r, h]) => new THREE.Vector2(r, h)), 22, Math.PI * 0.62, Math.PI * 0.76), xf(0, y, -0.465, Q, 0, 0), belly);
    K.add(ball(0.06, 22, 14), xf(0, y + 0.034, -0.56, 0.1, 0, 0, 0.98, 0.56, 1.72), blue); K.add(ball(0.05, 16, 10), xf(0, y + 0.022, -0.594, 0.1, 0, 0, 0.94, 0.42, 1.4), belly); bar(K, 0.05, 0.05, -0.5, -0.565, y, black, 20);
    for (const s of [1, -1]) { K.add(ball(0.0135, 14, 10), xf(s * 0.056, y + 0.038, -0.545, 0, 0, 0, 0.62, 1, 1), tooth); K.add(ball(0.0095, 12, 8), xf(s * 0.0615, y + 0.038, -0.549, 0, 0, 0, 0.6, 1, 1), black); K.add(ball(0.003, 6, 5), xf(s * 0.0668, y + 0.0415, -0.553), { color: 0xffffff, glow: 0.3 }); for (let i = 0; i < 4; i++) slab(K, 0.004, 0.036 - i * 0.003, 0.0055, s * 0.0535, y + 0.004, -0.41 + i * 0.019, black, 0.0015, 0.32); }
    for (let i = 0; i < 13; i++) { const a = 0.12 - (i / 12) * (Math.PI + 0.24); K.add(cyl(0.0088, 0.0004, 0.036, 6), xf(Math.cos(a) * 0.0595, y + Math.sin(a) * 0.0595, -0.6, -Q, 0, 0, 1, 1, 0.7), tooth); } for (let i = 0; i < 13; i++) { const x = -0.048 + i * 0.008, z = -0.658 + x * x * 24, l = i % 2 ? 0.026 : 0.034; K.add(cyl(0.0082, 0.0004, l, 6), xf(x, y + 0.017 - l / 2, z, Math.PI, 0, 0, 1, 1, 0.65), tooth); }
    // Fins: one in front to aim over, two for the hands to keep clear of, and a tail behind the shoulder.
    side(K, [[0.40, y + 0.05], [0.325, y + 0.092], [0.314, y + 0.09], [0.326, y + 0.05]], 0.007, 0, 0, 0, blue, 0.002); slab(K, 0.0036, 0.006, 0.006, 0, y + 0.094, -0.319, { color: 0xffe28a, glow: 0.3 }, 0.001);
    for (const s of [1, -1]) K.add(profile([[0.0, 0.0], [0.075, 0.012], [0.052, 0.075], [0.04, 0.078], [0.03, 0.02]], 0.007, 0.002), xf(s * 0.046, y - 0.012, -0.14, 0, 0, -s * 1.92), blue);
    side(K, [[-0.17, y + 0.045], [-0.262, y + 0.142], [-0.276, y + 0.138], [-0.25, y + 0.045]], 0.0085, 0, 0, 0, blue, 0.0025); side(K, [[-0.18, y - 0.045], [-0.25, y - 0.102], [-0.262, y - 0.098], [-0.245, y - 0.045]], 0.0085, 0, 0, 0, blue, 0.0025); slab(K, 0.06, 0.035, 0.13, 0, y - 0.066, 0.13, P.leather, 0.014);
    // The ring to look through, and a strap of rope for the other hand.
    K.add(ring(0.0165, 0.0032, 22, 7), xf(0, y + 0.092, 0.03), P.brass); slab(K, 0.0045, 0.026, 0.009, 0, y + 0.066, 0.03, P.brass, 0.002); for (let i = 0; i < 7; i++) hoop(K, 0.0552, 0.0052, -0.245 - i * 0.0094, y, P.rope, 24);
    K.into('mag'); K.push(xf(0, y, -0.505)); PROPS.torp(K); K.pop();
    return { fore: [0, 0.046, -0.275], foreRot: [0, 0, 0], sight: [0, y + 0.092, 0.075], muzzle: [0, y, -0.62], eject: [0, y, 0.33], len: 1.02, hold: 'long', mouth: true };
  },

  // Everyday oyster knife.
  shucker(K, P) {
    K.into('body'); K.add(lathe([[0, -0.062], [0.012, -0.06], [0.0165, -0.045], [0.0155, -0.01], [0.0175, 0.02], [0.013, 0.036], [0.0105, 0.04], [0, 0.04]], 18), xf(0, 0, 0, Q, 0, 0), P.wood);
    K.add(cyl(0.023, 0.023, 0.005, 20), xf(0, 0, -0.043, Q, 0, 0), P.brass); K.add(cyl(0.0085, 0.0075, 0.02, 12), xf(0, 0, -0.055, Q, 0, 0), P.brass); K.add(ball(0.0068, 10, 8), xf(0, 0, 0.063), P.brass);
    side(K, [[0.06, 0.012], [0.12, 0.016], [0.158, 0.012], [0.178, 0.001], [0.16, -0.01], [0.12, -0.014], [0.06, -0.011]], 0.0075, 0, 0, 0, { ...P.steel, rough: 0.22 }, 0.0032);
    return { muzzle: [0, 0, -0.18], len: 0.24, hold: 'knife' };
  },

  // The winner's knife: a swept, gill-slotted blade that never settles on one colour.
  rainbow(K) {
    const R = { color: 0xffffff, look: LOOK.rainbow, rough: 0.14, metal: 0.5 }, G = { color: 0xffc865, metal: 1, rough: 0.14 }, E = { color: 0xffb23c, metal: 1, look: LOOK.gold }, W = { color: 0xf6f0ea, look: LOOK.pearl, rough: 0.2 };
    K.into('body');
    side(K, [[0.052, 0.021], [0.1, 0.0245], [0.15, 0.03], [0.2, 0.043], [0.247, 0.066], [0.262, 0.078], [0.256, 0.05], [0.24, 0.018], [0.212, -0.008], [0.17, -0.024], [0.12, -0.0275], [0.075, -0.021], [0.066, -0.013], [0.052, -0.013]], 0.0092, 0, 0, 0, R, 0.0042,
      [0, 1, 2].map((i) => { const x = 0.106 + i * 0.026, h = 0.0085 - i * 0.0008; return [[x, 0.003 - h], [x + 0.0055, 0.004 - h * 0.5], [x + 0.008, 0.005 + h * 0.6], [x + 0.0025, 0.006 + h], [x - 0.002, 0.004]]; }));
    side(K, [[0.056, 0.032], [0.049, 0.044], [0.041, 0.034], [0.041, -0.026], [0.05, -0.04], [0.058, -0.026]], 0.016, 0, 0, 0, E, 0.004);
    side(K, [[0.042, 0.0165], [0.0, 0.019], [-0.04, 0.0145], [-0.064, 0.0175], [-0.066, -0.0165], [-0.036, -0.018], [-0.014, -0.0145], [0.012, -0.0185], [0.042, -0.0145]], 0.0215, 0, 0, 0, W, 0.0075); for (const z of [-0.022, 0.012, 0.044]) for (const s of [1, -1]) K.add(dome(0.0045, 10, 5), xf(s * 0.0105, 0, z, 0, 0, -s * Math.PI / 2), G);
    K.add(ring(0.0155, 0.0052, 22, 9), xf(0, -0.002, 0.083, 0, Math.PI / 2, 0), E); K.add(rbox(0.018, 0.022, 0.012, 0.004, 2), xf(0, 0, 0.066), G);
    return { muzzle: [0, 0.03, -0.25], len: 0.36, hold: 'knife' };
  },

  // The daily knife: a wavy boarding blade in gold, fullered and engraved, on a deep red grip.
  gilt(K) {
    const S = { color: 0xffc865, metal: 1, rough: 0.12 }, E = { color: 0xffb23c, metal: 1, rough: 0.2, look: LOOK.gold }, D = { color: 0xb87414, metal: 1, rough: 0.28 }, R = { color: 0x5a0610, rough: 0.2, look: LOOK.rubber }, W = { color: 0xf6f0ea, look: LOOK.pearl, rough: 0.2 };
    const wave = (x) => 0.006 + 0.0085 * Math.sin((x - 0.056) * 50) * Math.min(1, (x - 0.05) * 22), wide = (x) => 0.0215 * (1 - ((x - 0.05) / 0.216) ** 2.4) + 0.0012, N = 22, up = [], lo = [], X = (i, k = 1) => 0.054 + 0.206 * k * (i / N);
    for (let i = 0; i <= N; i++) { const x = X(i); up.push([x, wave(x) + wide(x)]); lo.unshift([x, wave(x) - wide(x)]); } K.into('body'); side(K, [...up, ...lo], 0.0086, 0, 0, 0, S, 0.004);
    const iu = [], il = []; for (let i = 1; i <= N; i++) { const x = X(i, 0.86); iu.push([x, wave(x) + wide(x) * 0.42]); il.unshift([x, wave(x) - wide(x) * 0.42]); } side(K, [...iu, ...il], 0.0104, 0, 0, 0, E, 0.0008);
    side(K, [[0.056, 0.02], [0.062, 0.05], [0.052, 0.058], [0.043, 0.038], [0.04, 0.01], [0.04, -0.012], [0.03, -0.04], [0.036, -0.056], [0.048, -0.046], [0.056, -0.016]], 0.0175, 0, 0, 0, E, 0.005); for (const y of [0.054, -0.05]) K.add(ball(0.0095, 12, 9), xf(0, y, y > 0 ? -0.053 : -0.036), S);
    K.add(lathe([[0, -0.045], [0.0125, -0.043], [0.0145, -0.02], [0.0125, 0.0], [0.015, 0.024], [0.0118, 0.05], [0.0128, 0.058], [0, 0.058]], 20), xf(0, 0, 0, Q, 0, 0), R); for (let i = 0; i < 5; i++) K.add(ring(0.0146 - Math.abs(i - 2) * 0.0004, 0.0017, 18, 6), xf(0, 0, 0.036 - i * 0.017), S);
    K.add(cyl(0.0165, 0.0125, 0.012, 18), xf(0, 0, 0.064, Q, 0, 0), D); K.add(ball(0.0165, 18, 14), xf(0, 0, 0.08), W); for (let i = 0; i < 4; i++) K.add(rbox(0.004, 0.0035, 0.024, 0.0015, 1), xf(Math.cos(i * 1.571 + 0.785) * 0.0148, Math.sin(i * 1.571 + 0.785) * 0.0148, 0.078), S);
    return { muzzle: [0, 0.01, -0.25], len: 0.35, hold: 'knife' };
  },

  // Mother-of-pearl, broad and curved, with a gold bow over the knuckles.
  cutlass(K) {
    const G = { color: 0xffc865, metal: 1, rough: 0.14 }, W = { color: 0xf8f2ee, look: LOOK.pearl, rough: 0.14 }, R = { color: 0x5a0610, rough: 0.3, look: LOOK.rubber };
    edge(K, [[0.05, 0.016], [0.11, 0.021], [0.17, 0.034], [0.225, 0.058], [0.276, 0.098], [0.264, 0.06], [0.24, 0.02], [0.205, -0.011], [0.16, -0.03], [0.11, -0.031], [0.05, -0.016]], W, 0.0095); edge(K, [[0.06, 0.011], [0.12, 0.014], [0.18, 0.028], [0.232, 0.054], [0.18, 0.02], [0.12, 0.006], [0.06, 0.004]], G, 0.0112, 0.0008);
    hilt(K, G, R); K.add(tube([[0, -0.034, -0.05], [0, -0.052, -0.02], [0, -0.054, 0.02], [0, -0.036, 0.054], [0, -0.004, 0.07]], 0.0042, 26, 8), null, G); return SHANK;
  },
  // Cold Current: a splinter of ice.
  icicle(K) {
    const { skin, dark, trim, grip: g } = seasonal('frost'); edge(K, [[0.05, 0.016], [0.082, 0.029], [0.1, 0.0235], [0.136, 0.033], [0.151, 0.0255], [0.19, 0.0275], [0.206, 0.0185], [0.276, 0.004], [0.206, -0.0115], [0.187, -0.0205], [0.147, -0.016], [0.129, -0.0275], [0.092, -0.018], [0.072, -0.025], [0.05, -0.014]], skin, 0.012, 0.0052);
    hilt(K, trim, dark); for (const [y, z, a, l] of [[0.03, -0.044, 0.5, 0.042], [-0.028, -0.042, -0.55, 0.036], [0.021, -0.036, 1.05, 0.026], [-0.02, -0.036, -1.1, 0.024]]) K.add(cyl(0.0068, 0.0004, l, 6), xf(0, y + Math.sin(a) * l * 0.4, z - Math.cos(a) * l * 0.4, Q + a, 0, 0), skin); K.add(ball(0.0125, 6, 4), xf(0, 0, 0.074), skin); K.add(ring(0.0172, 0.0032, 20, 7), xf(0, 0, 0.018), g); return SHANK;
  },
  // Coral Bloom: a leaf of coral with its polyps out.
  branch(K) {
    const { skin, dark, trim, grip: g } = seasonal('bloom'), up = [], lo = [], n = 26; for (let i = 0; i <= n; i++) { const t = i / n, x = 0.05 + t * 0.212, w = 0.0165 + 0.017 * Math.sin(Math.PI * Math.min(1, t * 1.12)) ** 0.9 * (1 - t * 0.35) - t * 0.016, y = 0.014 * Math.sin(t * 2.6); up.push([x, y + Math.max(0.0012, w + 0.0022 * Math.sin(t * 34))]); lo.unshift([x, y - Math.max(0.0012, w * 0.86 + 0.0026 * Math.sin(t * 41 + 1))]); } edge(K, [...up, ...lo], skin, 0.0105, 0.0044);
    hilt(K, trim, g); for (const s of [1, -1]) { K.add(tube([[0, s * 0.012, -0.044], [0.004, s * 0.034, -0.05], [-0.004, s * 0.05, -0.068], [0, s * 0.058, -0.09]], (t) => 0.0062 * (1 - t * 0.62), 18, 7), null, skin); K.add(tube([[0, s * 0.036, -0.052], [0.006, s * 0.052, -0.05], [0.004, s * 0.064, -0.058]], (t) => 0.0045 * (1 - t * 0.6), 10, 6), null, skin); } for (let i = 0; i < 5; i++) K.add(ball(0.0058 - i * 0.0006, 9, 7), xf(0, 0.0325 - i * 0.0026 + 0.012 * Math.sin((0.2 + i * 0.13) * 2.6), -0.095 - i * 0.027), { color: 0xffd8b0, rough: 0.3 }); K.add(ball(0.0135, 14, 10), xf(0, 0, 0.074), skin); K.add(ring(0.0165, 0.0026, 18, 6), xf(0, 0, 0.056), dark); return SHANK;
  },
  // High Summer: a wave just as it breaks.
  breaker(K) {
    const { skin, trim, grip: g } = seasonal('lagoon'); edge(K, [[0.05, 0.017], [0.1, 0.0235], [0.15, 0.036], [0.196, 0.06], [0.23, 0.083], [0.258, 0.088], [0.28, 0.075], [0.285, 0.054], [0.272, 0.042], [0.259, 0.047], [0.257, 0.058], [0.249, 0.061], [0.238, 0.05], [0.226, 0.022], [0.202, -0.004], [0.165, -0.022], [0.11, -0.026], [0.05, -0.016]], skin, 0.0105, 0.0046);
    for (const [x, y, r] of [[0.268, 0.074, 0.0052], [0.279, 0.067, 0.004], [0.256, 0.079, 0.0045], [0.243, 0.076, 0.0036], [0.281, 0.055, 0.003]]) K.add(ball(r, 10, 8), xf(0, y, -x), { color: 0xffffff, rough: 0.4 }); hilt(K, trim, g); for (const z of [-0.022, 0.0, 0.022, 0.044]) K.add(ring(0.0158, 0.0022, 18, 6), xf(0, 0, z), trim); K.add(ring(0.0135, 0.005, 22, 9), xf(0, 0, 0.082, 0, Math.PI / 2, 0), trim); return SHANK;
  },
  // Lantern Night: a black hook, with its own light hanging from the grip.
  lure(K) {
    const { skin, dark, trim, grip: g } = seasonal('lantern'), lamp = { color: 0x2ad8ff, rough: 0.1, look: LOOK.lit }; edge(K, [[0.05, 0.016], [0.11, 0.027], [0.17, 0.026], [0.222, 0.008], [0.254, -0.027], [0.262, -0.062], [0.238, -0.034], [0.206, -0.0125], [0.165, -0.003], [0.12, -0.0125], [0.05, -0.014]], skin, 0.0105, 0.0046);
    hilt(K, trim, g); K.add(tube([[0, 0, 0.066], [0, 0.02, 0.09], [0, 0.03, 0.12], [0, 0.012, 0.142], [0, -0.012, 0.146]], (t) => 0.0042 * (1 - t * 0.5), 20, 7), null, dark); K.add(ball(0.0145, 18, 14), xf(0, -0.024, 0.146), lamp); for (const x of [0.09, 0.13, 0.17]) K.add(ball(0.0035, 9, 7), xf(0, 0.028 - (x - 0.13) ** 2 * 5, -x), lamp); return SHANK;
  },
  // From the shop: what was left of dinner, with twine round it.
  fishbone(K) {
    const B = { color: 0xcdb68a, look: LOOK.bone, rough: 0.5 }, eye = { color: 0x080605, rough: 0.6 }, twine = { color: 0x8a1408, rough: 0.9, look: LOOK.rubber }, y = (x) => 0.010 * Math.sin((x - 0.04) * 11);
    K.into('body'); K.add(tube([0.03, 0.08, 0.13, 0.18, 0.222].map((x) => [0, y(x), -x]), (t) => 0.0072 - t * 0.0016, 30, 8), null, B); for (let i = 0; i < 9; i++) { const x = 0.064 + i * 0.0168, l = 0.024 + 0.022 * Math.sin(0.55 + i * 0.29); K.add(ball(0.0078 - i * 0.0002, 9, 7), xf(0, y(x), -x), B); for (const s of [1, -1]) K.add(tube([[0, y(x), -x], [0, y(x) + s * l * 0.55, -x + 0.001], [0, y(x) + s * l, -x + 0.0125]], (t) => 0.0034 * (1 - t * 0.72), 9, 6), null, B); }
    side(K, [[0.212, 0.014], [0.224, 0.027], [0.244, 0.028], [0.266, 0.016], [0.300, 0.003], [0.268, -0.001], [0.262, -0.005], [0.284, -0.010], [0.256, -0.016], [0.228, -0.013], [0.212, -0.003]], 0.0135, 0, 0, 0, B, 0.0045); for (const s of [1, -1]) { K.add(ball(0.0062, 12, 9), xf(s * 0.0062, 0.0145, -0.240), eye); K.add(tube([[s * 0.0068, 0.019, -0.222], [s * 0.0076, 0.006, -0.218], [s * 0.0062, -0.008, -0.226]], 0.0017, 9, 5), null, eye); }
    hilt(K, B, twine); for (let i = 0; i < 8; i++) K.add(ring(0.0148, 0.0027, 16, 6), xf(0, 0, 0.044 - i * 0.0106, 0.18), twine); side(K, [[-0.040, 0.0075], [-0.080, 0.021], [-0.114, 0.041], [-0.100, 0.012], [-0.096, 0.0], [-0.100, -0.012], [-0.114, -0.041], [-0.080, -0.021], [-0.040, -0.0075]], 0.0072, 0, 0, 0, B, 0.0022); return SHANK;
  },
  // Also from the shop: for when the boat has gone and the paddle has not.
  paddle(K) {
    const W = { color: 0xa8662c, look: LOOK.wood, uv: [0.5, 5], rough: 0.4 }, red = { color: 0xb30f08, rough: 0.28 }, white = { color: 0xf0e6d2, rough: 0.35 }, cord = { color: 0xbfa577, rough: 0.95, look: LOOK.rubber };
    edge(K, [[0.05, 0.009], [0.128, 0.009], [0.150, 0.020], [0.172, 0.036], [0.200, 0.0425], [0.262, 0.0415], [0.290, 0.031], [0.300, 0.012], [0.300, -0.012], [0.290, -0.031], [0.262, -0.0415], [0.200, -0.0425], [0.172, -0.036], [0.150, -0.020], [0.128, -0.009], [0.05, -0.009]], W, 0.0125, 0.0045); K.add(cyl(0.0092, 0.0092, 0.14, 14), xf(0, 0, -0.105, Q, 0, 0), W);
    side(K, [[0.244, 0.0435], [0.264, 0.0428], [0.2925, 0.0318], [0.3030, 0.0125], [0.3030, -0.0125], [0.2925, -0.0318], [0.264, -0.0428], [0.244, -0.0435]], 0.0137, 0, 0, 0, red, 0.0045); side(K, [[0.224, 0.0438], [0.2375, 0.0437], [0.2375, -0.0437], [0.224, -0.0438]], 0.0137, 0, 0, 0, white, 0.0045);
    K.add(cyl(0.0115, 0.0115, 0.12, 16), xf(0, 0, 0.0, Q, 0, 0), W); for (let i = 0; i < 9; i++) K.add(ring(0.0138, 0.0032, 16, 6), xf(0, 0, 0.038 - i * 0.0092, 0.12), cord); K.add(pill(0.0125, 0.048, 12), xf(0, 0, 0.072), W); K.add(ring(0.0125, 0.0028, 16, 6), xf(0, 0, 0.057), red); return SHANK;
  },
  // Couch+: it changes the channel.
  remote(K) {
    const P = { color: 0x15161c, rough: 0.38, look: LOOK.rubber }, F = { color: 0x3b3e49, rough: 0.3 }, key = (c) => ({ color: c, rough: 0.3 }), LED = { color: 0xff1406, look: LOOK.lit, rough: 0.2, uv: [0.2, 1] };
    K.into('body'); side(K, [[0.052, 0.0215], [0.070, 0.0285], [0.276, 0.0285], [0.288, 0.020], [0.288, -0.020], [0.276, -0.0285], [0.070, -0.0285], [0.052, -0.0215], [0.040, -0.0165], [-0.070, -0.0165], [-0.080, -0.0095], [-0.080, 0.0095], [-0.070, 0.0165], [0.040, 0.0165]], 0.0215, 0, 0, 0, P, 0.0052);
    for (const s of [1, -1]) { K.push(xf(s * 0.0108, 0, 0)); K.add(rbox(0.0022, 0.0475, 0.212, 0.001, 1), xf(0, 0, -0.176), F); const knob = (x, y, r, c) => K.add(cyl(r, r * 0.92, 0.0052, 16), xf(s * 0.0022, y, -x, 0, 0, s * Q), key(c));
      knob(0.264, 0.0125, 0.0068, 0xd80c06); knob(0.264, -0.0125, 0.0045, 0xe8e2d4); K.add(ring(0.0145, 0.0036, 24, 8), xf(s * 0.0016, 0, -0.226, 0, Math.PI / 2, 0), key(0xe8e2d4)); knob(0.226, 0, 0.0062, 0xe8e2d4); [0xd80c06, 0x0a8a2c, 0xf0a400, 0x0848d0].forEach((c, i) => knob(0.194, 0.0165 - i * 0.011, 0.0042, c)); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) knob(0.170 - i * 0.0165, 0.013 - j * 0.013, 0.0046, 0x9a9ca6); K.pop(); }
    K.add(ball(0.0085, 14, 10), xf(0, 0, -0.288, 0, 0, 0, 0.8, 1.4, 0.6), LED); for (const z of [0.012, 0.03, 0.048]) K.add(rbox(0.0235, 0.0365, 0.0042, 0.0015, 1), xf(0, 0, z), { color: 0x08090c, rough: 0.6 }); return SHANK;
  },
  // Taffy Tide: three sticks of pulled sugar, twisted to a point. The guard is the end of the wrapper.
  cane(K) {
    const { skin, trim, grip: g } = seasonal('taffy'), sweet = [0xf0184c, 0xfff0dc, 0x1fbf8c]; K.into('body'); for (let s = 0; s < 3; s++) K.add(tube(Array.from({ length: 27 }, (_, i) => { const t = i / 26, k = 0.0135 * (1 - t ** 2.1), a = t * 8.4 + s * 2.094; return [Math.cos(a) * k * 0.72, 0.004 + 0.022 * t * t + Math.sin(a) * k * 1.25, -0.045 - t * 0.225]; }), (t) => 0.0118 * (1 - t ** 1.9) + 0.0006, 78, 9), null, { color: sweet[s], rough: 0.1 });
    hilt(K, trim, g); for (const s of [1, -1]) { K.add(cyl(0.006, 0.0265, 0.03, 9), xf(0, s * 0.040, -0.048, s > 0 ? 0 : Math.PI, 0, 0, 0.55, 1, 1), skin); K.add(ring(0.0075, 0.003, 12, 6), xf(0, s * 0.0275, -0.048, Math.PI / 2), trim); } for (const z of [-0.026, 0.0, 0.026]) K.add(ring(0.0150, 0.0026, 18, 6), xf(0, 0, z, 0.35), { color: sweet[0], rough: 0.12 }); K.add(cyl(0.021, 0.021, 0.0125, 22), xf(0, 0, 0.084, 0, 0, Math.PI / 2), skin); K.add(ring(0.021, 0.0042, 24, 7), xf(0, 0, 0.084, 0, Math.PI / 2), { color: sweet[1], rough: 0.12 }); return SHANK;
  },
  // Thunder Swell: a bolt, caught on the way down, with the cloud it came out of.
  bolt(K) {
    const { skin, dark, trim, grip: g } = seasonal('thunder'), lit = { color: 0xffd76a, look: LOOK.lit, rough: 0.2, uv: [0.3, 1] }; edge(K, [[0.05, 0.017], [0.134, 0.039], [0.127, 0.0135], [0.209, 0.034], [0.201, 0.009], [0.288, 0.011], [0.168, -0.027], [0.177, -0.002], [0.092, -0.031], [0.099, -0.006], [0.05, -0.016]], skin, 0.0112, 0.0044);
    side(K, [[0.056, 0.006], [0.124, 0.024], [0.116, 0.002], [0.197, 0.022], [0.189, 0.0], [0.258, 0.0065], [0.183, -0.014], [0.189, 0.0035], [0.108, -0.0165], [0.114, 0.0045], [0.056, -0.004]], 0.0126, 0, 0, 0, lit, 0.0006);
    hilt(K, trim, g); for (const [y, z, r] of [[0.031, -0.046, 0.0125], [0.015, -0.053, 0.0135], [-0.004, -0.054, 0.0145], [-0.021, -0.051, 0.0125], [-0.034, -0.044, 0.0105], [0.044, -0.040, 0.0085]]) K.add(ball(r, 14, 10), xf(0, y, z, 0, 0, 0, 0.82, 1, 1), { color: 0x55616e, color2: 0x9aa6b2, rough: 0.8 }); for (const z of [-0.018, 0.006, 0.030]) K.add(ring(0.0152, 0.0022, 18, 6), xf(0, 0, z), trim); K.add(ball(0.0145, 16, 12), xf(0, 0, 0.079), lit); K.add(ring(0.0150, 0.0026, 18, 6), xf(0, 0, 0.079, 0, Math.PI / 2), dark); return SHANK;
  },
  // Starfall Shoal: a comet, head at the guard and tail out in front.
  comet(K) {
    const { skin, trim, grip: g } = seasonal('starfall'); edge(K, [[0.05, 0.018], [0.10, 0.027], [0.16, 0.038], [0.222, 0.059], [0.287, 0.094], [0.243, 0.044], [0.279, 0.047], [0.229, 0.015], [0.256, 0.0], [0.196, -0.012], [0.14, -0.0195], [0.09, -0.0195], [0.05, -0.0155]], skin, 0.0106, 0.0044);
    for (const p of [[[0.066, 0.010], [0.15, 0.024], [0.216, 0.046], [0.268, 0.077]], [[0.066, 0.003], [0.15, 0.010], [0.21, 0.022], [0.262, 0.0405]], [[0.066, -0.005], [0.13, -0.006], [0.19, -0.002], [0.238, 0.0]]]) for (const s of [1, -1]) K.add(tube(p.map(([x, y]) => [s * 0.0053, y, -x]), (t) => 0.0021 * (1 - t * 0.7), 16, 5), null, trim);
    hilt(K, trim, g); side(K, star(0.040), 0.0205, 0, 0.002, -0.049, trim, 0.0055); side(K, star(0.0215), 0.0245, 0, 0.002, -0.049, { color: 0xfff0c4, look: LOOK.lit, rough: 0.2, uv: [0.2, 1] }, 0.002); for (const z of [-0.012, 0.012, 0.036]) K.add(ring(0.0154, 0.0021, 18, 6), xf(0, 0, z), trim); side(K, star(0.0205), 0.012, 0, 0, 0.084, trim, 0.004); return SHANK;
  },
  // Ember Vents: a leaf of black glass, struck off the rock while the rock was still red.
  obsidian(K) {
    const { skin, trim } = seasonal('ember'), glass = { color: 0x07060a, rough: 0.05, metal: 0.35 }, cord = { color: 0x7a1e08, rough: 0.8, look: LOOK.rubber }; edge(K, [[0.05, 0.015], [0.078, 0.031], [0.096, 0.029], [0.124, 0.0385], [0.146, 0.035], [0.178, 0.0375], [0.2, 0.0295], [0.228, 0.026], [0.25, 0.0145], [0.278, 0.0025], [0.252, -0.0105], [0.232, -0.0205], [0.204, -0.0235], [0.182, -0.033], [0.15, -0.031], [0.128, -0.0375], [0.1, -0.0275], [0.08, -0.030], [0.05, -0.0145]], glass, 0.0120, 0.0058);
    side(K, [[0.052, 0.009], [0.084, 0.016], [0.120, 0.021], [0.160, 0.0215], [0.196, 0.016], [0.222, 0.0115], [0.246, 0.0025], [0.222, -0.007], [0.190, -0.0165], [0.150, -0.0175], [0.112, -0.0185], [0.082, -0.0145], [0.052, -0.0085]], 0.0136, 0, 0, 0, skin, 0.0012); hilt(K, trim, cord);
    for (let i = 0; i < 9; i++) K.add(ring(0.0146 + 0.0008 * Math.sin(i * 2.1), 0.0031, 16, 6), xf(0, 0, 0.044 - i * 0.0098, 0.16), cord); for (const [y, z, a] of [[0.034, -0.05, 0.4], [-0.032, -0.048, -0.4]]) K.add(cyl(0.0105, 0.0010, 0.036, 6), xf(0, y + Math.sin(a) * 0.012, z - 0.006, Q + a * 1.6, 0, 0), glass); K.add(ball(0.0155, 7, 5), xf(0, 0, 0.078), skin); return SHANK;
  },
};
const SHANK = { muzzle: [0, 0.03, -0.25], len: 0.36, hold: 'knife' };
// Flat shapes to cut things out of: a star with points r long, and a bolt of lightning h high.
const star = (r, q = 0.44, n = 5) => Array.from({ length: n * 2 }, (_, i) => { const a = TAU / 4 + (i / n) * Math.PI, k = i % 2 ? r * q : r; return [Math.cos(a) * k, Math.sin(a) * k]; }), zag = (h) => [[0.10, 0.5], [-0.27, -0.05], [-0.03, -0.05], [-0.13, -0.5], [0.27, 0.10], [0.05, 0.10], [0.24, 0.5]].map(([x, y]) => [x * h, y * h]);
const edge = (K, pts, o, w = 0.0092, bevel = 0.0042) => { K.into('body'); side(K, pts, w, 0, 0, 0, o, bevel); };   // a blade, cut from its outline
function hilt(K, M, W) { side(K, [[0.056, 0.027], [0.05, 0.036], [0.041, 0.028], [0.041, -0.026], [0.05, -0.034], [0.057, -0.024]], 0.017, 0, 0, 0, M, 0.0045); K.add(lathe([[0, -0.045], [0.0125, -0.043], [0.0148, -0.02], [0.0126, 0.0], [0.0152, 0.024], [0.0122, 0.05], [0.013, 0.058], [0, 0.058]], 20), xf(0, 0, 0, Q, 0, 0), W); K.add(cyl(0.0165, 0.0128, 0.012, 18), xf(0, 0, 0.063, Q, 0, 0), M); }
export const KNIVES = ['shucker', 'rainbow', 'gilt', 'cutlass', 'icicle', 'cane', 'bolt', 'branch', 'comet', 'breaker', 'obsidian', 'lure', 'fishbone', 'paddle', 'remote'];
export const ENAMEL = { minnow: 0x02343a, sprat: 0x2d4a38, marlin: 0x03202f, grouper: 0x4a0703, longfin: 0x030a20, mako: 0x0c2a44 };

// What a weapon in a given finish is filed under, here and for its picture.
export const keyOf = (id, finish) => (finish ? `${id}*${finish}` : id);
const made = new Map();
// Parts and hand points for a gun. Cached, because building bevels is slow.
export function gun(id, finish = '') {
  const key = keyOf(id, finish);
  if (!made.has(key)) { const K = new Kit(), info = BUILD[id](K, paint(finish, ENAMEL[id])); K.parts.delete('main'); made.set(key, { parts: K.parts, info, id, finish }); }
  return made.get(key);
}
const REST = { bolt: 1, pump: 1 };
// One merged shape for guns seen from outside: in other divers' hands and on the sand.
const solid = new Map();
export function gunGeometry(id, finish = '') {
  const key = keyOf(id, finish);
  if (!solid.has(key)) {
    const K = new Kit(), info = BUILD[id](K, paint(finish, ENAMEL[id])), out = { p: [], n: [], c: [], m: [], u: [], i: [] };
    for (const [name, d] of K.parts) {
      const o = REST[name] && info[name] ? info[name] : [0, 0, 0], b = out.p.length / 3;
      for (let i = 0; i < d.p.length; i += 3) out.p.push(d.p[i] + o[0], d.p[i + 1] + o[1], d.p[i + 2] + o[2]);
      for (const k of ['n', 'c', 'm', 'u']) for (const v of d[k]) out[k].push(v);
      for (const v of d.i) out.i.push(v + b);
    }
    solid.set(key, { geometry: Kit.toGeometry(out), info });
  }
  return solid.get(key);
}

// ---- things found on the sand -------------------------------------------------
const wood = { color: 0x5a2c12, look: LOOK.wood, uv: [0.6, 0.5] }, brass = { color: 0xc98a30, metal: 1, rough: 0.26 }, dark = { color: 0x0d0f10, metal: 0.6, rough: 0.45 };
export const PROPS = {
  chest(K) { // hollow, with its glow lying inside
    for (const s of [1, -1]) { K.add(box(1.0, 0.46, 0.05), xf(0, 0.25, s * 0.285), { ...wood, uv: [1, 0.55] }); K.add(box(0.05, 0.46, 0.52), xf(s * 0.475, 0.25, 0), { ...wood, uv: [0.6, 0.55] }); for (const x of [-0.44, 0, 0.44]) K.add(rbox(0.07, 0.49, 0.03, 0.01, 1), xf(x, 0.245, s * 0.318), brass); K.add(ring(0.07, 0.014, 14, 6), xf(s * 0.52, 0.27, 0, 0, Math.PI / 2, 0), dark); K.add(rbox(1.03, 0.035, 0.07, 0.01, 1), xf(0, 0.47, s * 0.295), brass); K.add(rbox(0.07, 0.035, 0.52, 0.01, 1), xf(s * 0.48, 0.47, 0), brass); }
    K.add(rbox(1.04, 0.05, 0.66, 0.01, 1), xf(0, 0.025, 0), dark); K.add(box(0.9, 0.02, 0.52), xf(0, 0.34, 0), { color: 0xffc25a, glow: 0.6 });
    for (let i = 0; i < 26; i++) K.add(cyl(0.042, 0.042, 0.012, 10), xf(Math.sin(i * 7.3) * 0.38, 0.35 + (i % 5) * 0.012, Math.cos(i * 4.1) * 0.2, Math.sin(i * 3.1) * 0.7, i, Math.cos(i * 5.7) * 0.7), { color: 0xffb23c, metal: 1, rough: 0.2, glow: 0.12 });
  },
  lid(K) { // hinge along the back edge
    const g = cyl(0.31, 0.31, 1.0, 18); K.push(xf(0, 0, 0.31)); K.add(g, xf(0, 0.0, 0, 0, 0, Math.PI / 2, 0.7, 1, 1), { ...wood, uv: [1.2, 1] });
    for (const x of [-0.44, 0, 0.44]) K.add(cyl(0.328, 0.328, 0.07, 18), xf(x, 0, 0, 0, 0, Math.PI / 2, 0.72, 1, 1), brass); K.add(rbox(0.16, 0.15, 0.05, 0.02, 2), xf(0, 0.0, 0.32), brass); K.add(cyl(0.022, 0.022, 0.03, 10), xf(0, -0.01, 0.345, Math.PI / 2, 0, 0), dark); K.pop();
  },
  tin(K) { K.add(rbox(0.34, 0.2, 0.2, 0.03, 2), xf(0, 0.12, 0), { rough: 0.45, metal: 0.25, tint: 1 }); K.add(rbox(0.35, 0.045, 0.21, 0.015, 1), xf(0, 0.205, 0), brass); K.add(rbox(0.2, 0.09, 0.206, 0.01, 1), xf(0, 0.115, 0), { color: 0xeee6d2, rough: 0.6 }); K.add(tube([[-0.09, 0.225, 0], [-0.07, 0.275, 0], [0.07, 0.275, 0], [0.09, 0.225, 0]], 0.012, 14, 6), null, dark); },
  wrap(K) { for (let i = 0; i < 3; i++) K.add(ring(0.085 + i * 0.022, 0.026, 20, 7), xf(0, 0.1 + i * 0.012, 0, Math.PI / 2, 0, 0, 1, 1, 1.9), { color: i % 2 ? 0x3f6a1c : 0x2c5414, rough: 0.55, look: LOOK.rubber }); K.add(cyl(0.05, 0.05, 0.14, 14), xf(0, 0.1, 0), { color: 0xeee6d2, rough: 0.7 }); K.add(rbox(0.05, 0.016, 0.018, 0.004, 1), xf(0, 0.176, 0), { color: 0xd02018, glow: 0.25 }); K.add(rbox(0.018, 0.016, 0.05, 0.004, 1), xf(0, 0.176, 0), { color: 0xd02018, glow: 0.25 }); },
  // Shields are glass net floats full of light: a small one in knotted rope, a big one in a brass cage.
  small(K) {
    const y = 0.12, r = 0.088, rope = { color: 0xb08d55, rough: 0.95, look: LOOK.rubber }; K.add(ball(r, 26, 18), xf(0, y, 0), { color: 0x0d4fd0, color2: 0x2b8cf0, rough: 0.05, glow: 0.12, look: LOOK.glass });
    for (let i = 0; i < 3; i++) K.add(ring(r + 0.003, 0.0075, 26, 6), xf(0, y, 0, 0, (i * Math.PI) / 3, 0), rope); for (const s of [0.045, -0.045]) K.add(ring(Math.sqrt(r * r - s * s) + 0.003, 0.0075, 26, 6), xf(0, y + s, 0, Q, 0, 0), rope);
    K.add(ball(0.019, 12, 9), xf(0, y + r + 0.004, 0), rope); K.add(ring(0.024, 0.0075, 16, 6), xf(0, y + r + 0.032, 0), rope);
  },
  big(K) {
    const y = 0.17, r = 0.128; K.add(ball(r, 30, 20), xf(0, y, 0), { color: 0x0a35c8, color2: 0x1c6cf0, rough: 0.05, glow: 0.14, look: LOOK.glass });
    for (let i = 0; i < 4; i++) K.add(ring(r + 0.006, 0.009, 30, 7), xf(0, y, 0, 0, (i * Math.PI) / 4, 0), brass); K.add(ring(r + 0.008, 0.013, 32, 8), xf(0, y, 0, Q, 0, 0), brass); for (let i = 0; i < 8; i++) K.add(ball(0.015, 9, 7), xf(Math.sin((i * TAU) / 8) * (r + 0.01), y, Math.cos((i * TAU) / 8) * (r + 0.01)), brass);
    K.add(cyl(0.05, 0.056, 0.026, 18), xf(0, y - r - 0.004, 0), brass); K.add(cyl(0.036, 0.046, 0.03, 16), xf(0, y + r + 0.008, 0), brass); K.add(ring(0.03, 0.0085, 18, 7), xf(0, y + r + 0.046, 0), brass);
  },
  // White enamel tin, a green panel with a white cross on both faces, brass corners, latches and a leather handle.
  med(K) {
    const white = { color: 0xe9e6dc, rough: 0.3 }, green = { color: 0x04683a, rough: 0.34 }, d = 0.075; K.add(rbox(0.4, 0.27, 0.15, 0.035, 3), xf(0, 0.155, 0), white); K.add(rbox(0.405, 0.014, 0.155, 0.006, 1), xf(0, 0.215, 0), dark);
    for (const s of [1, -1]) { K.add(rbox(0.17, 0.17, 0.012, 0.022, 2), xf(0, 0.145, s * d), green); K.add(rbox(0.04, 0.125, 0.012, 0.006, 1), xf(0, 0.145, s * (d + 0.005)), white); K.add(rbox(0.125, 0.04, 0.012, 0.006, 1), xf(0, 0.145, s * (d + 0.005)), white); for (const x of [-0.135, 0.135]) K.add(rbox(0.032, 0.055, 0.014, 0.005, 1), xf(x, 0.212, s * d), brass); }
    for (const x of [-0.185, 0.185]) for (const y of [0.04, 0.27]) K.add(rbox(0.045, 0.045, 0.158, 0.012, 1), xf(x, y, 0), brass);
    K.add(tube([[-0.085, 0.29, 0], [-0.075, 0.335, 0], [-0.03, 0.352, 0], [0.03, 0.352, 0], [0.075, 0.335, 0], [0.085, 0.29, 0]], 0.0125, 20, 8), null, { color: 0x3a1809, rough: 0.5, look: LOOK.rubber }); for (const x of [-0.085, 0.085]) K.add(ball(0.018, 9, 7), xf(x, 0.29, 0), brass);
  },
  charge(K) { K.add(cyl(0.085, 0.085, 0.2, 18), xf(0, 0.12, 0), { color: 0x2c3a30, rough: 0.5, metal: 0.4 }); for (const y of [0.03, 0.12, 0.21]) K.add(ring(0.086, 0.01, 18, 6), xf(0, y, 0, Math.PI / 2, 0, 0), brass); K.add(cyl(0.022, 0.03, 0.05, 10), xf(0, 0.245, 0), brass); K.add(ball(0.02, 10, 8), xf(0, 0.285, 0), { color: 0xff3a1c, glow: 0.6 }); },
  // A small torpedo, nose along -Z, its middle at the origin.
  torp(K) { K.add(lathe([[0, -0.075], [0.02, -0.072], [0.034, -0.05], [0.0385, -0.02], [0.0385, 0.12], [0.03, 0.155], [0.014, 0.172], [0, 0.174]], 20), xf(0, 0, 0, -Q, 0, 0), { color: 0xc89638, metal: 1, rough: 0.28 }); K.add(lathe([[0, -0.0765], [0.0206, -0.0735], [0.0348, -0.051], [0.0392, -0.022], [0.0392, -0.006], [0, -0.006]], 20), xf(0, 0, 0, -Q, 0, 0), { color: 0xd8240c, rough: 0.3 }); K.add(ring(0.0392, 0.0036, 20, 6), xf(0, 0, -0.004), dark); for (let i = 0; i < 4; i++) K.add(profile([[-0.094, 0.03], [-0.142, 0.0505], [-0.166, 0.0505], [-0.168, 0.016]], 0.005, 0.0012), xf(0, 0, 0, 0, 0, (i * TAU) / 4 + TAU / 8), dark); },
  wallkit(K) { for (let i = 0; i < 4; i++) K.add(rbox(0.46, 0.05, 0.1, 0.012, 1), xf(0, 0.05 + i * 0.056, (i % 2) * 0.02, 0, i * 0.05, 0), wood); for (const x of [-0.15, 0.15]) K.add(ring(0.12, 0.014, 14, 6), xf(x, 0.135, 0, 0, Math.PI / 2, 0, 0.62, 1, 1), { color: 0xc8b48c, rough: 0.95 }); },
  // A slab of sea wall: timber sheets, brass straps, sandbags at the foot.
  breakwater(K) {
    for (let i = 0; i < 8; i++) K.add(box(0.385, 2.1 + ((i * 7) % 3) * 0.06, 0.13), xf(-1.4 + i * 0.4, 1.05 + ((i * 7) % 3) * 0.03, (i % 2) * 0.03), { color: i % 3 === 1 ? 0x9c6a3c : 0x7a4a26, look: LOOK.wood, uv: [0.45, 1.2] });
    for (const y of [0.5, 1.6]) { K.add(rbox(3.24, 0.14, 0.24, 0.02, 1), xf(0, y, 0.01), { color: 0x2360a8, rough: 0.5, look: LOOK.paint }); for (let i = 0; i < 8; i++) K.add(cyl(0.026, 0.026, 0.28, 8), xf(-1.4 + i * 0.4, y, 0.01, Math.PI / 2, 0, 0), brass); }
    for (let i = 0; i < 9; i++) for (const s of [1, -1]) K.add(rbox(0.42, 0.18, 0.24, 0.08, 2), xf(-1.5 + i * 0.375, 0.09 + (i % 3 === 1 ? 0.12 : 0), s * 0.17, 0, (i % 2) * 0.16 - 0.08, 0.05), { color: 0xb09a70, rough: 0.95, look: LOOK.rubber });
  },
  // An open oyster with a pearl in it: what the daily challenge pays once you own every bonus prize.
  pearl(K) {
    const shell = (s) => { const g = new THREE.SphereGeometry(1, 40, 14, 0, TAU, 0, Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), r = Math.hypot(x, z), f = 1 + 0.045 * Math.cos(a * 15) * r * r; p.setXYZ(i, x * 0.2 * f, y * 0.058 + 0.007 * Math.cos(a * 15) * r * (1 - r), (z * 0.175 + 0.03 * r * r) * f); } g.computeVertexNormals(); return g; }, inside = (g) => { const h = g.clone(), q = h.index.array; h.scale(0.965, 0.9, 0.965); for (let i = 0; i < q.length; i += 3) { const t = q[i]; q[i] = q[i + 1]; q[i + 1] = t; } h.computeVertexNormals(); return h; };
    const g = shell(), n = inside(g), out = { color: 0x4a3a34, color2: 0x8a7462, rough: 0.72, look: LOOK.rubber }, nacre = { color: 0xe8dce4, rough: 0.2, look: LOOK.pearl };
    K.push(xf(0, 0.062, 0, Math.PI, 0, 0, 1, 1, -1)); K.add(g, null, out); K.add(n, null, nacre); K.pop(); K.push(xf(0, 0.064, -0.13, -1.05, 0, 0)); K.push(xf(0, 0, 0.13)); K.add(g, null, out); K.add(n, null, nacre); K.pop(); K.pop();
    K.add(ball(0.062, 28, 20), xf(0, 0.078, 0.035), { color: 0xfff6f2, rough: 0.12, look: LOOK.pearl }); K.add(ball(0.085, 20, 10), xf(0, 0.03, 0.03, 0, 0, 0, 1.3, 0.32, 1.1), { color: 0xc98a90, rough: 0.35, look: LOOK.rubber });
  },
  // A small bell and what streams out behind it: how a wake is shown when it is standing still.
  wake(K, f) {
    K.push(xf(0, -0.62, -1.28, -0.42, 0, 0, 0.52, 0.52, 0.52)); PROPS.bell(K, 'plain'); K.pop(); const r = rng(7), N = f === 'lantern' ? 50 : f === 'ember' ? 92 : 66, hue = { taffy: [0xff2c6c, 0x2ed4a0, 0xffe2a0], thunder: [0xffc62a, 0xfff6cc, 0x6cb4ff], starfall: [0xffb024, 0xfff0c0, 0x5c86ff], ember: [0xff5a0c, 0xffb028, 0xd01c04], frost: [0xffffff, 0x7cc8ff, 0x2f96ff], bloom: [0xe81c40, 0xff5a2c, 0xff8c98], lagoon: [0x04a8a4, 0x86f0e0, 0xffa818], lantern: [0x00a8ff, 0x7a10ff, 0x08ffa4], bunting: [0xd8100c, 0xfff4e0, 0x0a3cc8], ink: [0x0a0824, 0x1a0c48, 0x061a30], popcorn: [0xfff0c8, 0xffdc8a, 0xffe8b4] }[f];
    for (let i = 0; i < N; i++) {
      const s = (i + r()) / N, a = r() * TAU, w = (0.5 + s * 0.16) * Math.sqrt(r()), at = [Math.cos(a) * w, 0.02 + s * 0.5 + Math.sin(a) * w, -0.72 + s * 2.75], k = (0.165 - s * 0.075) * (0.7 + r() * 0.6), o = { color: hue[i % 3], rough: 0.25 }, m = xf(...at, r() * 6, r() * 6, r() * 6);
      if (f === 'taffy') K.add(pill(k * 0.34, k * 1.5, 8), m, { ...o, rough: 0.15 }); else if (f === 'thunder') K.add(profile(zag(k * 3), k * 0.3, 0.002), xf(...at, r() * 0.8 - 0.4, r() * 1.6 - 0.8, r() * 6), { ...o, glow: 0.3 }); else if (f === 'starfall') K.add(profile(star(k * 1.25), k * 0.35, k * 0.12), xf(...at, r() * 1.2 - 0.6, r() * 1.4 - 0.7, r() * 6), { ...o, metal: i % 3 ? 0 : 0.7, glow: 0.2 }); else if (f === 'ember') K.add(ball(k * 0.52, 7, 5), m, { ...o, glow: 0.42 }); else if (f === 'frost') for (let j = 0; j < 3; j++) K.add(rbox(k * 2, k * 0.3, k * 0.16, k * 0.05, 1), m.clone().multiply(xf(0, 0, 0, 0, 0, (j * Math.PI) / 3)), { ...o, glow: 0.12 }); else if (f === 'bloom') K.add(ball(k, 9, 7), m.clone().multiply(xf(0, 0, 0, 0, 0, 0, 0.62, 1.15, 0.16)), o); else if (f === 'bunting') K.add(rbox(k * 2.1, k * 1.45, k * 0.14, k * 0.05, 1), xf(...at, r() * 0.9 - 0.45, r() * 1.6 - 0.8, r() * 2 - 1), o); else if (f === 'ink') K.add(ball(k * 1.35, 11, 8), xf(...at, 0, 0, 0, 1, 0.85, 1.1), { ...o, rough: 0.5 }); else if (f === 'popcorn') for (let j = 0; j < 4; j++) K.add(ball(k * (0.52 - j * 0.05), 8, 6), m.clone().multiply(xf(Math.cos(j * 2.1) * k * 0.42, Math.sin(j * 2.1) * k * 0.42, (j % 2) * k * 0.34)), { color: hue[(i + j) % 3], rough: 0.7 }); else K.add(ball(k * (f === 'lantern' ? 0.72 : 0.9), 12, 9), xf(...at), f === 'lantern' ? { ...o, glow: 0.2 } : { ...o, rough: 0.05, look: LOOK.glass });
    }
  },
  // The brass bell each diver rides down in. A finish repaints it.
  bell(K, finish = '') {
    const { shell: hull, trim, dark: top } = finish ? coat(finish) : { shell: { tint: 1, rough: 0.34, metal: 0.25, look: LOOK.paint }, trim: brass, dark };
    const lamp = { lantern: { color: 0x6af0ff, glow: 0.6 }, thunder: { color: 0xffdc7a, glow: 0.6 }, ember: { color: 0xff7a20, glow: 0.6 }, starfall: { color: 0xffd27a, glow: 0.5 }, neon: { color: 0xff1a6e, glow: 0.6 } }[finish] || { color: 0xffd98a, glow: 0.4 }, pane = { color: 0x0a2c34, rough: 0.05, look: LOOK.glass };
    K.add(lathe([[1.22, 0.0], [1.3, 0.05], [1.3, 0.24], [1.2, 0.3], [1.17, 1.35], [1.1, 1.75], [0.86, 2.14], [0.5, 2.38], [0.24, 2.46], [0.2, 2.62], [0, 2.62]], finish ? 44 : 28), null, finish === 'galleon' ? { ...hull, uv: [7, 6] } : hull); if (finish === 'gold') K.add(lathe([[1.196, 0.4], [1.204, 0.41], [1.2, 0.6], [1.19, 0.61]], 44), null, { color: 0xffb23c, metal: 1, look: LOOK.gold });
    for (const [y, r] of [[0.15, 1.31], [0.32, 1.2], [1.42, 1.17], [1.78, 1.09]]) K.add(ring(r, 0.045, finish ? 44 : 32, 7), xf(0, y, 0, Math.PI / 2, 0, 0), trim); K.add(ring(0.22, 0.06, 18, 8), xf(0, 2.8, 0), top);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.push(xf(Math.sin(a) * 1.175, 0.95, Math.cos(a) * 1.175, -0.03, a, 0)); K.add(ring(0.27, 0.052, 22, 8), null, trim); K.add(cyl(0.25, 0.25, 0.03, 20), xf(0, 0, 0, Math.PI / 2, 0, 0), finish !== 'lantern' && i % 3 ? pane : lamp); for (let j = 0; j < 6; j++) { const b = (j / 6) * TAU; K.add(ball(0.026, 7, 5), xf(Math.cos(b) * 0.33, Math.sin(b) * 0.33, 0.01), trim); } K.pop(); }
    for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * TAU; K.add(ball(0.034, 7, 5), xf(Math.sin(a) * 1.31, 0.15, Math.cos(a) * 1.31), trim); }
    if (finish === 'frost') for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU, l = 0.16 + ((i * 7) % 5) * 0.06; K.add(cyl(0.0, 0.036 + (i % 3) * 0.008, l, 6), xf(Math.sin(a) * 1.3, 0.1 - l / 2, Math.cos(a) * 1.3), hull); }   // icicles round the rim
    // Icing, run down over the shoulders, with a cherry for each window.
    if (finish === 'taffy') { const icing = { color: 0xffe9e2, rough: 0.16 }; K.add(lathe([[1.16, 1.62], [1.215, 1.66], [1.205, 1.78], [0.93, 2.19], [0.54, 2.45], [0.27, 2.54], [0.2, 2.5]], 44), null, icing); for (let i = 0; i < 24; i++) { const a = ((i + 0.3 * ((i * 5) % 3)) / 24) * TAU, l = 0.12 + ((i * 11) % 7) * 0.055, w = 0.075 + ((i * 3) % 4) * 0.012; K.add(pill(w, l, 10), xf(Math.sin(a) * 1.15, 1.67 - l / 2, Math.cos(a) * 1.15, 0, a, 0, 1, 1, 0.75), icing); } for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU; K.add(ball(0.12, 16, 11), xf(Math.sin(a) * 0.96, 2.2, Math.cos(a) * 0.96), { color: 0xc40824, rough: 0.12 }); } }
    // Bolts between the windows, or stars, or hot stone round the rim.
    if (finish === 'thunder' || finish === 'starfall') for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU, bolt = finish === 'thunder'; K.push(xf(Math.sin(a) * 1.185, bolt ? 0.92 : 0.95, Math.cos(a) * 1.185, 0, a - Math.PI / 2, 0)); K.add(profile(bolt ? zag(0.66) : star(0.225), 0.055, 0.012), null, bolt ? { color: 0xffc93c, look: LOOK.lit, rough: 0.2, uv: [0.3, 1] } : trim); K.pop(); }
    // A head for the duck, pearls for the pearl, rope for the ship, and buttons and a cushion for the sofa.
    if (finish === 'duck') { K.add(ball(0.66, 34, 24), xf(0, 2.72, -0.1, 0, 0, 0, 1, 0.98, 1.04), hull); K.add(ball(0.3, 22, 14), xf(0, 2.68, -0.78, 0.16, 0, 0, 1.12, 0.34, 1), trim); K.add(ball(0.25, 22, 14), xf(0, 2.55, -0.72, -0.12, 0, 0, 1.05, 0.3, 0.95), trim); for (const s of [1, -1]) { K.add(ball(0.105, 16, 12), xf(s * 0.31, 2.93, -0.61, 0, s * -0.4, 0, 0.8, 1.15, 0.7), top); K.add(ball(0.034, 10, 8), xf(s * 0.3, 2.99, -0.69), { color: 0xffffff, rough: 0.2 }); } K.add(ball(0.42, 20, 14), xf(0, 1.42, 1.08, -0.9, 0, 0, 0.85, 1.25, 0.6), hull); }
    if (finish === 'nacre') for (const [n, y, r, w] of [[30, 0.17, 1.35, 0.088], [22, 1.6, 1.16, 0.06]]) for (let i = 0; i < n; i++) { const a = (i / n) * TAU; K.add(ball(w, 14, 10), xf(Math.sin(a) * r, y, Math.cos(a) * r), { color: 0xfff4f2, look: LOOK.pearl, rough: 0.1 }); }
    if (finish === 'galleon') { const rope = { color: 0xbfa577, rough: 0.95, look: LOOK.rubber }; for (const [y, r] of [[1.52, 1.16], [1.6, 1.145], [2.42, 0.42], [2.5, 0.34]]) K.add(ring(r, 0.05, 48, 8), xf(0, y, 0, Math.PI / 2, 0, 0), rope); for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU; K.push(xf(Math.sin(a) * 1.2, 0.93, Math.cos(a) * 1.2, 0, a, 0)); K.add(rbox(0.3, 0.3, 0.06, 0.02, 1), null, { color: 0x8c0f0c, rough: 0.5 }); K.add(cyl(0.085, 0.085, 0.1, 16), xf(0, 0, 0.02, Math.PI / 2, 0, 0), top); K.pop(); } }
    if (finish === 'sofa') { K.add(ring(1.32, 0.135, 48, 12), xf(0, 0.15, 0, Math.PI / 2, 0, 0), hull); [[0.5, 1.195, 0], [1.56, 1.145, 1], [1.72, 1.1, 0], [1.9, 1.02, 1], [2.08, 0.9, 0], [2.24, 0.72, 1]].forEach(([y, r, o]) => { for (let i = 0; i < 14; i++) { const a = ((i + o * 0.5) / 14) * TAU; K.add(ball(0.045, 9, 7), xf(Math.sin(a) * r, y, Math.cos(a) * r, 0, a, 0, 1, 1, 0.6), trim); } }); }
    if (finish === 'ember') for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, w = 0.13 + ((i * 7) % 5) * 0.022; K.add(ball(w, 6, 4), xf(Math.sin(a) * 1.29, 0.1 + ((i * 3) % 4) * 0.03, Math.cos(a) * 1.29, i, i * 2.3, 0, 1, 0.8, 0.9), hull); }
  },
};
const props = new Map();
export function prop(id) { if (!props.has(id)) { const K = new Kit(), [name, finish] = id.split('*'); PROPS[name](K, finish); props.set(id, K.geometry()); } return props.get(id); }
