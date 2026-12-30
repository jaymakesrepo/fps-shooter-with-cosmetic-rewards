// The Dredger's suit: raw iron, riveted together from old wrecks, with a cage over the window and a ship's screw on its back.
// Cut in the same pieces as a brass diver's (see divers.js), so that it moves the same way.
import * as THREE from 'three';
import { ball, cyl, dome, lathe, LOOK, pill, profile, rbox, ring, tube, xf } from './kit.js';
import { lerp, TAU } from './util.js';

const IRON = { color: 0x5b4a40, metal: 0.82, rough: 0.46, look: LOOK.paint }, DARK = { color: 0x1a1b1d, metal: 0.85, rough: 0.42 }, RUST = { color: 0x8a3f1c, metal: 0.35, rough: 0.72, look: LOOK.paint }, STUD = { color: 0x8d8276, metal: 1, rough: 0.34 }, PALE = { color: 0xcabfa8, rough: 0.85 };
const CLOTH = { tint: 2, rough: 0.9, look: LOOK.rubber }, FIRE = { color: 0xff3d06, glow: 0.42 }, SOOT = { color: 0x040506, rough: 0.85 };
const Q = Math.PI / 2, both = (f) => { for (const s of [1, -1]) f(s); };
const studs = (K, n, r, y, z = 0, size = 0.014, squash = 1) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; K.add(ball(size, 7, 5), xf(Math.cos(a) * r, y, z + Math.sin(a) * r * squash), STUD); } };
const barnacle = (K, x, y, z, rx, rz, s = 1) => { K.add(cyl(0.02 * s, 0.011 * s, 0.018 * s, 8), xf(x, y, z, rx, 0, rz), PALE); K.add(cyl(0.008 * s, 0.008 * s, 0.002, 6), xf(x, y, z, rx, 0, rz).multiply(xf(0, 0.0095 * s, 0)), SOOT); };
const sleeve = (L, r0, r1, n) => { const p = []; for (let i = 0; i <= n * 4; i++) { const t = i / (n * 4); p.push([lerp(r0, r1, t) * (1 + 0.075 * Math.cos(t * n * TAU)), -L * t]); } p.reverse(); return lathe([[0.001, -L - r1 * 0.5], ...p, [r0 * 0.7, r0 * 0.6], [0.001, r0 * 0.8]], 14); };

export const DREDGER = {
  // A pot of iron plates. Behind the bars there is nothing to see but two lights.
  helmet(K) {
    K.push(xf(0, 0.185, 0)); K.add(lathe([[0.2, -0.2], [0.238, -0.13], [0.247, -0.02], [0.238, 0.08], [0.2, 0.17], [0.13, 0.225], [0.06, 0.245], [0.001, 0.248]], 30), null, IRON);
    K.add(rbox(0.05, 0.03, 0.44, 0.01, 2), xf(0, 0.228, 0.0, 0, 0, 0), RUST); K.add(ring(0.243, 0.0155, 34, 7), xf(0, 0.085, 0, Q, 0, 0), RUST); studs(K, 16, 0.25, 0.085); K.add(ring(0.2475, 0.013, 24, 6, Math.PI), xf(0, -0.005, 0, 0, Q, 0, 1, 1.0, 1), RUST);
    // The window: a black hole with a thick rim, and a cage bolted over it.
    K.add(ball(0.161, 24, 16), xf(0, -0.012, -0.1, 0, 0, 0, 1, 1, 0.985), SOOT); K.add(ring(0.163, 0.031, 32, 10), xf(0, -0.012, -0.212), DARK); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + 0.31; K.add(ball(0.0135, 7, 5), xf(Math.cos(a) * 0.166, Math.sin(a) * 0.166 - 0.012, -0.24), STUD); }
    for (let i = -2; i <= 2; i++) { const x = i * 0.054, h = Math.sqrt(0.15 ** 2 - x * x), out = -0.284 + x * x * 1.9; K.add(tube([[x, -h - 0.012, -0.225], [x, -h * 0.55 - 0.012, out], [x, h * 0.55 - 0.012, out], [x, h - 0.012, -0.225]], 0.0105, 12, 7), null, STUD); } K.add(tube([[-0.15, -0.03, -0.222], [-0.075, -0.03, -0.29], [0.075, -0.03, -0.29], [0.15, -0.03, -0.222]], 0.0095, 12, 7), null, STUD);
    both((s) => { K.add(ball(0.027, 12, 8), xf(s * 0.0655, 0.03, -0.2415, 0, 0, s * 0.34, 1.35, 0.62, 0.5), FIRE); K.add(ball(0.045, 10, 7), xf(s * 0.0655, 0.03, -0.2345, 0, 0, s * 0.34, 1.3, 0.62, 0.34), { color: 0x5a0e00, glow: 0.1 }); });
    // Anchor flukes for horns.
    both((s) => {
      K.add(cyl(0.062, 0.05, 0.05, 16), xf(s * 0.242, 0.035, 0.02, 0, 0, -s * Q), DARK); K.add(tube([[s * 0.24, 0.035, 0.02], [s * 0.335, 0.045, 0.015], [s * 0.405, 0.12, 0.0], [s * 0.415, 0.235, -0.02]], (t) => lerp(0.034, 0.02, t), 18, 9), null, IRON);
      const p = profile([[0, 0.12], [0.052, 0.005], [0.018, 0.022], [0, -0.012], [-0.018, 0.022], [-0.052, 0.005]], 0.026, 0.008); K.add(p, xf(s * 0.415, 0.225, -0.02, -0.06, 0, s * 0.08), STUD); K.add(ring(0.031, 0.008, 14, 6), xf(s * 0.33, 0.045, 0.015, 0, Q, 0), RUST);
    });
    both((s) => K.add(tube([[s * 0.06, 0.16, 0.18], [s * 0.13, 0.08, 0.28], [s * 0.14, -0.1, 0.29], [s * 0.1, -0.27, 0.26]], 0.024, 16, 8), null, DARK)); for (const [x, y, z, a, b] of [[0.13, 0.19, 0.1, 0.5, -0.6], [0.165, 0.165, 0.09, 0.5, -0.8], [0.14, 0.17, 0.14, 0.7, -0.7], [-0.17, 0.14, 0.12, 0.6, 0.9], [-0.15, 0.17, 0.09, 0.4, 0.7]]) barnacle(K, x, y, z, a, b, 1.1);
    K.pop(); K.add(lathe([[0.25, -0.075], [0.27, -0.045], [0.262, -0.005], [0.225, 0.03], [0.19, 0.04]], 28), null, DARK); studs(K, 10, 0.258, -0.03, 0, 0.017);
  },
  // Origin at the waist.
  torso(K) {
    K.add(lathe([[0.17, -0.04], [0.2, 0.02], [0.195, 0.09], [0.225, 0.16], [0.24, 0.28], [0.245, 0.37], [0.21, 0.44], [0.14, 0.47], [0.001, 0.47]], 22), xf(0, 0, 0, 0, 0, 0, 1.08, 1, 0.82), CLOTH);
    // Breastplate, in two halves with a seam, and what is left of a chain across it.
    K.add(lathe([[0.215, 0.0], [0.24, 0.05], [0.255, 0.15], [0.245, 0.23], [0.2, 0.29], [0.15, 0.31]], 26), xf(0, 0.15, 0, 0, 0, 0, 1.07, 1, 0.86), IRON); K.add(ring(0.236, 0.014, 30, 7), xf(0, 0.17, 0, Q, 0, 0, 1.07, 0.86, 1), RUST); studs(K, 12, 0.262, 0.215, 0, 0.0125, 0.84); K.add(rbox(0.026, 0.25, 0.02, 0.006, 2), xf(0, 0.29, -0.212, 0.1, 0, 0), DARK);
    K.add(cyl(0.05, 0.05, 0.03, 20), xf(-0.105, 0.3, -0.198, Q, 0.42, 0), DARK); K.add(cyl(0.039, 0.039, 0.006, 18), xf(-0.1115, 0.3, -0.2125, Q, 0.42, 0), { color: 0xff7a12, glow: 0.3 }); K.add(rbox(0.006, 0.034, 0.003, 0.001, 1), xf(-0.1125, 0.306, -0.2165, 0, 0.42, 0.7), SOOT);
    for (let i = 0; i < 11; i++) { const t = i / 10, x = lerp(0.235, -0.2, t), y = 0.4 - 0.23 * t - Math.sin(t * Math.PI) * 0.045, z = -Math.sqrt(Math.max(0.0, 1 - (x / 0.29) ** 2)) * 0.226 - 0.012; K.add(ring(0.019, 0.0062, 10, 5), xf(x, y, z, i % 2 ? 0.2 : Q - 0.2, -x * 2.2, 0.6, 1.25, 0.9, 1), STUD); }
    // Shoulders like the ends of a boiler.
    both((s) => { K.push(xf(s * 0.285, 0.405, 0.0, 0, 0, -s * 0.46)); K.add(dome(0.158, 22, 9, 1.75), xf(0, -0.02, 0, 0, 0, 0, 1.02, 0.86, 1.06), IRON); K.add(ring(0.158, 0.0145, 26, 7), xf(0, -0.03, 0, Q, 0, 0, 1.0, 1.05, 1), RUST); studs(K, 9, 0.142, 0.044, 0, 0.013, 1.04); K.add(cyl(0.022, 0.001, 0.09, 8), xf(0, 0.15, 0), STUD); if (s > 0) for (const [x, z] of [[0.07, 0.06], [0.1, 0.03], [0.05, 0.1]]) barnacle(K, x, 0.1 - x * 0.25 - z * 0.2, z, 0.5, -0.6, 1.2); K.pop(); });
    // Belt, with the lead it takes to keep all this down.
    K.add(lathe([[0.2, -0.045], [0.218, -0.025], [0.218, 0.04], [0.2, 0.055]], 22), xf(0, 0, 0, 0, 0, 0, 1.07, 1, 0.84), DARK); for (let i = 0; i < 8; i++) { const a = -1.26 + i * 0.36 - Q; K.add(rbox(0.066, 0.1, 0.055, 0.012, 2), xf(Math.cos(a) * 0.238, -0.005, Math.sin(a) * 0.192, 0, -a - Q, 0), { color: 0x33383b, metal: 0.85, rough: 0.5 }); }
    // Two bottles and, between them, the mounting for the screw.
    both((s) => { K.add(pill(0.078, 0.27, 16), xf(s * 0.1, 0.2, 0.236), RUST); for (const y of [0.09, 0.31]) K.add(ring(0.082, 0.012, 18, 6), xf(s * 0.1, y, 0.236, Q, 0, 0), DARK); }); K.add(cyl(0.036, 0.03, 0.15, 14), xf(0, 0.235, 0.335, Q, 0, 0), DARK); K.add(ring(0.215, 0.014, 36, 7), xf(0, 0.235, 0.385), DARK); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + Q; K.add(cyl(0.0085, 0.0085, 0.19, 7), xf(Math.cos(a) * 0.125, 0.235 + Math.sin(a) * 0.125, 0.378, 0, 0, a - Q), DARK); }
  },
  // The screw: turns about Z.
  screw(K) { K.add(lathe([[0.034, -0.02], [0.036, 0.015], [0.024, 0.045], [0.001, 0.056]], 16), xf(0, 0, 0, Q, 0, 0), STUD); for (let i = 0; i < 4; i++) { const g = new THREE.SphereGeometry(1, 12, 8); K.add(g, xf(0, 0, 0, 0, 0, (i * TAU) / 4).multiply(xf(0.012, 0.106, 0.004, 0, 0.62, -0.16, 0.055, 0.088, 0.0075)), { color: 0xb8772c, metal: 1, rough: 0.3 }); } },
  hips(K) { K.add(ball(0.2, 18, 12), xf(0, -0.03, 0, 0, 0, 0, 1, 0.8, 0.84), CLOTH); K.add(rbox(0.13, 0.16, 0.03, 0.014, 2), xf(0, -0.1, -0.165, 0.06, 0, 0), IRON); K.add(rbox(0.09, 0.025, 0.036, 0.006, 1), xf(0, -0.05, -0.17, 0.06, 0, 0), RUST); },
  uarm(K) { K.add(ball(0.108, 14, 10), xf(0, -0.01, 0), CLOTH); K.add(sleeve(0.29, 0.096, 0.082, 4), null, CLOTH); K.add(cyl(0.098, 0.104, 0.075, 18), xf(0, -0.15, 0), IRON); for (const y of [-0.115, -0.185]) K.add(ring(0.101, 0.0085, 18, 6), xf(0, y, 0, Q, 0, 0), RUST); },
  farm(K) { K.add(sleeve(0.2, 0.082, 0.07, 3), null, CLOTH); K.add(lathe([[0.066, -0.24], [0.088, -0.235], [0.094, -0.1], [0.102, -0.055], [0.09, -0.05]], 18), null, IRON); K.add(ring(0.098, 0.01, 20, 6), xf(0, -0.056, 0, Q, 0, 0), RUST); K.add(ring(0.088, 0.01, 20, 6), xf(0, -0.232, 0, Q, 0, 0), RUST); for (let i = 0; i < 3; i++) K.add(cyl(0.011, 0.001, 0.05, 7), xf(0, -0.085 - i * 0.055, 0.108, Q, 0, 0), STUD); },
  thigh(K) { K.add(ball(0.12, 14, 10), null, CLOTH); K.add(sleeve(0.42, 0.12, 0.096, 5), null, CLOTH); K.add(rbox(0.16, 0.22, 0.05, 0.024, 3), xf(0, -0.16, -0.095, 0.05, 0, 0), IRON); both((s) => both((k) => K.add(ball(0.0105, 7, 5), xf(s * 0.058, -0.16 + k * 0.08, -0.121 - k * 0.004), STUD))); },
  shin(K) { K.add(ball(0.098, 14, 9), null, CLOTH); K.add(sleeve(0.36, 0.096, 0.08, 4), null, CLOTH); K.add(dome(0.098, 16, 7), xf(0, 0.0, -0.045, -Q, 0, 0, 0.95, 0.72, 1.05), IRON); K.add(cyl(0.02, 0.001, 0.06, 8), xf(0, 0, -0.13, -Q, 0, 0), STUD); K.add(lathe([[0.1, -0.36], [0.106, -0.33], [0.102, -0.14], [0.09, -0.1]], 20), null, IRON); for (const y of [-0.125, -0.33]) K.add(ring(0.1035, 0.0105, 20, 6), xf(0, y, 0, Q, 0, 0), RUST); },
  boot(K) { K.add(cyl(0.104, 0.09, 0.13, 18), xf(0, 0.0, 0.0), DARK); K.add(rbox(0.18, 0.12, 0.31, 0.05, 3), xf(0, -0.05, -0.05), IRON); K.add(rbox(0.186, 0.085, 0.11, 0.036, 3), xf(0, -0.06, -0.165), RUST); K.add(rbox(0.2, 0.04, 0.35, 0.014, 2), xf(0, -0.102, -0.055), DARK); both((s) => K.add(ball(0.013, 7, 5), xf(s * 0.062, -0.035, -0.213), STUD)); },
};
