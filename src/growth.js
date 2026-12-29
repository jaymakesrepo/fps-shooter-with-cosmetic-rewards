// Kelp, sea grass, signal flags and painted lettering: everything soft or flat.
import * as THREE from 'three';
import { wet } from './materials.js';
import { ON_WEED } from './weather.js';

const SWAY = (k) => `{ vec3 ip=instanceMatrix[3].xyz; float h=position.y*instanceMatrix[1].y; float w=sin(uTime*.9+ip.x*.21+h*.32)+.5*sin(uTime*1.7+ip.z*.33+h*.5); transformed.x+=w*${k}*position.y*position.y; transformed.z+=cos(uTime*.8+ip.z*.19+h*.3)*${k}*.8*position.y*position.y; }`;

export function kelp(scene, list) {
  const p = [], c = [], n = [], ix = [];
  const quad = (a, b, w0, w1, ang, col0, col1) => { const s = Math.sin(ang), q = Math.cos(ang), k = p.length / 3; p.push(a[0] - q * w0, a[1], a[2] - s * w0, a[0] + q * w0, a[1], a[2] + s * w0, b[0] - q * w1, b[1], b[2] - s * w1, b[0] + q * w1, b[1], b[2] + s * w1); for (let i = 0; i < 4; i++) { n.push(-s, 0.55, q); c.push(...(i < 2 ? col0 : col1)); } ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); };
  const stem = [0.10, 0.085, 0.02], leaf0 = [0.15, 0.13, 0.025], leaf1 = [0.42, 0.33, 0.05];
  for (let i = 0; i < 6; i++) { quad([0, i / 6, 0], [0, (i + 1) / 6, 0], 0.05, 0.045, 0, stem, stem); quad([0, i / 6, 0], [0, (i + 1) / 6, 0], 0.05, 0.045, 1.57, stem, stem); }
  // Long narrow blades hung from gas floats, wrinkled along their length and trailing down.
  const float = (x, y, z) => { const k = p.length / 3, a = 0.058, h = 0.0125; for (const [i, j, l] of [[a, 0, 0], [-a, 0, 0], [0, h, 0], [0, -h, 0], [0, 0, a], [0, 0, -a]]) { p.push(x + i, y + j, z + l); n.push(Math.sign(i), Math.sign(j), Math.sign(l)); c.push(0.40, 0.30, 0.055); } for (const [i, j, l] of [[2, 4, 0], [2, 0, 5], [2, 5, 1], [2, 1, 4], [3, 0, 4], [3, 5, 0], [3, 1, 5], [3, 4, 1]]) ix.push(k + i, k + j, k + l); };
  for (let i = 0; i < 30; i++) {
    const y = 0.05 + (i / 30) * 0.95, a = i * 2.4, L = 0.62 + Math.sin(i * 1.7) * 0.2, cx = Math.cos(a), cz = Math.sin(a), tw = 0.5 * Math.sin(i * 2.9), d = 0.055 + 0.03 * Math.sin(i * 4.1);
    const at = (t) => [cx * (0.07 + L * Math.sin(t * 1.35)) - cz * tw * t * t, y + 0.02 * Math.sin(t * 3.1) - d * t * t * t, cz * (0.07 + L * Math.sin(t * 1.35)) + cx * tw * t * t];
    const w = [0.02, 0.062, 0.05, 0.058, 0.003];
    float(cx * 0.07, y, cz * 0.07);
    for (let k = 0; k < 4; k++) quad(at(k / 4), at((k + 1) / 4), w[k], w[k + 1], a + 1.57, k ? leaf1 : leaf0, leaf1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix);
  const m = wet(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.62 }), { key: 'kelp', begin: SWAY('.55'), surface: `${ON_WEED} totalEmissiveRadiance+=diffuseColor.rgb*pow(max(dot(normalize(vWPos-cameraPosition),uSun),0.),3.)*1.6; occl=.75;` });
  const im = new THREE.InstancedMesh(g, m, list.length); im.castShadow = im.receiveShadow = true;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  list.forEach((k, i) => { M.compose(P.set(k.x, k.y, k.z), Q.setFromAxisAngle(Y, k.yaw), S.set(k.s, k.h, k.s)); im.setMatrixAt(i, M); im.setColorAt(i, C.setRGB(0.8 + k.k * 0.5, 0.85 + k.k * 0.35, 0.7 + k.k * 0.5)); });
  im.computeBoundingSphere(); im.boundingSphere.radius += 6; scene.add(im);
  return im;
}

export function tufts(scene, list) {
  const p = [], n = [], c = [], ix = [];
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785 + (i % 3) * 0.2, s = 0.4 + (i % 4) * 0.2, cx = Math.cos(a), cz = Math.sin(a), k = p.length / 3, w = 0.045;
    for (const [t, q] of [[0, 1], [0.55, 0.85], [1, 0.12]]) { const o = t * t * s * 0.85, x = cx * (0.06 + o), z = cz * (0.06 + o); p.push(x - cz * w * q, t * s, z + cx * w * q, x + cz * w * q, t * s, z - cx * w * q); for (let j = 0; j < 2; j++) { n.push(cx * 0.3, 1, cz * 0.3); c.push(0.10 + t * 0.16, 0.13 + t * 0.20, 0.03 + t * 0.03); } }
    ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4, k + 3, k + 5, k + 4);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix);
  const m = wet(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 }), { key: 'tuft', begin: SWAY('.12'), surface: ON_WEED });
  const by = [[], [], [], []]; for (const t of list) by[(t.x > 0 ? 1 : 0) + (t.z > 0 ? 2 : 0)].push(t);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), out = [];
  for (const l of by) { if (!l.length) continue; const im = new THREE.InstancedMesh(g, m, l.length); im.receiveShadow = true; l.forEach((k, i) => { M.compose(P.set(k.x, k.y - 0.03, k.z), Q.setFromAxisAngle(Y, k.yaw), S.setScalar(k.s)); im.setMatrixAt(i, M); im.setColorAt(i, k.k > 0.72 ? C.setRGB(1.9, 0.75, 0.8) : C.setRGB(0.8 + k.k * 0.5, 0.95, 0.8)); }); im.computeBoundingSphere(); scene.add(im); out.push(im); }
  return out;
}

// ---- the 26 international signal flags ----------------------------------------
const W = '#f4f1e6', B = '#1b4fa3', RD = '#d3202f', Y = '#fbc50d', K = '#16181b';
export function drawFlag(g, id, x, y, w, h) {
  const f = (c, a, b, d, e) => { g.fillStyle = c; g.fillRect(x + a * w, y + b * h, d * w, e * h); };
  const poly = (c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(x + a * w, y + b * h) : g.moveTo(x + a * w, y + b * h))); g.fill(); };
  const line = (c, a, b, d, e, t) => { g.strokeStyle = c; g.lineWidth = t * h; g.beginPath(); g.moveTo(x + a * w, y + b * h); g.lineTo(x + d * w, y + e * h); g.stroke(); };
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  switch ('ABCDEFGHIJKLMNOPQRSTUVWXYZ'[id]) {
    case 'A': f(W, 0, 0, 0.5, 1); f(B, 0.5, 0, 0.5, 1); break;
    case 'B': f(RD, 0, 0, 1, 1); break;
    case 'C': [B, W, RD, W, B].forEach((c, i) => f(c, 0, i / 5, 1, 0.21)); break;
    case 'D': f(Y, 0, 0, 1, 1); f(B, 0, 0.25, 1, 0.5); break;
    case 'E': f(B, 0, 0, 1, 0.5); f(RD, 0, 0.5, 1, 0.5); break;
    case 'F': f(W, 0, 0, 1, 1); poly(RD, [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]]); break;
    case 'G': for (let i = 0; i < 6; i++) f(i % 2 ? B : Y, i / 6, 0, 0.17, 1); break;
    case 'H': f(W, 0, 0, 0.5, 1); f(RD, 0.5, 0, 0.5, 1); break;
    case 'I': f(Y, 0, 0, 1, 1); g.fillStyle = K; g.beginPath(); g.arc(x + w / 2, y + h / 2, h * 0.24, 0, 7); g.fill(); break;
    case 'J': f(B, 0, 0, 1, 1); f(W, 0, 0.333, 1, 0.334); break;
    case 'K': f(Y, 0, 0, 0.5, 1); f(B, 0.5, 0, 0.5, 1); break;
    case 'L': f(Y, 0, 0, 1, 1); f(K, 0.5, 0, 0.5, 0.5); f(K, 0, 0.5, 0.5, 0.5); break;
    case 'M': f(B, 0, 0, 1, 1); line(W, 0, 0, 1, 1, 0.17); line(W, 1, 0, 0, 1, 0.17); break;
    case 'N': for (let i = 0; i < 16; i++) f((i + (i >> 2)) % 2 ? W : B, (i % 4) / 4, (i >> 2) / 4, 0.26, 0.26); break;
    case 'O': poly(Y, [[0, 0], [0, 1], [1, 1]]); poly(RD, [[0, 0], [1, 0], [1, 1]]); break;
    case 'P': f(B, 0, 0, 1, 1); f(W, 0.33, 0.33, 0.34, 0.34); break;
    case 'Q': f(Y, 0, 0, 1, 1); break;
    case 'R': f(RD, 0, 0, 1, 1); f(Y, 0.4, 0, 0.2, 1); f(Y, 0, 0.4, 1, 0.2); break;
    case 'S': f(W, 0, 0, 1, 1); f(B, 0.32, 0.32, 0.36, 0.36); break;
    case 'T': f(RD, 0, 0, 0.334, 1); f(W, 0.333, 0, 0.334, 1); f(B, 0.666, 0, 0.334, 1); break;
    case 'U': f(W, 0, 0, 1, 1); f(RD, 0, 0, 0.5, 0.5); f(RD, 0.5, 0.5, 0.5, 0.5); break;
    case 'V': f(W, 0, 0, 1, 1); line(RD, 0, 0, 1, 1, 0.17); line(RD, 1, 0, 0, 1, 0.17); break;
    case 'W': f(B, 0, 0, 1, 1); f(W, 0.18, 0.2, 0.64, 0.6); f(RD, 0.36, 0.38, 0.28, 0.24); break;
    case 'X': f(W, 0, 0, 1, 1); f(B, 0.4, 0, 0.2, 1); f(B, 0, 0.4, 1, 0.2); break;
    case 'Y': f(Y, 0, 0, 1, 1); for (let i = -4; i < 5; i++) line(RD, i * 0.4 - 0.1, 1, i * 0.4 + 0.9, 0, 0.14); break;
    default: poly(K, [[0, 0], [0.5, 0.5], [0, 1]]); poly(Y, [[0, 0], [1, 0], [0.5, 0.5]]); poly(B, [[1, 0], [1, 1], [0.5, 0.5]]); poly(RD, [[0, 1], [0.5, 0.5], [1, 1]]);
  }
  g.restore();
}
let flagMat = null;
export function flagMaterial() {
  if (flagMat) return flagMat;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.fillStyle = W; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 26; i++) drawFlag(g, i, (i % 8) * 128, (i >> 3) * 128, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (flagMat = wet(new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.85 }), {
    key: 'flag', vpars: 'attribute float iFlag;',
    begin: '{ float ph=instanceMatrix[3].x*.7+instanceMatrix[3].z*.5; transformed.z+=sin(position.y*-5.+uTime*5.+ph)*.10*-position.y+sin(position.x*4.+uTime*3.4+ph)*.06*-position.y; vMapUv=(vec2(mod(iFlag,8.),3.-floor(iFlag/8.))+clamp(vMapUv,.02,.98))*vec2(.125,.25); }',
    surface: 'totalEmissiveRadiance+=diffuseColor.rgb*.10;',
  }));
}
export function flagGeometry() { const g = new THREE.PlaneGeometry(1, 1, 5, 6); g.translate(0, -0.5, 0); return g; }
export function flags(scene, list) {
  const g = flagGeometry(), id = new Float32Array(list.length); list.forEach((f, i) => (id[i] = f.id)); g.setAttribute('iFlag', new THREE.InstancedBufferAttribute(id, 1));
  const im = new THREE.InstancedMesh(g, flagMaterial(), list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  list.forEach((f, i) => { M.compose(new THREE.Vector3(f.x, f.y, f.z), Q.setFromEuler(E.set(0, f.yaw, 0)), new THREE.Vector3(f.s, f.s, f.s)); im.setMatrixAt(i, M); });
  im.castShadow = true; im.frustumCulled = false; scene.add(im); return im;
}

// Stencilled names on hulls and containers, drawn into one atlas.
export function lettering(scene, labels, font) {
  const names = [...new Set(labels.map((l) => l.text))], c = document.createElement('canvas'), RH = 128; c.width = 1024; c.height = 1024; const g = c.getContext('2d');
  g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#fff';
  names.forEach((n, i) => { let s = 118; do { g.font = `800 ${s}px ${font}`; s -= 4; } while (g.measureText(n).width > 990); g.fillText(n, 512, i * RH + RH * 0.54); });
  // Wear: punch holes so it looks painted long ago.
  g.globalCompositeOperation = 'destination-out'; let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) { g.globalAlpha = 0.25 + rnd() * 0.5; g.beginPath(); g.ellipse(rnd() * 1024, rnd() * 1024, rnd() * 9 + 1, rnd() * 4 + 1, rnd() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; const p = [], n = [], u = [], col = [], ix = [], v = new THREE.Vector3(), nm = new THREE.Matrix3(), C = new THREE.Color();
  for (const l of labels) { const row = names.indexOf(l.text), k = p.length / 3; nm.getNormalMatrix(l.m); C.set(l.color); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { v.set((a * l.w) / 2, (b * l.h) / 2, 0).applyMatrix4(l.m); p.push(v.x, v.y, v.z); v.set(0, 0, 1).applyMatrix3(nm).normalize(); n.push(v.x, v.y, v.z); u.push(a * 0.5 + 0.5, 1 - ((row + 0.5 - b * 0.5) * RH) / 1024); col.push(C.r, C.g, C.b); } ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); q.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); q.setIndex(ix);
  const m = wet(new THREE.MeshStandardMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { key: 'label' });
  const mesh = new THREE.Mesh(q, m); mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
