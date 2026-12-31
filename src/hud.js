// Everything drawn flat on the visor: chart, compass, health, weapons, messages.
import * as THREE from 'three';
import { AMMO, BAG, CREW, GUNS, ITEMS, KNIFE, PRIZE, TIERS, spared } from './data.js';
import { keyOf } from './guns.js';
import { PLACES } from './terrain.js';
import { clamp, hyp, rng, sat, TAU } from './util.js';

const $ = (id) => document.getElementById(id);
const say = (el, s) => { s = String(s); if (el._t !== s) { el._t = s; el.textContent = s; } };
const flip = (el, c, on) => { const k = `_${c}`; on = !!on; if (el[k] !== on) { el[k] = on; el.classList.toggle(c, on); } };
const css = (el, p, v) => { const k = `$${p}`; if (el[k] !== v) { el[k] = v; el.style.setProperty(p, v); } };
const el = (tag, parent, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; parent.append(e); return e; };
export const clock = (s) => { s = Math.max(0, Math.ceil(s)); return `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`; };
export const nth = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
// What to call something from a bag, or from the sand.
const called = (s) => (s.kind === 'gun' ? `${TIERS[s.tier].name} ${GUNS[s.gun || s.id].name}` : ITEMS[s.kind].name);
// How many seconds of air somebody on the ground has left.
const airOf = (a) => Math.ceil((a.air / 100) * CREW.air[Math.min(Math.max(a.falls, 1), 3) - 1]);
// Cracks in the visor: splits that run out from where it was hit and get thinner, some of them forking, with a few chips of glass close in. On a square of 400, struck at (cx, cy). Gives back the splits and the chips.
const crack = (seed, cx, cy, reach) => {
  const r = rng(seed), n = 13, rays = [], cuts = [], bits = [], at = (x, y) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  const split = (x, y, a, L, w, steps, forks) => { const p = [[x, y]], one = [], two = []; for (let k = 1; k <= steps; k++) { a += r.range(-0.2, 0.2) + (r() < 0.25 ? r.range(-0.4, 0.4) : 0); const l = (L / steps) * r.range(0.6, 1.4); x += Math.cos(a) * l; y += Math.sin(a) * l; p.push([x, y]); if (forks && k > 1 && k < steps && r() < 0.42) split(x, y, a + r.sign() * r.range(0.35, 0.8), L * r.range(0.16, 0.4), w * 0.55, 3, false); }
    p.forEach(([u, v], k) => { const [b, c] = p[Math.max(0, k - 1)], [e, f] = p[Math.min(steps, k + 1)], t = Math.hypot(e - b, f - c) || 1, h = (w * (1 - k / steps)) / 2; one.push(at(u - ((f - c) / t) * h, v + ((e - b) / t) * h)); two.unshift(at(u + ((f - c) / t) * h, v - ((e - b) / t) * h)); }); cuts.push(`M${one.join('L')}L${two.join('L')}Z`); return p; };
  let a = r() * TAU; for (let i = 0; i < n; i++) { a += (TAU / n) * r.range(0.45, 1.55); rays.push(split(cx, cy, a, reach * (r() < 0.3 ? r.range(0.7, 1) : r.range(0.2, 0.55)), r.range(1.8, 3.4), 7, true)); }
  for (let i = 0; i < n; i++) if (r() < 0.55) { const p = rays[i], q = rays[(i + 1) % n]; bits.push(`M${at(cx, cy)}L${at(...p[1])}L${at(...q[1])}Z`); if (r() < 0.45) { const [x, y] = p[2], [u, v] = q[2], j = r.range(-5, 5); cuts.push(`M${at(x, y)}L${at((x + u) / 2 + j, (y + v) / 2 - j)}L${at(u, v)}L${at((x + u) / 2 + j + 1.1, (y + v) / 2 - j + 1.1)}Z`); } }
  return [cuts.join(''), bits.join('')];
};
const SPAN = 300, PX = 4;   // metres across the chart, and its pixels per metre

// The chart is the one you would have sailed by when all this was under water:
// white for deep, blue for shallow, buff for what always stood dry.
export function drawChart(T, W) {
  const n = SPAN * 2, c = document.createElement('canvas'); c.width = c.height = SPAN * PX; const s = document.createElement('canvas'); s.width = s.height = n; const g = s.getContext('2d'), im = g.createImageData(n, n), d = im.data, h = new Float32Array((n + 1) ** 2), H = {};
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) h[j * (n + 1) + i] = T.height(i / 2 - 150, j / 2 - 150);
  const band = (y) => (y > 5 ? 4 : y > 2.6 ? 3 : y > 0.6 ? 2 : y > -2 ? 1 : 0), C = [[252, 252, 246], [226, 241, 243], [189, 224, 233], [146, 201, 220], [241, 222, 170]];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * (n + 1) + i, y = h[k], b = band(y), edge = b !== band(h[k + 1]) || b !== band(h[k + n + 1]), q = (j * n + i) * 4, x = i / 2 - 149.75, z = j / 2 - 149.75, up = W.bvh.ray(x, 44, z, 0, -1, 0, 44 - y, H) ? 44 - H.t - y : 0; let [r, gg, bb] = C[b];
    if (edge) { r *= 0.66; gg *= 0.74; bb *= 0.79; } if (up > 0.9) { const m = up > 2.2 ? 1 : 0.55; r += (74 - r) * m; gg += (58 - gg) * m; bb += (52 - bb) * m; } d[q] = r; d[q + 1] = gg; d[q + 2] = bb; d[q + 3] = 255;
  }
  g.putImageData(im, 0, 0); const o = c.getContext('2d'); o.imageSmoothingQuality = 'high'; o.drawImage(s, 0, 0, c.width, c.height);
  o.strokeStyle = 'rgba(16,38,43,.16)'; o.lineWidth = 1.5; for (let i = 1; i < 6; i++) { const p = i * 50 * PX; o.beginPath(); o.moveTo(p, 0); o.lineTo(p, c.height); o.moveTo(0, p); o.lineTo(c.width, p); o.stroke(); }
  for (const v of W.vents) { const x = (v.x + 150) * PX, y = (v.z + 150) * PX; o.strokeStyle = '#c0187a'; o.lineWidth = 3.4; o.beginPath(); o.arc(x, y, 8, 0, TAU); o.moveTo(x, y + 4); o.lineTo(x, y - 17); o.moveTo(x - 6, y - 11); o.lineTo(x, y - 18); o.lineTo(x + 6, y - 11); o.stroke(); }
  return c;
}

export class Hud {
  constructor(cam) {
    this.cam = cam; this.root = $('hud'); this.v = new THREE.Vector3(); this.nums = []; this.arcs = []; this.feed = []; this.markT = 0; this.frame = 0; this.act = 'E'; this.w = innerWidth; this.h = innerHeight; this.rows = []; this.gx = $('compass').getContext('2d'); this.mx = $('map').getContext('2d'); this.bx = $('big').querySelector('canvas').getContext('2d'); this.fire = [];
    for (let i = 0; i < 26; i++) { const e = el('b', $('nums')); e.style.opacity = 0; this.nums.push({ e, t: 9, who: null, sum: 0 }); } for (let i = 0; i < 5; i++) this.arcs.push({ e: el('i', $('arcs')), t: 9, x: 0, z: 0 });
    this.glass = [[7, 372, 190], [21, 26, 230], [40, 200, 24], [64, 200, 200]].map(([seed, x, y], i) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), [cuts, bits] = crack(seed, x, y, i === 3 ? 200 : 340); s.setAttribute('viewBox', '0 0 400 400'); for (const [c, d] of [['bits', bits], ['dark', cuts], ['', cuts]]) { const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', d); p.setAttribute('class', c); s.append(p); } $('glass').append(s); return s; }); this.crackT = 0;
    this.marks = PLACES.map((p) => { const e = el('span', $('marks')); e.textContent = p.name; e.style.opacity = 0; return { e, p }; });
    // The bag, all ten places: guns and the knife in one group, the rest in another, which small screens put somewhere else.
    const hand = el('div', $('slots'), 'hand'), pack = el('div', $('slots'), 'pack'); this.slots = BAG.order.map((n, i) => { const e = el('button', i < 4 ? hand : pack); e.dataset.act = `s${n}`; e.tabIndex = -1; const c = el('canvas', e); c.width = 150; c.height = 100; return { e, n, x: c.getContext('2d'), b: el('b', e), k: el('kbd', e), num: (i + 1) % 10, key: '?' }; });
  }
  resize(w, h) { this.w = w; this.h = h; this.boxes = null; for (const m of this.marks) m.w = m.h = 0; }
  // Label things with the buttons you are actually holding.
  hold(kind) { this.pad = kind === 'pad'; this.act = this.pad ? 'X' : 'E'; for (const s of this.slots) s.key = '?'; }
  setup({ chart, thumbs }) { this.chart = chart; this.thumbs = thumbs; }
  reset(g, knife) {
    this.g = g; this.knife = knife; this.#crew(g); for (const s of this.slots) s.key = '?'; for (const n of this.nums) { n.t = 9; n.e.style.opacity = 0; } for (const a of this.arcs) { a.t = 9; a.e.style.opacity = 0; } for (const f of this.feed) f.e.remove(); this.feed.length = 0; this.fire.length = 0; for (const id of ['say', 'toast', 'got', 'prompt', 'use', 'scope', 'big']) flip($(id), 'on', false); flip(document.querySelector('#pad .act'), 'on2', false); this.sayT = this.toastT = this.gotT = 0; this.place = null; this.got = []; for (const m of this.marks) { const b = g.boss?.post.id === m.p.id; m.e.style.opacity = 0; if (!!m.boss !== b) { m.boss = b; m.w = m.h = 0; m.e.textContent = m.p.name; if (b) el('small', m.e).textContent = `Boss: ${g.boss.name}`; } } this.dry = false; this.crackT = 0; for (const s of this.glass) flip(s, 'on', false); $('mark').style.opacity = 0; this.markT = 0; flip(this.root, 'floored', false); flip($('use'), 'air', false); css($('ping'), 'opacity', '0');
  }

  // ---- messages --------------------------------------------------------------------
  shout(a, b = '', t = 3) { const e = $('say'); say(e.children[0], a); say(e.children[1], b); flip(e, 'on', true); this.sayT = t; this.boxes = null; }
  toast(s, t = 1.8) { say($('toast'), s); flip($('toast'), 'on', true); this.toastT = t; this.boxes = null; }
  pick(s) { const now = performance.now(); this.got = this.got.filter((q) => now - q.at < 2200 && q.s !== s).slice(-2); this.got.push({ s, at: now }); say($('got'), this.got.map((q) => q.s).join('\n')); flip($('got'), 'on', true); this.gotT = 2.2; }
  // Who reeled in whom, with a picture of what they used.
  down(v, by, how) {
    const li = document.createElement('li'), b = (s) => { const e = el('b', li); e.textContent = s; }; if (by) { b(by.name); const c = el('canvas', li), t = this.thumbs.peek(how === 'knife' ? (by.you ? this.knife : 'shucker') : keyOf(how, by.you ? by.guns.find((q) => q?.id === how)?.finish : '')); if (t) { c.width = t.width / 2; c.height = t.height / 2; c.getContext('2d').drawImage(t, 0, 0, c.width, c.height); } else { c.width = 80; c.height = 40; el('span', li).textContent = 'and the sea took'; c.remove(); } b(v.name); } else { el('span', li).textContent = 'The sea took'; b(v.name); }
    const y = this.g?.you; if (v.you || by?.you) li.className = 'me'; else if (y && this.g.crews && (v.crew === y.crew || by?.crew === y.crew)) li.className = 'ours'; $('feed').prepend(li); this.feed.unshift({ e: li, t: 0 }); while (this.feed.length > 5) this.feed.pop().e.remove();
  }
  // Today's challenge, one line under the chart. p: how it stands, or nothing to hide the line.
  goal(goal, p) { const e = $('goal'), [, text, n] = e.children; flip(e, 'on', !!p); if (!p) return; flip(e, 'done', p.done); flip(e, 'off', p.off && !p.done); say(text, p.done ? 'Challenge done' : p.off ? 'Off for this dive' : goal.hud); say(n, p.done || p.off || p.need < 2 ? '' : `${p.n}/${p.need}`); }
  // Something hit you hard: a star in the glass, off to one side, that is gone again in a moment. blue: that was your shield.
  crunch(blue) { const s = this.glass[3], l = Math.random() < 0.5; s.style.left = `${l ? 12 + Math.random() * 14 : 74 + Math.random() * 14}%`; s.style.top = `${24 + Math.random() * 40}%`; s.style.rotate = `${Math.round(Math.random() * 360)}deg`; s.classList.toggle('blue', !!blue); flip(s, 'on', true); this.crackT = 0.7; }
  // The rest of them follow your health, and close up as you heal.
  #visor(dt, a, on) { const L = [60, 35, 15]; for (let i = 0; i < 3; i++) flip(this.glass[i], 'on', on && a && ((a.hp / a.most[0]) * 100 < L[i] || a.state === 'felled')); if (this.crackT > 0 && ((this.crackT -= dt) <= 0 || !on)) { this.crackT = 0; flip(this.glass[3], 'on', false); } }
  mark(kind) { const m = $('mark'); m.setAttribute('class', kind); this.markT = kind === 'kill' ? 0.45 : 0.22; this.markL = this.markT; }
  // Hits on the same diver in quick succession add up into one number.
  number(o) { let n = this.nums.find((q) => q.who === o.v && q.t < 0.5); if (!n) { n = this.nums.reduce((a, b) => (b.t > a.t ? b : a)); n.sum = 0; n.who = o.v; n.side = (Math.random() - 0.5) * 26; n.head = false; } n.t = 0; n.sum += o.d; n.x = o.x; n.y = o.y + 0.25; n.z = o.z; n.head ||= !!o.head; const c = n.head ? 'head' : o.suit > 0 ? 'suit' : ''; if (n.e.className !== c) n.e.className = c; say(n.e, n.sum); }
  sting(x, z) { const a = this.arcs.reduce((p, q) => (q.t > p.t ? q : p)); a.t = 0; a.x = x; a.z = z; }
  heard(a) { const f = this.fire.find((q) => q.a === a); if (f) f.t = 0; else this.fire.push({ a, t: 0 }); }
  prompt(key, a, b = '') { const p = $('prompt'), t = document.querySelector('#pad .act'), k = `${key}|${a}|${b}`; if (this.pk !== k) { this.pk = k; p.replaceChildren(); if (a) { el('kbd', p).textContent = key; const s = el('span', p); s.textContent = a; if (b) { el('br', s); el('small', s).textContent = b; } } t.textContent = a || ''; } flip(p, 'on', !!a); flip(t, 'on2', !!a); }

  // ---- compass and chart -------------------------------------------------------------
  #compass(yaw, a, t) {
    const g = this.gx, c = g.canvas, css2 = Math.min(720, Math.max(300, Math.round((c.clientWidth || 360) * 2))); if (c.width !== css2) c.width = css2; const w = css2, k = 5.54, half = w / k / 2, hd = (((-yaw * 360) / TAU) % 360 + 360) % 360; g.clearRect(0, 0, w, 60); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let d = Math.ceil((hd - half) / 15) * 15; d < hd + half; d += 15) { const x = w / 2 + (d - hd) * k, q = 1 - Math.abs(d - hd) / half, n = ((d % 360) + 360) % 360, big = n % 45 === 0; g.globalAlpha = sat(q * 2.4); g.fillStyle = 'rgba(3,25,30,.7)'; g.fillRect(x - 3, big ? 40 : 32, 6, big ? 18 : 12); g.fillStyle = '#f7f4ea'; g.fillRect(x - 1.5, big ? 41 : 33, 3, big ? 16 : 10); g.font = big ? '700 33px "Barlow Condensed",sans-serif' : '600 21px "Barlow Condensed",sans-serif'; g.lineWidth = 5; g.strokeStyle = 'rgba(3,25,30,.6)'; const s = big ? ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][n / 45] : n; g.strokeText(s, x, 20); g.fillText(s, x, 20); }
    g.globalAlpha = 1; const to = t.to; if (a && t.mode !== 'done' && hyp(a.x - to.x, a.z - to.z) > to.r) { const b = (Math.atan2(to.x - a.x, -(to.z - a.z)) * 360) / TAU; let e = ((b - hd + 540) % 360) - 180; e = clamp(e, 3 - half, half - 3); const x = w / 2 + e * k; g.fillStyle = '#ffc800'; g.strokeStyle = 'rgba(3,25,30,.8)'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, 34); g.lineTo(x - 11, 57); g.lineTo(x + 11, 57); g.closePath(); g.stroke(); g.fill(); }
    g.fillStyle = '#ffc800'; g.fillRect(w / 2 - 1.5, 0, 3, 7);
  }
  // m: metres across. (cx, cz): what is in the middle. big: with names.
  #map(g, size, m, cx, cz, a, yaw, big) {
    const s = size / m, X = (x) => (x - cx) * s + size / 2, Y = (z) => (z - cz) * s + size / 2, t = this.g.tide; g.fillStyle = '#f7f4ea'; g.fillRect(0, 0, size, size); g.imageSmoothingQuality = 'medium'; g.drawImage(this.chart, X(-150), Y(-150), SPAN * s, SPAN * s);
    g.fillStyle = 'rgba(6,64,78,.78)'; g.beginPath(); g.rect(0, 0, size, size); g.arc(X(t.x), Y(t.z), Math.max(0, t.r * s), 0, TAU, true); g.fill(); g.strokeStyle = '#0b8fa6'; g.lineWidth = big ? 7 : 6; g.beginPath(); g.arc(X(t.x), Y(t.z), Math.max(0, t.r * s), 0, TAU); g.stroke();
    if (t.mode !== 'done' && t.to.r > 1) { g.strokeStyle = '#c0187a'; g.lineWidth = big ? 5 : 4; g.setLineDash(big ? [16, 10] : [12, 8]); g.beginPath(); g.arc(X(t.to.x), Y(t.to.z), t.to.r * s, 0, TAU); g.stroke(); g.setLineDash([]); if (a && hyp(a.x - t.to.x, a.z - t.to.z) > t.to.r) { g.lineWidth = 3; g.beginPath(); g.moveTo(X(a.x), Y(a.z)); g.lineTo(X(t.to.x), Y(t.to.z)); g.stroke(); } }
    if (big) { g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.font = '800 38px "Big Shoulders Stencil",Impact,sans-serif'; for (const p of PLACES) { const x = X(p.x), y = Y(p.z), n = p.name.toUpperCase(); g.lineWidth = 9; g.strokeStyle = 'rgba(252,252,246,.92)'; g.strokeText(n, x, y); g.fillStyle = '#10262b'; g.fillText(n, x, y); } }
    const lair = this.lair; if (lair) { // the boss's helmet, round, with horns and a barred window: where it is, or which way
      const r = big ? 21 : 20, x = clamp(X(lair.x), r * 1.9, size - r * 1.9), y = clamp(Y(lair.z), r * 1.7, size - r * 1.4) - (big ? 46 : 0), horns = () => { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * r * 0.8, y + r * 0.1); g.quadraticCurveTo(x + s * r * 1.75, y + r * 0.12, x + s * r * 1.5, y - r * 1.15); g.stroke(); } }, disc = (q) => { g.beginPath(); g.arc(x, y, q, 0, TAU); g.fill(); };
      g.lineCap = 'round'; g.strokeStyle = '#fff'; g.lineWidth = r * 0.42 + 7; horns(); g.fillStyle = '#fff'; disc(r + 3.5); g.strokeStyle = g.fillStyle = '#d3202f'; g.lineWidth = r * 0.42; horns(); disc(r); g.fillStyle = '#062b33'; disc(r * 0.64);
      g.save(); g.beginPath(); g.arc(x, y, r * 0.64, 0, TAU); g.clip(); g.strokeStyle = '#fff'; g.lineWidth = r * 0.13; for (const k of [-0.3, 0, 0.3]) { g.beginPath(); g.moveTo(x + k * r, y - r); g.lineTo(x + k * r, y + r); g.stroke(); } g.restore(); g.lineCap = 'butt';
    }
    for (const f of this.fire) if (f.a.alive) { const x = clamp(X(f.a.x), 12, size - 12), y = clamp(Y(f.a.z), 12, size - 12), r = big ? 11 : 10; g.globalAlpha = sat(2.4 - f.t * 1.2); g.fillStyle = '#d3202f'; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.fill(); g.stroke(); g.globalAlpha = 1; }
    const arrow = (x, z, w, color, r) => { g.save(); g.translate(X(x), Y(z)); g.rotate(-w); g.fillStyle = color; g.strokeStyle = '#10262b'; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.72, r * 0.8); g.lineTo(0, r * 0.38); g.lineTo(-r * 0.72, r * 0.8); g.closePath(); g.stroke(); g.fill(); g.restore(); };
    const o = this.#order(a); if (o) { const x = clamp(X(o.x), 16, size - 16), y = clamp(Y(o.z), 16, size - 16); g.lineWidth = 9; g.strokeStyle = '#10262b'; g.beginPath(); g.arc(x, y, 13, 0, TAU); g.stroke(); g.lineWidth = 5; g.strokeStyle = o.who ? '#ff4a4f' : '#ffc800'; g.stroke(); }
    for (const { m } of this.rows) if (m.alive && m !== a) { const e = 14, x = clamp(m.x, cx + (e - size / 2) / s, cx + (size / 2 - e) / s), z = clamp(m.z, cz + (e - size / 2) / s, cz + (size / 2 - e) / s); arrow(x, z, m.yaw, m.state === 'felled' ? '#ff4a4f' : '#2f7bff', big ? 17 : 15); }
    if (a) arrow(a.x, a.z, yaw, '#ffc800', big ? 19 : 17);
  }

  // ---- your crew ------------------------------------------------------------------------
  // A line each in the list, and a name over each of them.
  #crew(g) {
    const box = $('crew'), tags = $('tags'), L = g.you?.mates || []; box.replaceChildren(); tags.replaceChildren(); document.body.classList.toggle('crewed', L.length > 0);
    this.rows = L.map((m) => { const li = el('li', box), name = el('b', li); el('small', li).textContent = 'bot'; const s = el('em', li), bar = el('i', li), fill = el('u', bar), t = el('span', tags), tn = el('b', t), far = el('small', t); name.textContent = tn.textContent = m.name; t.style.opacity = 0; return { m, li, s, fill, t, far }; });
    this.chief = null; this.sees = false; if (!g.boss) return; const e = el('span', tags, 'boss'), bar = (c) => el('u', el('i', e, c)); el('b', e).textContent = g.boss.name; this.chief = { e, suit: bar('suit'), hp: bar('hp') }; e.style.opacity = 0;
  }
  // The place the boss is looking after, for as long as it does.
  get lair() { const b = this.g.boss; return (b?.alive && b.brain?.home) || null; }
  // The boss's name, shield and health, over its head whenever you can see it.
  #chief(a, o) {
    const { g } = this, b = g.boss, { e, suit, hp } = this.chief, dry = b.alive && spared(b.post, g.tide.to); if (this.dry && !dry && b.alive && a?.you && !o.drop && !g.over) this.toast(`The sea is coming for ${b.name}`, 3.4); this.dry = dry; if (this.frame % 5 === 0) this.sees = !!a && a !== b && !o.drop && !o.card && !o.scoped && (b.state === 'live' || b.state === 'felled') && hyp(b.x - a.x, b.z - a.z) < 75 && g.sight(a.x, a.y + a.h - 0.15, a.z, b.x, b.y + b.h * b.big, b.z);
    const p = this.sees && b.alive ? this.v.set(b.x, b.y + b.h * b.big + 0.5, b.z).project(this.cam) : null, there = p && p.z < 1 && Math.abs(p.x) < 0.97 && p.y > -1; let q = null;
    if (there) { if (this.frame % 12 === 0) this.boxes = null; const x = (p.x * 0.5 + 0.5) * this.w, y = Math.max((0.5 - p.y * 0.5) * this.h, this.h * 0.22); q = this.#free(x, y, 74, 52); if (hyp(q[0] - x, q[1] - y) > 150) q = null; }
    css(e, 'opacity', q ? '1' : '0'); if (!q) return; const [H, U] = b.most; css(suit, 'transform', `scaleX(${sat(b.suit / U).toFixed(3)})`); css(hp, 'transform', `scaleX(${sat(b.hp / H).toFixed(3)})`);
    e.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px) translate(-50%,-100%)`;
  }
  // Where you last pointed, for as long as your crew still cares.
  #order(a) { const { g } = this, o = g.order; return o && g.t - o.t < (o.who ? 12 : 30) && (!o.who || o.who.state === 'live') && !(a?.you && !o.who && hyp(a.x - o.x, a.z - o.z) < 3) ? o : null; }
  // Where a point in the world falls on the screen. held: kept inside the picture even when it is off to one side or behind.
  #spot(x, y, z, held) {
    const { w, h } = this, p = this.v.set(x, y, z).project(this.cam); let u = p.x, v = p.y; const back = p.z > 1; if (back) { u = -u; v = -v; } if (!held) return back || Math.abs(u) > 1 || Math.abs(v) > 1 ? null : [(u * 0.5 + 0.5) * w, (0.5 - v * 0.5) * h];
    if (back) { const k = 2 / Math.max(Math.abs(u), Math.abs(v), 1e-3); u *= k; v *= k; } return this.#free((u * 0.5 + 0.5) * w, (0.5 - v * 0.5) * h);
  }
  // What is on the screen already: buttons, the chart, the list, an announcement.
  // Text can be wider than the box it is in.
  #taken() { const R = (this.span ||= document.createRange()), box = (e) => { const b = e.getBoundingClientRect(); if (!e.matches('#left,#goal span,#top,#say,#toast,#prompt')) return b; R.selectNodeContents(e); const t = R.getBoundingClientRect(); return !t.width ? b : { left: Math.min(b.left, t.left), right: Math.max(b.right, t.right), top: Math.min(b.top, t.top), bottom: Math.max(b.bottom, t.bottom), width: b.width, height: b.height }; }; return (this.boxes ??= [...document.querySelectorAll('#life,#slots div,#crew,#corner,#goal span,#left,#top,#say.on,#toast.on,#use.on,#prompt.on,#pad .stick,#pad button')].filter((e) => !e.classList.contains('act') || e.classList.contains('on2')).map(box).filter((b) => b.width && b.height)); }
  // The nearest place to that which is on the screen and not on top of any of it.
  #free(x, y, R = 58, H = 40) {
    const { w, h } = this, L = this.#taken();
    x = clamp(x, R, w - R); y = clamp(y, h * 0.24, h * 0.76); const free = (x, y) => x >= R && x <= w - R && y >= h * 0.12 && y <= h * 0.86 && !L.some((b) => x + R > b.left && x - R < b.right && y > b.top && y - H < b.bottom); if (free(x, y)) return [x, y];
    let best = [x, y], bd = 1e9; const X = [x], Y = [y]; for (const b of L) { X.push(b.left - R - 3, b.right + R + 3); Y.push(b.top - 5, b.bottom + H + 3); } for (const p of X) for (const q of Y) { const d = hyp(p - x, q - y); if (d < bd && free(p, q)) { bd = d; best = [p, q]; } } return best;
  }
  #mates(a, o) {
    if (this.frame % 12 === 0) this.boxes = null;   // look again at what is on the screen
    const cx = this.w / 2, cy = this.h / 2, set = [], near = (q) => Math.abs(q[0] - cx) < 60 && Math.abs(q[1] - cy) < 44, put = (e, q, k) => { css(e, 'opacity', q ? k : '0'); if (q) e.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px) translate(-50%,-100%)`; };
    for (const r of this.rows) {
      const { m } = r, down = m.state === 'felled', h = down && m.helper?.use ? m.helper : null, d = a ? hyp(m.x - a.x, m.z - a.z) : 0; flip(r.li, 'down', down && !h); flip(r.li, 'up', !!h); flip(r.li, 'out', !m.alive);
      say(r.s, !m.alive ? 'out' : down && !h ? `${airOf(m)} s` : ''); css(r.fill, 'transform', `scaleX(${(h ? h.use.t : m.hp / m.most[0]).toFixed(3)})`);
      const q = !m.alive || m === a || o.scoped ? null : this.#spot(m.x, m.y + (m.state === 'bell' ? 3.2 : m.h + 0.32), m.z, down); flip(r.t, 'down', down); say(r.far, q && (down || d > 20) ? `${Math.round(d)} m` : ''); if (q) { for (const p of [...set, ...set]) if (Math.abs(q[0] - p[0]) < 90 && Math.abs(q[1] - p[1]) < 26) q[1] = p[1] - 26; set.push(q); } put(r.t, q, near(q || [0, 0]) && !down ? '.3' : '1');
    }
    const g = this.#order(a), e = $('ping'), q = g && !o.scoped ? this.#spot(g.x, g.y + (g.who ? 2.2 : 0.7), g.z, true) : null; flip(e, 'who', !!g?.who); if (q && a) say(e.children[1], `${Math.round(hyp(g.x - a.x, g.z - a.z))} m`); put(e, q, q && near(q) ? '.55' : '1');
  }

  // The numbers under the chart: what counts in this mode, and how many lives you have left if there is more than one.
  #tally(g) {
    const { R, you } = g; if (!you) return [[g.left, 'left']]; const lives = Number.isFinite(you.lives) && R.lives > 1 && [you.lives, you.lives === 1 ? 'life' : 'lives'], mine = [you.stats.kills, 'reeled in'];
    if (R.goal === 'reels' || R.goal === 'chests' || R.goal === 'most') { const b = g.leader(you); return [[g.score(you), R.goal === 'most' ? 'for you' : `of ${R.n}`], [b ? g.score(b) : 0, 'best rival'], lives]; }
    if (R.goal === 'boss' || R.goal === 'stay') return [g.actors.length > 2 || !lives ? mine : null, lives]; return [R.sides === 'you' ? [Math.max(0, g.left - 1), 'rivals'] : [g.left, g.crews ? (g.left === 1 ? 'crew' : 'crews') : 'left'], mine, lives];
  }

  // ---- once a frame --------------------------------------------------------------------
  // o: { a, yaw, drop, spread (pixels), foe, eyes (first person), shut, scoped, big, offer }
  update(dt, o) {
    const { g } = this, a = o.a, t = g.tide; this.frame++;
    this.#compass(o.yaw, a, t); if (this.frame % 2 === 0) this.#map(this.mx, 360, o.drop ? 190 : 112, a ? a.x : t.x, a ? a.z : t.z, a, o.yaw, false); flip($('big'), 'on', o.big); if (o.big && this.frame % 2) this.#map(this.bx, 1200, SPAN, 0, 0, a, o.yaw, true);
    // The tide line: how long, and how far you are from dry ground.
    const T = $('tide'), R = g.R, moves = t.left / (R.sea || 1), ends = g.limit ? g.limit - g.clock : 0, timed = g.limit && (R.goal === 'most' || R.goal === 'stay' || ends < 120), wet = a && hyp(a.x - t.x, a.z - t.z) > t.r, far = a && t.mode !== 'done' ? hyp(a.x - t.to.x, a.z - t.to.z) - t.to.r : 0; flip(T, 'wet', wet); flip(T, 'bad', !wet && (t.mode === 'close' || (far > 0 && moves < 16 && t.mode === 'hold')));
    if (o.drop) { say(T.children[0], `${Math.max(0, Math.round(o.alt))} m`); say(T.children[1], 'to the seabed'); } else if (g.over) { say(T.children[0], ''); say(T.children[1], ''); } else { say(T.children[0], timed ? clock(ends) : t.mode === 'done' || t.mode === 'still' ? '' : clock(moves)); say(T.children[1], wet ? 'You are in the water, get back inside' : t.mode === 'done' ? 'No dry ground left' : timed && (t.mode === 'still' || (t.mode === 'hold' && moves > 15)) ? 'until time is up' : t.mode === 'still' ? 'The sea stays where it is' : t.mode === 'close' ? (far > 0 ? `Sea closing, ${Math.ceil(far)} m to go` : 'Sea closing') : timed ? `The sea moves in ${Math.ceil(moves)} s${far > 0 ? `, ${Math.ceil(far)} m to go` : ''}` : far > 0 ? `until the sea moves, ${Math.ceil(far)} m to go` : 'until the sea moves'); }
    const L = $('left').children, P = this.#tally(g); for (let i = 0; i < 3; i++) { flip(L[i * 2], 'none', !P[i]); flip(L[i * 2 + 1], 'none', !P[i]); if (P[i]) { say(L[i * 2], P[i][0]); say(L[i * 2 + 1], P[i][1]); } }
    for (const f of this.fire) f.t += dt; this.fire = this.fire.filter((f) => f.t < 2);
    for (let i = this.feed.length - 1; i >= 0; i--) { const f = this.feed[i]; f.t += dt; flip(f.e, 'gone', f.t > 6); if (f.t > 6.6) { f.e.remove(); this.feed.splice(i, 1); } }
    if (this.sayT > 0 && (this.sayT -= dt) <= 0) flip($('say'), 'on', false); if (this.toastT > 0 && (this.toastT -= dt) <= 0) flip($('toast'), 'on', false); if (this.gotT > 0 && (this.gotT -= dt) <= 0) flip($('got'), 'on', false);
    if (this.rows.length) this.#mates(a, o); if (this.chief) this.#chief(a, o); this.#visor(dt, a, o.strong); if (a && !o.drop && a.alive) this.#you(dt, a, o);
    // Floating numbers.
    for (const n of this.nums) { if (n.t > 1) continue; n.t += dt; const p = this.v.set(n.x, n.y, n.z).project(this.cam), on = p.z < 1 && n.t < 0.95; css(n.e, 'opacity', on ? sat((0.95 - n.t) * 4).toFixed(2) : '0'); if (on) { const pop = 1 + 0.45 * sat(1 - n.t * 9), x = (p.x * 0.5 + 0.5) * this.w + n.side + 16, y = (0.5 - p.y * 0.5) * this.h - n.t * 34; n.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${pop.toFixed(2)})`; } }
    if (this.markT > 0) { this.markT -= dt; const m = $('mark'), q = sat(this.markT / this.markL); m.style.opacity = Math.min(1, q * 2).toFixed(2); m.style.transform = `scale(${(0.82 + 0.34 * q).toFixed(3)})`; }
  }
  #you(dt, a, o) {
    const [suit, hp] = $('life').querySelectorAll('.bar'); css(suit.children[0], 'transform', `scaleX(${(a.suit / 100).toFixed(3)})`); css(hp.children[0], 'transform', `scaleX(${(a.hp / a.most[0]).toFixed(3)})`); say(suit.children[1], Math.ceil(a.suit)); say(hp.children[1], Math.ceil(a.hp)); flip(hp, 'low', a.hp < a.most[0] * 0.35);
    for (const s of this.slots) { // what you hold, or are using, stands up from the rest
      const w = a.bag[s.n], gun = w?.kind === 'gun', I = w && ITEMS[w.kind], pic = !s.n ? this.knife : gun ? keyOf(w.id, w.finish) : w?.kind, key = pic ? `${pic} ${gun ? w.tier : ''}` : ''; flip(s.e, 'on', a.cur === s.n || (I && a.use?.id === w.kind)); say(s.b, w?.n || ''); if (key === s.key) continue;
      s.key = key; flip(s.e, 'none', !key); css(s.e, 'border-color', gun ? TIERS[w.tier].color : I?.suit ? 'var(--blue)' : I?.heal ? 'var(--white)' : 'rgba(247,244,234,.3)'); s.e.setAttribute('aria-label', !s.n ? PRIZE[this.knife]?.name || KNIFE.name : w ? called(w) : 'Empty'); say(s.k, this.pad ? (I ? { charge: 'LB', wall: 'RB' }[w.kind] || '▲' : '') : s.num);
      s.x.clearRect(0, 0, 150, 100); if (pic) { const im = this.thumbs.get(pic), k = Math.min(146 / im.width, 96 / im.height); s.x.drawImage(im, 75 - (im.width * k) / 2, 50 - (im.height * k) / 2, im.width * k, im.height * k); }
    }
    const A = $('ammo'), w = a.slot, gd = w && GUNS[w.id]; say(A.children[0], w ? w.mag : ''); say(A.children[1], w ? a.ammo[gd.ammo] : ''); say(A.children[2], w ? (a.reloadT > 0 ? 'Reloading' : w.mag === 0 && a.ammo[gd.ammo] === 0 ? (gd.swim ? 'No torpedoes' : 'Out of rounds') : AMMO[gd.ammo].name) : PRIZE[this.knife]?.name || KNIFE.name); flip(A, 'dry', w && w.mag <= gd.mag * 0.2);
    const c = $('aim'); css(c, '--g', `${Math.round(o.spread)}px`); flip(c, 'foe', o.foe); flip(c, 'off', o.scoped || (w && a.ads > 0.55 && o.eyes) || a.mantle || a.use); flip(c, 'dot', !w || a.running); flip(c, 'shut', o.shut && !a.running);   // shut: something is in the way of your gun, though not of your eye
    flip($('scope'), 'on', o.scoped);
    const u = $('use'), fell = a.state === 'felled', h = fell && a.helper?.use ? a.helper : null, use = h ? h.use : a.use; flip(this.root, 'floored', fell); flip(u, 'on', fell || !!use); flip(u, 'air', fell && !h);
    if (use || fell) { u.children[0].style.width = `${(sat(use ? use.t : a.air / 100) * 100).toFixed(1)}%`; say(u.children[1], h ? `${h.name} is helping you up` : fell ? `${airOf(a)} s of air left` : use.mate ? `Helping ${use.mate.name} up` : ITEMS[use.id].name); }
    for (const q of this.arcs) { if (q.t > 1.6) continue; q.t += dt; css(q.e, 'opacity', sat((1.5 - q.t) * 1.6).toFixed(2)); q.e.style.transform = `rotate(${(Math.atan2(q.x - a.x, -(q.z - a.z)) + o.yaw).toFixed(3)}rad)`; }
    const f = o.offer; if (!f) this.prompt('', ''); else if (f.type === 'mate') this.prompt(this.act, `Help ${f.o.name} up`, `Takes ${CREW.help} seconds`); else if (f.type === 'chest') this.prompt(this.act, 'Open the chest'); else { const l = f.o, k = this.g.trade(a, l); this.prompt(this.act, `${k ? 'Swap for' : 'Take'} the ${called(l)}`, k ? `You leave your ${called(a.bag[k])}` : l.kind === 'gun' ? GUNS[l.gun].kind : ITEMS[l.kind].what); }
    // Name of the place you have just walked into.
    if (this.frame % 20 === 0 && !o.card) { let p = null; for (const q of PLACES) if (hyp(a.x - q.x, a.z - q.z) < q.r) p = q; if (p && p !== this.place && !(this.sayT > 0)) { const b = this.lair?.id === p.id; this.shout(p.name, b ? `${this.g.boss.name} guards the best guns here` : '', b ? 3.2 : 2.2); } if (p) this.place = p; }
  }
  // Landmark names while dropping.
  names(on) {
    const put = []; if (on && this.frame % 12 === 0) this.boxes = null; const L = on ? this.#taken() : [];
    for (const m of this.marks) { if (!on) { css(m.e, 'opacity', '0'); continue; } const p = this.v.set(m.p.x, (m.p.y || 0) + 9, m.p.z).project(this.cam), x = (p.x * 0.5 + 0.5) * this.w, y = (0.5 - p.y * 0.5) * this.h, hw = (m.w ||= m.e.offsetWidth) / 2, hh = (m.h ||= m.e.offsetHeight) / 2 + 3, ok = p.z < 1 && x > hw && x < this.w - hw && Math.abs(p.y) < 1 && !put.some((q) => Math.abs(q.x - x) < q.hw + hw + 6 && Math.abs(q.y - y) < 22) && !L.some((b) => x + hw + 6 > b.left && x - hw - 6 < b.right && y + hh > b.top && y - hh < b.bottom); css(m.e, 'opacity', ok ? '1' : '0'); if (ok) { put.push({ x, y, hw }); m.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; } }
  }
}
