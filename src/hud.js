// Everything drawn flat on the visor: chart, compass, health, weapons, messages.
import * as THREE from 'three';
import { AMMO, GUNS, ITEMS, KNIFE, PRIZE, TIERS } from './data.js';
import { keyOf } from './guns.js';
import { PLACES } from './terrain.js';
import { clamp, hyp, sat, TAU } from './util.js';

const $ = (id) => document.getElementById(id);
const say = (el, s) => { s = String(s); if (el._t !== s) { el._t = s; el.textContent = s; } };
const flip = (el, c, on) => { const k = `_${c}`; on = !!on; if (el[k] !== on) { el[k] = on; el.classList.toggle(c, on); } };
const css = (el, p, v) => { const k = `$${p}`; if (el[k] !== v) { el[k] = v; el.style.setProperty(p, v); } };
const el = (tag, parent, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; parent.append(e); return e; };
export const clock = (s) => { s = Math.max(0, Math.ceil(s)); return `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`; };
export const nth = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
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
    this.cam = cam; this.root = $('hud'); this.v = new THREE.Vector3(); this.nums = []; this.arcs = []; this.feed = []; this.markT = 0; this.frame = 0; this.act = 'E'; this.w = innerWidth; this.h = innerHeight; this.gx = $('compass').getContext('2d'); this.mx = $('map').getContext('2d'); this.bx = $('big').querySelector('canvas').getContext('2d'); this.fire = [];
    for (let i = 0; i < 26; i++) { const e = el('b', $('nums')); e.style.opacity = 0; this.nums.push({ e, t: 9, who: null, sum: 0 }); } for (let i = 0; i < 5; i++) this.arcs.push({ e: el('i', $('arcs')), t: 9, x: 0, z: 0 });
    this.marks = PLACES.map((p) => { const e = el('span', $('marks')); e.textContent = p.name; e.style.opacity = 0; return { e, p }; });
    this.slots = [1, 2, 3, 0].map((n, i) => { const e = el('button', $('slots')); e.dataset.act = `s${n}`; e.tabIndex = -1; const c = el('canvas', e); c.width = 200; c.height = 80; el('kbd', e).textContent = i + 1; return { e, n, x: c.getContext('2d'), key: '' }; });
    this.kit = [['wrap', 'F', 'heal'], ['patch', 'F', 'heal'], ['charge', 'G', 'charge'], ['wall', 'Q', 'wall']].map(([id, k, act]) => { const e = el('button', $('kit')); e.dataset.act = act; e.tabIndex = -1; e.setAttribute('aria-label', ITEMS[id].name); const c = el('canvas', e); c.width = c.height = 96; const b = el('b', e); el('kbd', e).textContent = k; return { id, e, c, b }; });
  }
  resize(w, h) { this.w = w; this.h = h; for (const m of this.marks) m.w = 0; }
  // Label things with the buttons you are actually holding.
  hold(kind) { const pad = kind === 'pad'; this.act = pad ? 'X' : 'E'; this.kit.forEach((k, i) => say(k.e.querySelector('kbd'), (pad ? ['▲', '▲', 'LB', 'RB'] : ['F', 'F', 'G', 'Q'])[i])); }
  setup({ chart, thumbs }) { this.chart = chart; this.thumbs = thumbs; for (const k of this.kit) k.c.getContext('2d').drawImage(thumbs.get(k.id), 0, 0, 96, 96); }
  reset(g, knife) {
    this.g = g; this.knife = knife; for (const s of this.slots) s.key = '?'; for (const n of this.nums) { n.t = 9; n.e.style.opacity = 0; } for (const a of this.arcs) { a.t = 9; a.e.style.opacity = 0; } for (const f of this.feed) f.e.remove(); this.feed.length = 0; this.fire.length = 0; for (const id of ['say', 'toast', 'got', 'prompt', 'use', 'scope', 'big']) flip($(id), 'on', false); flip(document.querySelector('#pad .act'), 'on2', false); this.sayT = this.toastT = this.gotT = 0; this.place = null; this.got = []; for (const m of this.marks) m.e.style.opacity = 0; $('mark').style.opacity = 0; this.markT = 0;
  }

  // ---- messages --------------------------------------------------------------------
  shout(a, b = '', t = 3) { const e = $('say'); say(e.children[0], a); say(e.children[1], b); flip(e, 'on', true); this.sayT = t; }
  toast(s, t = 1.8) { say($('toast'), s); flip($('toast'), 'on', true); this.toastT = t; }
  pick(s) { const now = performance.now(); this.got = this.got.filter((q) => now - q.at < 2200 && q.s !== s).slice(-2); this.got.push({ s, at: now }); say($('got'), this.got.map((q) => q.s).join('\n')); flip($('got'), 'on', true); this.gotT = 2.2; }
  // Who reeled in whom, with a picture of what they used.
  down(v, by, how) {
    const li = document.createElement('li'), b = (s) => { const e = el('b', li); e.textContent = s; }; if (by) { b(by.name); const c = el('canvas', li), t = this.thumbs.get(how === 'knife' ? (by.you ? this.knife : 'shucker') : keyOf(how, by.you ? by.guns.find((q) => q?.id === how)?.finish : '')); if (t) { c.width = t.width / 2; c.height = t.height / 2; c.getContext('2d').drawImage(t, 0, 0, c.width, c.height); } else { c.width = 80; c.height = 40; el('span', li).textContent = 'and the sea took'; c.remove(); } b(v.name); } else { el('span', li).textContent = 'The sea took'; b(v.name); }
    if (v.you || by?.you) li.className = 'me'; $('feed').prepend(li); this.feed.unshift({ e: li, t: 0 }); while (this.feed.length > 5) this.feed.pop().e.remove();
  }
  // Today's challenge, one line under the chart. p: how it stands, or nothing to hide the line.
  goal(goal, p) { const e = $('goal'), [, text, n] = e.children; flip(e, 'on', !!p); if (!p) return; flip(e, 'done', p.done); flip(e, 'off', p.off && !p.done); say(text, p.done ? 'Challenge done' : p.off ? 'Off for this dive' : goal.hud); say(n, p.done || p.off || p.need < 2 ? '' : `${p.n}/${p.need}`); }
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
    for (const f of this.fire) if (f.a.alive) { const x = clamp(X(f.a.x), 12, size - 12), y = clamp(Y(f.a.z), 12, size - 12), r = big ? 11 : 10; g.globalAlpha = sat(2.4 - f.t * 1.2); g.fillStyle = '#d3202f'; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.fill(); g.stroke(); g.globalAlpha = 1; }
    if (a) { g.save(); g.translate(X(a.x), Y(a.z)); g.rotate(-yaw); g.fillStyle = '#ffc800'; g.strokeStyle = '#10262b'; g.lineWidth = 4; g.lineJoin = 'round'; const r = big ? 19 : 17; g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.72, r * 0.8); g.lineTo(0, r * 0.38); g.lineTo(-r * 0.72, r * 0.8); g.closePath(); g.stroke(); g.fill(); g.restore(); }
  }

  // ---- once a frame --------------------------------------------------------------------
  // o: { a, yaw, drop, spread (pixels), foe, scoped, big, offer }
  update(dt, o) {
    const { g } = this, a = o.a, t = g.tide; this.frame++;
    this.#compass(o.yaw, a, t); if (this.frame % 2 === 0) this.#map(this.mx, 360, o.drop ? 190 : 112, a ? a.x : t.x, a ? a.z : t.z, a, o.yaw, false); flip($('big'), 'on', o.big); if (o.big && this.frame % 2) this.#map(this.bx, 1200, SPAN, 0, 0, a, o.yaw, true);
    // The tide line: how long, and how far you are from dry ground.
    const T = $('tide'), wet = a && hyp(a.x - t.x, a.z - t.z) > t.r, far = a && t.mode !== 'done' ? hyp(a.x - t.to.x, a.z - t.to.z) - t.to.r : 0; flip(T, 'wet', wet); flip(T, 'bad', !wet && (t.mode === 'close' || (far > 0 && t.left < 16)));
    if (o.drop) { say(T.children[0], `${Math.max(0, Math.round(o.alt))} m`); say(T.children[1], 'to the seabed'); } else { say(T.children[0], t.mode === 'done' ? '' : clock(t.left)); say(T.children[1], wet ? 'You are in the water, get back inside' : t.mode === 'done' ? 'No dry ground left' : t.mode === 'close' ? (far > 0 ? `Sea closing, ${Math.ceil(far)} m to go` : 'Sea closing') : far > 0 ? `until the sea moves, ${Math.ceil(far)} m to go` : 'until the sea moves'); }
    const L = $('left').children; say(L[0], g.alive); if (g.you) say(L[2], g.you.stats.kills);
    for (const f of this.fire) f.t += dt; this.fire = this.fire.filter((f) => f.t < 2);
    for (let i = this.feed.length - 1; i >= 0; i--) { const f = this.feed[i]; f.t += dt; flip(f.e, 'gone', f.t > 6); if (f.t > 6.6) { f.e.remove(); this.feed.splice(i, 1); } }
    if (this.sayT > 0 && (this.sayT -= dt) <= 0) flip($('say'), 'on', false); if (this.toastT > 0 && (this.toastT -= dt) <= 0) flip($('toast'), 'on', false); if (this.gotT > 0 && (this.gotT -= dt) <= 0) flip($('got'), 'on', false);
    if (a && !o.drop && a.alive) this.#you(dt, a, o);
    // Floating numbers.
    for (const n of this.nums) { if (n.t > 1) continue; n.t += dt; const p = this.v.set(n.x, n.y, n.z).project(this.cam), on = p.z < 1 && n.t < 0.95; css(n.e, 'opacity', on ? sat((0.95 - n.t) * 4).toFixed(2) : '0'); if (on) { const pop = 1 + 0.45 * sat(1 - n.t * 9), x = (p.x * 0.5 + 0.5) * this.w + n.side + 16, y = (0.5 - p.y * 0.5) * this.h - n.t * 34; n.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${pop.toFixed(2)})`; } }
    if (this.markT > 0) { this.markT -= dt; const m = $('mark'), q = sat(this.markT / this.markL); m.style.opacity = Math.min(1, q * 2).toFixed(2); m.style.transform = `scale(${(0.82 + 0.34 * q).toFixed(3)})`; }
  }
  #you(dt, a, o) {
    const [suit, hp] = $('life').querySelectorAll('.bar'); css(suit.children[0], 'transform', `scaleX(${(a.suit / 100).toFixed(3)})`); css(hp.children[0], 'transform', `scaleX(${(a.hp / 100).toFixed(3)})`); say(suit.children[1], Math.ceil(a.suit)); say(hp.children[1], Math.ceil(a.hp)); flip(hp, 'low', a.hp < 35);
    for (const k of this.kit) { say(k.b, a.items[k.id]); flip(k.e, 'none', !a.items[k.id]); }
    for (const s of this.slots) {
      const w = s.n ? a.guns[s.n - 1] : { id: this.knife, tier: 0 }, key = w ? `${keyOf(w.id, w.finish)}${w.tier}` : ''; flip(s.e, 'on', a.cur === s.n); if (key === s.key) continue; s.key = key; flip(s.e, 'none', !w); s.x.clearRect(0, 0, 200, 80); css(s.e, 'border-color', w && s.n ? TIERS[w.tier].color : 'rgba(247,244,234,.3)'); s.e.setAttribute('aria-label', w ? (s.n ? GUNS[w.id].name : KNIFE.name) : 'Empty'); if (w) { const im = this.thumbs.get(keyOf(w.id, w.finish)), k = Math.min(192 / im.width, 74 / im.height); s.x.drawImage(im, 100 - (im.width * k) / 2, 40 - (im.height * k) / 2, im.width * k, im.height * k); }
    }
    const A = $('ammo'), w = a.slot, gd = w && GUNS[w.id]; say(A.children[0], w ? w.mag : ''); say(A.children[1], w ? a.ammo[gd.ammo] : ''); say(A.children[2], w ? (a.reloadT > 0 ? 'Reloading' : w.mag === 0 && a.ammo[gd.ammo] === 0 ? 'Out of rounds' : AMMO[gd.ammo].name) : PRIZE[this.knife]?.name || KNIFE.name); flip(A, 'dry', w && w.mag <= gd.mag * 0.2);
    const c = $('aim'); css(c, '--g', `${Math.round(o.spread)}px`); flip(c, 'foe', o.foe); flip(c, 'off', o.scoped || (w && a.ads > 0.55) || a.mantle || a.use); flip(c, 'dot', !w || a.running); flip($('scope'), 'on', o.scoped);
    const u = $('use'); flip(u, 'on', !!a.use); if (a.use) { u.children[0].style.width = `${(sat(a.use.t) * 100).toFixed(1)}%`; say(u.children[1], ITEMS[a.use.id].name); }
    for (const q of this.arcs) { if (q.t > 1.6) continue; q.t += dt; css(q.e, 'opacity', sat((1.5 - q.t) * 1.6).toFixed(2)); q.e.style.transform = `rotate(${(Math.atan2(q.x - a.x, -(q.z - a.z)) + o.yaw).toFixed(3)}rad)`; }
    const f = o.offer; if (!f) this.prompt('', ''); else if (f.type === 'chest') this.prompt(this.act, 'Open the chest'); else { const l = f.o, n = `${TIERS[l.tier].name} ${GUNS[l.gun].name}`, same = a.guns.find((q) => q && q.id === l.gun && q.tier < l.tier), full = !a.guns.includes(null), sw = same || (full ? a.guns[a.cur ? a.cur - 1 : 0] : null); this.prompt(this.act, `Take the ${n}`, sw ? `Swaps out your ${TIERS[sw.tier].name} ${GUNS[sw.id].name}` : GUNS[l.gun].kind); }
    // Name of the place you have just walked into.
    if (this.frame % 20 === 0) { let p = null; for (const q of PLACES) if (hyp(a.x - q.x, a.z - q.z) < q.r) p = q; if (p && p !== this.place && !(this.sayT > 0)) this.shout(p.name, '', 2.2); if (p) this.place = p; }
  }
  // Landmark names while dropping.
  names(on) { const put = []; for (const m of this.marks) { if (!on) { css(m.e, 'opacity', '0'); continue; } const p = this.v.set(m.p.x, (m.p.y || 0) + 9, m.p.z).project(this.cam), x = (p.x * 0.5 + 0.5) * this.w, y = (0.5 - p.y * 0.5) * this.h, hw = (m.w ||= m.e.offsetWidth) / 2, ok = p.z < 1 && x > hw && x < this.w - hw && Math.abs(p.y) < 1 && !put.some((q) => Math.abs(q.x - x) < q.hw + hw + 6 && Math.abs(q.y - y) < 22); css(m.e, 'opacity', ok ? '1' : '0'); if (ok) { put.push({ x, y, hw }); m.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; } } }
}
