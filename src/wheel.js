// The emote wheel: the eight places you filled in the locker, laid out around your thumb, your mouse or your stick.
import { PRIZE, RING } from './data.js';
import { middle } from './gallery.js';
import { $, make } from './menu.js';
import { TAU } from './util.js';

const TAPS = ['s1', 's2', 's3', 's0', 's4', 's5', 's6', 's7'], turnOf = (i) => (i / RING) * TAU - TAU / 4;   // the number keys as input.js names them, and where the places are, the first one on top

// done(p): do that one.
export function wheelView({ locker, thumbs, keyFor, click, done }) {
  const box = $('wheel'), ring = box.firstElementChild, name = box.querySelector('b'), W = { on: false, at: -1, last: '', x: 0, y: 0, key: '' }, list = () => locker.d.ring;
  function draw() {
    const key = list().join(); if (W.key === key) return; W.key = key; ring.replaceChildren();
    for (let i = 0; i < RING; i++) { const p = list()[i], b = make(p ? 'button' : 'span', ring, p ? { type: 'button' } : {}); b.style.setProperty('--x', Math.cos(turnOf(i)).toFixed(4)); b.style.setProperty('--y', Math.sin(turnOf(i)).toFixed(4)); if (!p) continue; b.setAttribute('aria-label', PRIZE[p].name); thumbs.into(make('canvas', b, { width: 144, height: 144 }), keyFor(p), middle); make('kbd', b, { textContent: i + 1 }); b.addEventListener('pointerenter', () => point(i)); b.addEventListener('focus', () => point(i)); b.addEventListener('click', (e) => { e.stopPropagation(); point(i); take(); }); }
  }
  function point(i) { W.at = list()[i] ? i : -1; [...ring.children].forEach((b, k) => b.classList.toggle('at', k === W.at)); name.textContent = W.at < 0 ? '' : PRIZE[list()[W.at]].name; }
  // It opens on the last one you did, so the same key twice does it again.
  function open() { draw(); W.on = true; W.x = W.y = 0; box.classList.add('on'); point(Math.max(0, list().indexOf(W.last))); if (!list().length) name.textContent = 'Your wheel is empty. Fill it in the locker.'; }
  function close() { W.on = false; box.classList.remove('on'); }
  function take() { const p = list()[W.at]; close(); if (p) { W.last = p; done(p); } }
  // The mouse or the right stick pushes a point about inside the wheel. Whatever lies that way lights up.
  function aim(x, y) { W.x += x * 4; W.y += y * 4; const d = Math.hypot(W.x, W.y); if (d > 1) { W.x /= d; W.y /= d; } if (d > 0.34) { const i = Math.round((Math.atan2(W.y, W.x) + TAU / 4) / (TAU / RING) + RING) % RING; if (i !== W.at && list()[i]) point(i); } }
  // A key or button pressed while it is open. Was it meant for the wheel?
  function key(t) { const i = TAPS.indexOf(t); if (i >= 0) { if (list()[i]) { point(i); take(); } return true; } if (t === 'emote' || t === 'jump' || t === 'act') { take(); return true; } return t === 's8' || t === 's9' || t === 'next' || t === 'prev'; }
  box.addEventListener('click', () => { click(); close(); });
  const pick = (i) => { if (list()[i]) { point(i); take(); } };
  return { W, pick, get on() { return W.on; }, open, close, take, aim, key, point, fill: draw, warm: () => { list().forEach((p) => thumbs.get(keyFor(p))); draw(); } };
}
