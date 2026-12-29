// The picture: how many dots it has, what is in it, how often it is drawn, and what gives way when a device cannot keep up.
import { PARTS } from './save.js';

// What each choice under Graphics comes with. px: dots for every dot of the page. shadows: a place in SHADOW. edges: samples a dot.
export const PRESET = {
  low: { px: 1, shadows: 1, edges: 0, glow: false, corners: false, air: true, plants: true },
  medium: { px: 1.25, shadows: 2, edges: 2, glow: true, corners: false, air: true, plants: true },
  high: { px: 1.75, shadows: 3, edges: 4, glow: true, corners: true, air: true, plants: true },
};
const LEVELS = ['low', 'medium', 'high'], SHADOW = [0, 1024, 1536, 2048], RATES = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 180, 240, 360];
const TRIAL = 'slackwater.trial', SAFE = 8, SORRY = 'That was too much for this device, so Graphics and Quality are back on Automatic.';
const flag = (on) => { try { if (on) localStorage.setItem(TRIAL, '1'); else localStorage.removeItem(TRIAL); } catch { /* private window */ } };
const mid = (L) => { const s = [...L].sort((a, b) => a - b), q = s.slice(s.length >> 2, s.length - (s.length >> 2)); return q.reduce((a, b) => a + b, 0) / q.length; };   // the average of the middle half
const rate = (ms) => RATES.find((x) => 1000 / ms < x * 1.045) || Math.round(1000 / ms);   // a screen can be timed too slow, never too fast, so go for the next one up

// air, plants: things that can be left out. eager(): may it try for more? lost(mine): the graphics gave out, mine if something you chose did it.
// told(words): there is something to say. tell(): the numbers have moved, about twice a second.
export function picture({ r, canvas, post, sun, cam, set, hud, air, plants, eager, lost, told, tell }) {
  const v = set.v, gl = r.getContext(), side = Math.min(8192, gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)), AREA = 4096 * 4096;
  const pace = { level: 'low', scale: 1, cap: 1, list: [], sum: 0, hold: 0, up: 0, tried: false, off: false, hz: 60, fps: 0, n: 0, since: 0, next: 0, seen: 0, turns: 0, from: 0, look: 0, gaps: [], bad: 0, safe: 0, trial: false, dead: false, drawn: 0, sorry: false };
  const auto = () => v.quality === 'auto' && !v.own, heavy = () => v.lines > 0 || v.own || v.quality === 'medium' || v.quality === 'high';   // heavy: you asked for more than Automatic might
  const first = () => (v.quality === 'auto' ? (set.touch ? 'low' : 'medium') : v.quality);
  // What is in the picture now: a choice under Graphics, or your own mix.
  const mix = () => (v.own ? { px: PRESET[pace.level].px, ...Object.fromEntries(PARTS.map((k) => [k, v[k]])) } : PRESET[pace.level]);
  // Dots across and down. Quality counts the short side, so 1080p is 1080p whichever way you hold it.
  function dots() {
    const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight), k = v.lines ? Math.min(v.lines / Math.min(w, h), side / Math.max(w, h), Math.sqrt(AREA / (w * h))) : Math.min(devicePixelRatio || 1, mix().px, 2560 / w);
    return [Math.round(w * k), Math.round(h * k), w, h];
  }
  // Smooth edges cost memory for every dot, so there is a most that fits.
  const most = () => { const [W, H] = dots(), room = set.touch ? 12e6 : 48e6; return [4, 2].find((n) => W * H * n <= room) || 0; };

  const bright = () => { post.light = v.bright; };
  function fit() {
    const q = mix(), [W, H, w, h] = dots(), s = v.lines ? 1 : pace.scale; if (canvas.width !== W || canvas.height !== H) r.setSize(W, H, false);
    post.size(W * s, H * s, Math.min(q.edges, most())); post.ao = q.corners; post.bloom = q.glow; bright(); for (const m of air) m.visible = q.air; for (const m of plants) m.visible = q.plants;
    // Shadows go away by fading to nothing and not being drawn. Switching the light over would mean building every material again.
    const d = sun.shadow, n = SHADOW[q.shadows]; d.intensity = n ? 1 : 0; d.autoUpdate = n > 0; if (n && d.mapSize.x !== n) { d.mapSize.set(n, n); d.map?.dispose(); d.map = null; } if (!d.map) d.needsUpdate = true;
    cam.aspect = w / h; cam.updateProjectionMatrix(); hud.resize(w, h);
  }
  window.addEventListener('resize', fit);

  // ---- changing it --------------------------------------------------------------------------
  // Something heavy you chose is on trial until it has run for a while. If the page dies first, the next start goes back to Automatic.
  function arm() { pace.safe = pace.bad = 0; pace.trial = heavy(); flag(pace.trial); }
  function reset() { Object.assign(pace, { level: first(), scale: 1, cap: 1, up: 0, tried: false, hold: 0, sum: 0, next: 0 }); pace.list.length = 0; }
  function change() { reset(); arm(); fit(); }
  function limit() { reset(); fit(); }
  function relent() { set.set('quality', 'auto'); set.set('own', false); set.set('lines', 0); reset(); arm(); }
  try { if (localStorage.getItem(TRIAL) && heavy()) { relent(); pace.sorry = true; } } catch { /* nothing kept */ }
  reset(); arm(); window.addEventListener('pagehide', () => flag(false)); document.addEventListener('visibilitychange', () => flag(pace.trial && !document.hidden));   // put away on purpose
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (pace.dead) return; pace.dead = true; const mine = heavy() && !document.hidden; if (mine) relent(); lost(mine); });

  // ---- keeping up --------------------------------------------------------------------------------
  // How long one picture may take: by the limit you set, or sixty a second, but never less than the screen itself takes.
  const goal = () => 1000 / Math.min(v.limit || 60, pace.hz);
  function measure(raw) { // sharpness gives way first, then what is in the picture
    if (pace.off || document.hidden) return;
    if (pace.trial && (pace.safe += Math.min(raw, 0.5)) > SAFE) { pace.trial = false; flag(false); }
    if (heavy()) { pace.bad = raw > 1.5 ? pace.bad + 2.1 : raw > 0.11 ? pace.bad + raw : Math.max(0, pace.bad - raw * 2); if (pace.bad > 4) { relent(); fit(); told(SORRY); return; } }   // four seconds under nine a second, or two pictures in a row that take forever
    if (raw > 1) return; pace.hold -= raw; pace.sum += raw; pace.list.push(raw); if (pace.list.length < 40 && (pace.sum < 2.5 || pace.list.length < 6)) return;
    const m = mid(pace.list) * 1000, to = goal(), i = LEVELS.indexOf(pace.level); pace.list.length = 0; pace.sum = 0; if (pace.hold > 0) return;
    if (m > to * 1.29) { if (!v.lines && pace.scale > 0.62) { pace.cap = Math.max(0.6, pace.scale - 0.05); pace.scale = Math.max(0.6, pace.scale * Math.min(0.92, Math.max(0.72, Math.sqrt((to * 1.02) / m)))); pace.hold = 0.8; pace.up = 14; fit(); } else if (auto() && i > 0) { pace.level = LEVELS[i - 1]; pace.tried = true; pace.scale = v.lines ? 1 : 0.8; pace.cap = 1; pace.hold = 1.5; fit(); } }
    else if (m < to * 1.07) { pace.up -= 0.7; if (pace.scale < pace.cap - 0.01 && pace.up <= 0) { pace.scale = Math.min(pace.cap, pace.scale + 0.08); pace.hold = 0.8; fit(); } else if (auto() && !pace.tried && pace.scale > 0.98 && i < 2 && pace.hz > 40 && eager()) { pace.level = LEVELS[i + 1]; pace.tried = i + 1 === 2; pace.hold = 1.5; fit(); } }
  }
  // One turn of the screen: does it get a picture? Counts the ones that do. When asked to, it first times the screen itself, with nothing drawn.
  function due(now) {
    const gap = now - pace.seen; pace.seen = now; if (pace.dead) return false;
    if (!pace.off) {
      if (pace.look > 0) { // the best of the times six turns took, but for a few that came out short by chance
        const g = pace.gaps; g.push(now); if (--pace.look === 0) { const q = g.slice(6).map((t, i) => (t - g[i]) / 6).sort((a, b) => a - b)[3]; if (q > 1 && q < 60) pace.hz = rate(q); pace.turns = 0; pace.since = 0; tell(); } return false;
      }
      // Some browsers hold a page back until it is touched, so a screen can turn out faster than it was. It never seems faster than it is.
      if (gap > 200) pace.turns = 0; if (!pace.turns++) pace.from = now; else if (pace.turns > 48) { const f = rate((now - pace.from) / 48); pace.turns = 0; if (f > pace.hz * 1.08) { pace.hz = f; tell(); } }
    }
    if (v.limit && v.limit < pace.hz) { if (now < pace.next - 1.5) return false; const step = 1000 / v.limit; pace.next = now > pace.next + step ? now + step : pace.next + step; }
    pace.drawn++; if (!pace.since || now - pace.since > 3000) { pace.since = now; pace.n = 0; } else { pace.n++; if (now - pace.since >= 500) { pace.fps = (pace.n * 1000) / (now - pace.since); pace.since = now; pace.n = 0; tell(); } } return true;
  }
  const time = () => { pace.gaps.length = 0; pace.look = 20; };

  const screen = () => { const k = devicePixelRatio || 1; return [Math.round(innerWidth * k), Math.round(innerHeight * k)]; };
  return { pace, fit, bright, change, limit, measure, due, time, most, mix, screen, now: () => [post.w, post.h], sorry: () => { if (pace.sorry) { pace.sorry = false; told(SORRY); } } };
}
