// What the season puts in the air and on the sand: snow, spawn, sun-lit dust or living lights, and small things that grow.
// All of it is only for looks. Nothing here can be bumped into, hidden behind or picked up.
import * as THREE from 'three';
import { ball, cyl, Kit, LOOK, ring, tube, xf } from './kit.js';
import { material, SEA_GLSL, U } from './materials.js';
import { rng, TAU } from './util.js';
import { NOW } from './weather.js';

// How many, size from and to in metres, metres a second downwards (minus is up), how far it sways, two colours, how much it glows, and how strong.
const AIR = {
  frost: [1700, 0.014, 0.042, 1.15, 0.9, [0.86, 0.93, 1.0], [0.70, 0.82, 0.95], 0, 0.95],
  bloom: [380, 0.014, 0.040, -0.42, 0.7, [1.0, 0.44, 0.46], [1.0, 0.74, 0.60], 0.25, 0.85],
  lagoon: [170, 0.006, 0.016, -0.10, 0.6, [1.0, 0.95, 0.74], [0.62, 1.0, 0.92], 0.6, 0.6],
  lantern: [420, 0.014, 0.044, -0.16, 1.1, [0.06, 0.78, 1.0], [0.62, 0.22, 1.0], 1, 0.9],
}[NOW.id];

// A box of motes goes wherever the camera goes. What leaves on one side comes back on the other, so there are always enough and never more.
export function motes(scene) {
  const [n, s0, s1, fall, sway, c0, c1, glow, strong] = AIR, r = rng(41), seed = new Float32Array(n * 4); for (let i = 0; i < seed.length; i++) seed[i] = r();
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
        v.xy+=position.xy*big; gl_Position=vA>.004?projectionMatrix*v:vec4(2.,2.,2.,1.); }`,
    fragmentShader: /* glsl */`varying vec2 u; varying float vA; varying vec3 vW; varying float vR; ${SEA_GLSL}
      void main(){ float r=length(u); if(r>1.) discard; vec3 c=mix(${v3(c0)},${v3(c1)},step(.55,fract(vR*31.7)));
        float core=smoothstep(1.,.25,r), a=core*vA*${f(strong)}; c*=mix(uAmb*${f(1 - glow * 0.4)}, vec3(1.), ${f(glow)})*(1.+${f(glow * 2.2)}*smoothstep(.5,.0,r)); c=applySea(c,vW); gl_FragColor=vec4(c*a, a*${f(1 - glow * 0.75)}); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 6; scene.add(o); return o;
}

// One small growth for each season, about knee high.
const GROW = {
  frost(K, r) { const o = { look: LOOK.frost, color: 0xffffff, rough: 0.1 }; for (const [a, d, h, w, t] of [[0, 0, 0.62, 0.085, 0.08], [0.6, 0.12, 0.44, 0.065, 0.42], [2.3, 0.13, 0.50, 0.07, 0.36], [3.9, 0.12, 0.34, 0.06, 0.55], [5.2, 0.11, 0.40, 0.055, 0.46], [1.5, 0.2, 0.2, 0.045, 0.75], [4.6, 0.21, 0.18, 0.04, 0.8]]) { K.push(xf(Math.cos(a) * d * 0.7, -0.05, Math.sin(a) * d * 0.7, 0, -a, -t)); K.add(cyl(w * 0.6, w, h * 0.86, 6), xf(0, h * 0.29, 0, 0, r() * TAU), o); K.add(cyl(w, 0.002, h * 0.28, 6), xf(0, h * 0.86, 0), o); K.pop(); } },
  bloom(K, r) { const o = { look: LOOK.plain, color: 0xb30f3c, color2: 0xff5747, rough: 0.45 }; for (const [a, d, h, w] of [[0.3, 0, 0.30, 0.20], [2.2, 0.27, 0.19, 0.15], [4.2, 0.25, 0.14, 0.13]]) { const x = Math.cos(a) * d, z = Math.sin(a) * d; K.add(cyl(w * 0.5, w * 0.34, h, 9), xf(x, h / 2 - 0.03, z), o); K.add(ball(w * 0.42, 10, 6), xf(x, h, z, 0, 0, 0, 1, 0.5, 1), { look: LOOK.plain, color: 0xffd28a, rough: 0.5 }); for (let i = 0; i < 18; i++) { const q = i * 2.4 + r() * 0.3, c = Math.cos(q), s = Math.sin(q); K.add(tube([[x + c * w * 0.3, h - 0.01, z + s * w * 0.3], [x + c * w * 0.85, h + w * 0.50, z + s * w * 0.85], [x + c * w * 1.3, h + w * (0.25 + r() * 0.7), z + s * w * 1.3]], (t) => w * 0.12 * (1 - t * 0.3), 5, 5), null, o); } } },
  lagoon(K, r) { const o = { look: LOOK.coral, color: 0xff8a3c, rough: 0.6 }; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, c = Math.cos(a), s = Math.sin(a); K.add(tube([[0, 0.035, 0], [c * 0.1, 0.045, s * 0.1], [c * 0.21, 0.02, s * 0.21]], (t) => 0.052 * (1 - t * 0.72), 6, 6), null, o); } for (const [x, z, y, k] of [[0.34, 0.18, 0.6, 1], [-0.3, 0.26, 2.4, 0.75]]) { K.push(xf(x, 0.01, z, 0, y, 0, k)); for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.3; K.add(tube([[0, 0.02, 0.02], [Math.sin(a) * 0.09, 0.06, Math.cos(a) * 0.09], [Math.sin(a) * 0.16, 0.03, Math.cos(a) * 0.16]], (t) => 0.010 + 0.016 * t, 4, 5), null, { look: LOOK.bone, color: i % 2 ? 0xffd9c4 : 0xfff6ea, rough: 0.5 }); } K.pop(); } r(); },
  lantern(K, r) { for (const [a, d, h, w] of [[0, 0, 0.62, 0.075], [2.1, 0.14, 0.42, 0.055], [4.4, 0.16, 0.30, 0.048]]) { const x = Math.cos(a) * d, z = Math.sin(a) * d, b = 0.05 + r() * 0.05; K.add(tube([[x, -0.03, z], [x + b * 0.3, h * 0.5, z - b], [x + b, h, z]], (t) => 0.020 * (1 - t * 0.5), 8, 6), null, { look: LOOK.lantern, color: 0xffffff }); K.add(ball(w, 12, 9), xf(x + b, h + w * 0.7, z, 0, 0, 0, 1, 1.25, 1), { look: LOOK.lit, color: a > 2 && a < 3 ? 0x9a4bff : 0x19c8ff, uv: [0.4, 1] }); K.add(ring(w * 0.92, w * 0.16, 14, 5), xf(x + b, h + w * 0.1, z, Math.PI / 2), { look: LOOK.lantern, color: 0xffffff }); } },
};
// They come up in twos and threes on open ground, clear of walls, pools, vents and anywhere something is put down.
export function growths(scene, W) {
  const r = rng(77), K = new Kit(); GROW[NOW.id](K, r); const g = K.geometry(), m = material('prop'), by = [[], [], [], []], at = [], { T } = W, near = (L, x, z, d) => L.some((c) => Math.hypot(c.x - x, c.z - z) < d), taken = [...W.chests, ...W.spots, ...W.vents];
  const open = (x, z) => T.sample(x, z, 1) > 222 && !T.isPool(x, z) && Math.abs(T.height(x + 0.7, z) - T.height(x - 0.7, z)) + Math.abs(T.height(x, z + 0.7) - T.height(x, z - 0.7)) < 0.75 && !near(taken, x, z, 2);
  for (let i = 0; i < 1500 && at.length < 170; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 146, cx = Math.cos(a) * d, cz = Math.sin(a) * d; if (!open(cx, cz) || near(at, cx, cz, 6)) continue; at.push({ x: cx, z: cz }); for (let j = 0, n = r.int(1, 3); j < n; j++) { const b = r() * TAU, q = j ? r.range(0.7, 1.5) : 0, x = cx + Math.cos(b) * q, z = cz + Math.sin(b) * q; if (j && !open(x, z)) continue; by[(x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)].push({ x, z, y: T.height(x, z), yaw: r() * TAU, s: j ? r.range(0.45, 0.8) : r.range(0.8, 1.35) }); } }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3();
  return by.filter((l) => l.length).map((l) => { const im = new THREE.InstancedMesh(g, m, l.length); im.castShadow = im.receiveShadow = true; l.forEach((k, i) => { M.compose(P.set(k.x, k.y, k.z), Q.setFromAxisAngle(Y, k.yaw), S.setScalar(k.s)); im.setMatrixAt(i, M); }); im.computeBoundingSphere(); scene.add(im); return im; });
}
