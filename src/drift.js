// What the season puts in the air and on the sand: snow, spawn, sun-lit dust or living lights, and small things that grow.
// All of it is only for looks. Nothing here can be bumped into, hidden behind or picked up.
import * as THREE from 'three';
import { ball, cyl, Kit, lathe, LOOK, ring, tube, xf } from './kit.js';
import { material, SEA_GLSL, U } from './materials.js';
import { field } from './sight.js';
import { rng, TAU } from './util.js';
import { NOW } from './weather.js';

// How many, size from and to in metres, metres a second downwards (minus is up), how far it sways, two colours, how much it glows, how strong, and how drawn out it is.
const AIR = {
  frost: [1700, 0.014, 0.042, 1.15, 0.9, [0.86, 0.93, 1.0], [0.70, 0.82, 0.95], 0, 0.95],
  bloom: [380, 0.014, 0.040, -0.42, 0.7, [1.0, 0.44, 0.46], [1.0, 0.74, 0.60], 0.25, 0.85],
  lagoon: [170, 0.006, 0.016, -0.10, 0.6, [1.0, 0.95, 0.74], [0.62, 1.0, 0.92], 0.6, 0.6],
  lantern: [420, 0.014, 0.044, -0.16, 1.1, [0.06, 0.78, 1.0], [0.62, 0.22, 1.0], 1, 0.9],
  taffy: [330, 0.012, 0.030, 0.45, 0.8, [1.0, 0.24, 0.46], [0.22, 0.88, 0.66], 0.12, 0.95],
  thunder: [760, 0.004, 0.008, 9.5, 0.15, [0.62, 0.74, 0.80], [0.50, 0.62, 0.70], 0, 0.42, 26],
  starfall: [300, 0.010, 0.030, 0.42, 0.7, [1.0, 0.74, 0.28], [0.62, 0.78, 1.0], 1, 0.9],
  ember: [430, 0.007, 0.022, -0.62, 1.2, [1.0, 0.36, 0.05], [1.0, 0.64, 0.16], 1, 0.95],
}[NOW.id];

// A box of motes goes wherever the camera goes. What leaves on one side comes back on the other, so there are always enough and never more.
export function motes(scene) {
  const [n, s0, s1, fall, sway, c0, c1, glow, strong, long = 1] = AIR, r = rng(41), seed = new Float32Array(n * 4); for (let i = 0; i < seed.length; i++) seed[i] = r();
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.setAttribute('iSeed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = n;
  const f = (x) => x.toFixed(4), v3 = (c) => `vec3(${c.map(f)})`;
  const m = new THREE.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`attribute vec4 iSeed; uniform float uTime,uSea; uniform vec3 uTide; varying vec2 u; varying float vA; varying vec3 vW; varying float vR;
      void main(){ u=position.xy; vR=iSeed.w; const vec3 B=vec3(20.,12.,20.); float t=uTime, q=iSeed.w*6.2832;
        vec3 p=iSeed.xyz*B+vec3(sin(t*.41+q*3.)*${f(sway)}+t*.35, -t*${f(fall)}*(.7+.6*fract(iSeed.w*7.3)), cos(t*.33+q*5.)*${f(sway)}+t*.22);
        p=mod(p-cameraPosition+B*.5,B)-B*.5; vec3 e=abs(p)/B*2.; vW=p+cameraPosition; vec4 v=viewMatrix*vec4(vW,1.);
        float k=fract(iSeed.w*13.7), s=mix(${f(s0)},${f(s1)},k*k), low=-v.z*.0013, big=max(s,low);     // never thinner than a dot
        float dry=max(step(length(vW.xz-uTide.xy),uTide.z-.8),step(uSea+1.,vW.y));
        vA=smoothstep(1.,.6,max(max(e.x,e.y),e.z))*smoothstep(.35,1.5,-v.z)*${glow > 0.2 ? '(.45+.55*sin(t*1.4+q*9.))*' : ''}min(1.,s*s/(big*big)*1.6)*${fall > 0 ? 'dry' : '1.'};
        ${long > 1 ? `v.x+=position.x*big; v.xyz+=(viewMatrix*vec4(0.,position.y*s*${f(long)},0.,0.)).xyz;` : 'v.xy+=position.xy*big;'} gl_Position=vA>.004?projectionMatrix*v:vec4(2.,2.,2.,1.); }`,
    fragmentShader: /* glsl */`varying vec2 u; varying float vA; varying vec3 vW; varying float vR; ${SEA_GLSL}
      void main(){ float r=length(u); if(r>1.) discard; vec3 c=mix(${v3(c0)},${v3(c1)},step(.55,fract(vR*31.7)));
        float core=smoothstep(1.,.25,r), a=core*vA*${f(strong)}; c*=mix(uAmb*${f(1 - glow * 0.4)}, vec3(1.), ${f(glow)})*(1.+${f(glow * 2.2)}*smoothstep(.5,.0,r)); c=applySea(c,vW); gl_FragColor=vec4(c*a, a*${f(1 - glow * 0.75)}); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 6; scene.add(o); return o;
}

// One small growth for each season, about knee high.
const GROW = {
  frost(K, r) { const o = { look: LOOK.frost, color: 0xffffff, rough: 0.1 }; for (const [a, d, h, w, t] of [[0, 0, 0.62, 0.085, 0.08], [0.6, 0.12, 0.44, 0.065, 0.42], [2.3, 0.13, 0.50, 0.07, 0.36], [3.9, 0.12, 0.34, 0.06, 0.55], [5.2, 0.11, 0.40, 0.055, 0.46], [1.5, 0.2, 0.2, 0.045, 0.75], [4.6, 0.21, 0.18, 0.04, 0.8]]) { K.push(xf(Math.cos(a) * d * 0.7, -0.05, Math.sin(a) * d * 0.7, 0, -a, -t)); K.add(cyl(w * 0.6, w, h * 0.86, 6), xf(0, h * 0.29, 0, 0, r() * TAU), o); K.add(cyl(w, 0.002, h * 0.28, 6), xf(0, h * 0.86, 0), o); K.pop(); } },
  bloom(K, r) { const o = { look: LOOK.plain, color: 0xb30f3c, color2: 0xff5747, rough: 0.45 }; for (const [a, d, h, w, n] of [[0.3, 0, 0.30, 0.20, 16], [2.2, 0.27, 0.19, 0.15, 12], [4.2, 0.25, 0.14, 0.13, 11]]) { const x = Math.cos(a) * d, z = Math.sin(a) * d; K.add(cyl(w * 0.5, w * 0.34, h, 8, true), xf(x, h / 2 - 0.03, z), o); K.add(ball(w * 0.42, 8, 4), xf(x, h, z, 0, 0, 0, 1, 0.5, 1), { look: LOOK.plain, color: 0xffd28a, rough: 0.5 }); for (let i = 0; i < n; i++) { const q = i * 2.4 + r() * 0.3, c = Math.cos(q), s = Math.sin(q); K.add(tube([[x + c * w * 0.3, h - 0.01, z + s * w * 0.3], [x + c * w * 0.85, h + w * 0.50, z + s * w * 0.85], [x + c * w * 1.3, h + w * (0.25 + r() * 0.7), z + s * w * 1.3]], (t) => w * (t < 1 ? 0.135 - t * 0.02 : 0.035), 3, 4), null, o); } } },
  lagoon(K, r) { const o = { look: LOOK.coral, color: 0xff8a3c, rough: 0.6 }; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, c = Math.cos(a), s = Math.sin(a); K.add(tube([[0, 0.035, 0], [c * 0.1, 0.045, s * 0.1], [c * 0.21, 0.02, s * 0.21]], (t) => 0.052 * (1 - t * 0.72), 4, 5), null, o); } for (const [x, z, y, k] of [[0.34, 0.18, 0.6, 1], [-0.3, 0.26, 2.4, 0.75]]) { K.push(xf(x, 0.01, z, 0, y, 0, k)); for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.3; K.add(tube([[0, 0.02, 0.02], [Math.sin(a) * 0.09, 0.06, Math.cos(a) * 0.09], [Math.sin(a) * 0.16, 0.03, Math.cos(a) * 0.16]], (t) => 0.010 + 0.016 * t, 3, 4), null, { look: LOOK.bone, color: i % 2 ? 0xffd9c4 : 0xfff6ea, rough: 0.5 }); } K.pop(); } r(); },
  lantern(K, r) { for (const [a, d, h, w] of [[0, 0, 0.62, 0.075], [2.1, 0.14, 0.42, 0.055], [4.4, 0.16, 0.30, 0.048]]) { const x = Math.cos(a) * d, z = Math.sin(a) * d, b = 0.05 + r() * 0.05; K.add(tube([[x, -0.03, z], [x + b * 0.3, h * 0.5, z - b], [x + b, h, z]], (t) => 0.020 * (1 - t * 0.5), 5, 5), null, { look: LOOK.lantern, color: 0xffffff }); K.add(ball(w, 10, 6), xf(x + b, h + w * 0.7, z, 0, 0, 0, 1, 1.25, 1), { look: LOOK.lit, color: a > 2 && a < 3 ? 0x9a4bff : 0x19c8ff, uv: [0.4, 1] }); K.add(ring(w * 0.92, w * 0.16, 10, 4), xf(x + b, h + w * 0.1, z, Math.PI / 2), { look: LOOK.lantern, color: 0xffffff }); } },
  // Lollipops, and a jelly.
  taffy(K, r) { for (const [a, d, h, w, t] of [[0.4, 0.02, 0.56, 0.135, 0.1], [2.5, 0.2, 0.36, 0.1, 0.28], [4.6, 0.19, 0.25, 0.082, -0.22]]) { K.push(xf(Math.cos(a) * d, -0.05, Math.sin(a) * d, 0, r() * TAU, t)); K.add(cyl(0.011, 0.011, h, 5, true), xf(0, h / 2, 0), { color: 0xfff6ea, rough: 0.4 }); [0xf0184c, 0xfff0dc].forEach((color, j) => K.add(tube(Array.from({ length: 14 }, (_, i) => { const q = j * Math.PI + i * 0.68, k = w * (0.08 + (0.78 * i) / 13); return [Math.cos(q) * k, h + w * 0.8 + Math.sin(q) * k, 0]; }), (t) => w * 0.17 * Math.min(1, (1 - t) * 9), w > 0.12 ? 22 : 17, w > 0.12 ? 6 : 5), null, { color, rough: 0.12 })); K.pop(); } K.add(ball(0.1, 10, 6), xf(-0.22, 0, 0.12, 0, 0, 0, 1, 1.15, 1), { color: 0x16b07c, color2: 0x7ff0cc, rough: 0.3 }); },
  // Where lightning has gone into the sand and turned it to glass.
  thunder(K, r) { const o = { color: 0x2c3036, color2: 0x8d8a80, rough: 0.12, look: LOOK.glass }, lit = { color: 0xffd46a, look: LOOK.lit, rough: 0.2, uv: [0.3, 1] }; for (const [a, h, n, w] of [[0.2, 0.62, 6, 0.030], [2.4, 0.42, 5, 0.024], [4.5, 0.32, 4, 0.021]]) { let x = Math.cos(a) * 0.05, y = -0.04, z = Math.sin(a) * 0.05; for (let i = 0; i < n; i++) { const b = a + (i % 2 ? -1 : 1) * (0.7 + r() * 0.5), l = (h / n) * 0.62, p = [x + Math.cos(b) * l, y + h / n, z + Math.sin(b) * l], k = 1 - i / (n + 1); K.add(tube([[x, y, z], [(x + p[0]) / 2, (y + p[1]) / 2, (z + p[2]) / 2], p], (t) => w * (k - (t * 0.75) / (n + 1)), 2, 6), null, o); if (i > 1) K.add(tube([p, [p[0] + Math.cos(b + 0.5) * l * 0.5, p[1] + l * 0.7, p[2] + Math.sin(b + 0.5) * l * 0.5], [p[0] + Math.cos(b) * l * 0.9, p[1] + l * 1.1, p[2] + Math.sin(b) * l * 0.9]], (t) => w * 0.55 * k * (1 - t), 2, 4), null, o); [x, y, z] = p; } K.add(ball(w * 0.55, 6, 5), xf(x, y, z), lit); } },
  // Stars that came down here: one has landed on its points.
  starfall(K, r) { const o = { color: 0xffc23c, look: LOOK.lit, rough: 0.3, uv: [0.2, 1] }, arms = (R, w) => { for (let i = 0; i < 5; i++) { const q = (i / 5) * TAU + 0.31; K.add(tube([[0, 0, 0], [Math.cos(q) * R * 0.55, 0.006, Math.sin(q) * R * 0.55], [Math.cos(q) * R, 0, Math.sin(q) * R]], (t) => w * (1 - t * 0.78), 3, 6), null, o); } }; for (const [x, y, z, a, t, R] of [[0, 0.2, 0, 0.6, 1.25, 0.25], [0.3, 0.035, 0.16, 1.9, 0.12, 0.15], [-0.22, 0.03, 0.22, 3.4, -0.1, 0.11]]) { K.push(xf(x, y, z, 0, a + r() * 0.2, t)); arms(R, R * 0.3); K.pop(); } },
  // Little chimneys, lit from inside.
  ember(K, r) { for (const [x, z, h, w, t] of [[0, 0, 0.56, 0.13, 0.06], [0.22, 0.1, 0.34, 0.1, -0.16], [-0.14, 0.2, 0.22, 0.085, 0.2]]) { K.push(xf(x, -0.04, z, 0, r() * TAU, t)); K.add(lathe([[w * 1.25, 0], [w * 0.95, h * 0.22], [w * 0.80, h * 0.36], [w * 0.88, h * 0.44], [w * 0.62, h * 0.66], [w * 0.68, h * 0.74], [w * 0.46, h * 0.96], [w * 0.38, h], [w * 0.28, h * 0.97], [w * 0.2, h * 0.86]], 9), null, { look: LOOK.ember, color: 0xffffff }); K.add(ball(w * 0.24, 9, 6), xf(0, h * 0.90, 0), { look: LOOK.lit, color: 0xff6a14, uv: [0.35, 1] }); K.pop(); } },
};
// They come up in twos and threes on open ground, clear of walls, pools, vents and anywhere something is put down.
export function growths(scene, W) {
  const r = rng(77), K = new Kit(); GROW[NOW.id](K, r); const g = K.geometry(), m = material('prop'), all = [], at = [], { T } = W, near = (L, x, z, d) => L.some((c) => Math.hypot(c.x - x, c.z - z) < d), taken = [...W.chests, ...W.spots, ...W.vents];
  const open = (x, z) => T.sample(x, z, 1) > 222 && !T.isPool(x, z) && Math.abs(T.height(x + 0.7, z) - T.height(x - 0.7, z)) + Math.abs(T.height(x, z + 0.7) - T.height(x, z - 0.7)) < 0.75 && !near(taken, x, z, 2);
  for (let i = 0; i < 1500 && at.length < 170; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 146, cx = Math.cos(a) * d, cz = Math.sin(a) * d; if (!open(cx, cz) || near(at, cx, cz, 6)) continue; at.push({ x: cx, z: cz }); for (let j = 0, n = r.int(1, 3); j < n; j++) { const b = r() * TAU, q = j ? r.range(0.7, 1.5) : 0, x = cx + Math.cos(b) * q, z = cz + Math.sin(b) * q; if (j && !open(x, z)) continue; all.push({ x, z, y: T.height(x, z), yaw: r() * TAU, s: j ? r.range(0.45, 0.8) : r.range(0.8, 1.35) }); } }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3();
  const im = new THREE.InstancedMesh(g, m, all.length); im.castShadow = im.receiveShadow = true; all.forEach((k, i) => { M.compose(P.set(k.x, k.y, k.z), Q.setFromAxisAngle(Y, k.yaw), S.setScalar(k.s)); im.setMatrixAt(i, M); }); scene.add(im); return [field(im)];
}
