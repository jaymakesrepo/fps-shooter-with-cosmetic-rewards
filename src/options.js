// The settings card: the game, the picture, and what goes over the internet. Everything here changes something real.
import { REGIONS } from './data.js';
import { $, make, seg } from './menu.js';
import { LIMITS, LINES, PARTS } from './save.js';
import { NOW } from './weather.js';

const TABS = ['Game', 'Graphics', 'Online'], AIR = { frost: 'Snow in the air', bloom: 'Coral spawn in the air', lagoon: 'Dust in the air', lantern: 'Glowing specks in the air', taffy: 'Sprinkles in the air', thunder: 'Rain', starfall: 'Falling stars', ember: 'Sparks in the air' };
const GRAPHICS = { auto: 'Turns itself up and down to keep the game smooth.', low: 'Fewer effects, for the highest FPS.', medium: 'Most effects, for most devices.', high: 'Every effect, for fast devices.', own: 'Your own mix of the choices below.' };
const words = (e, s) => { if (e.textContent !== s) e.textContent = s; e.hidden = !s; };

// pic(): the picture. changed(k): a setting has a new value.
export function options({ set, changed, locker, pic }) {
  const v = set.v, put = (k, x) => { set.set(k, x); changed(k); }, page = {}, picks = {}, ticks = {}; let tab = TABS[0], seen = '', slow = false;
  for (const name of TABS) { const b = make('button', $('o-tabs'), { type: 'button', textContent: name }), box = make('div', $('opts'), { className: 'grid', id: `o-${name.toLowerCase()}` }); page[name] = { b, box }; b.addEventListener('click', () => turn(name)); }

  const range = (box, k, label, a, b, step, show) => { const l = make('label', box, { className: 'opt' }); make('span', l, { textContent: label }); const o = make('output', l, { textContent: show(v[k]) }), i = make('input', l, { type: 'range', id: `o-${k}`, min: a, max: b, step, value: v[k] }); i.addEventListener('input', () => { put(k, +i.value); o.textContent = show(+i.value); }); };
  const tick = (box, k, label, pick = (on) => put(k, on)) => { const l = make('label', box, { className: 'opt tick' }); make('span', l, { textContent: label }); const i = (ticks[k] = make('input', l, { type: 'checkbox', id: `o-${k}`, checked: v[k] })); i.addEventListener('change', () => pick(i.checked)); };
  const choice = (box, k, label, list, pick, wide = true) => { const d = make('div', box, { className: `opt pick${wide ? ' wide' : ''}` }); d.setAttribute('role', 'radiogroup'); d.setAttribute('aria-label', label); make('b', d, { textContent: label }); const c = make('div', d, { className: 'chips' }); seg(c, k, list, null, pick); picks[k] = { note: make('p', d, { className: 'hint', hidden: true }), all: list.map(([x]) => [x, $(`${k}-${x}`)]) }; };
  const choose = (k, x) => { for (const [y, i] of picks[k].all) i.checked = y === x; }, pc = (x) => `${Math.round(x * 100)}%`;

  // ---- the game ----
  const G = page.Game.box; choice(G, 'view', 'View', [['first', 'First person'], ['third', 'Third person']], (x) => { put('view', x); paint(); }); range(G, 'sens', 'Look speed', 0.2, 3, 0.05, (x) => x.toFixed(2)); range(G, 'fov', 'Field of view', 80, 120, 1, (x) => `${x}°`); range(G, 'vol', 'Sound', 0, 1, 0.05, pc); range(G, 'music', 'Music', 0, 1, 0.05, pc);
  words(picks.view.note, 'You can switch in the middle of a dive, too: press N, tap the diver at the top, or press right on the D-pad.');
  tick(G, 'invert', 'Invert up and down'); tick(G, 'sprint', 'Always sprint'); tick(G, 'sway', 'Camera sway and shake'); tick(G, 'autofire', 'Fire by itself on touch'); tick(G, 'hits', 'Strong hit effects');

  // ---- the picture ----
  // Changing one part of it makes it your own mix, starting from what you have now.
  const own = () => { if (v.own) return; const q = pic().mix(); for (const k of PARTS) set.set(k, q[k]); if (v.quality === 'auto') set.set('quality', pic().pace.level); set.set('own', true); }, part = (k) => (x) => { own(); put(k, x); paint(); }, P = page.Graphics.box;
  choice(P, 'quality', 'Graphics', [['auto', 'Automatic'], ['low', 'Fast'], ['medium', 'Balanced'], ['high', 'Best'], ['own', 'Your own']], (x) => { if (x === 'own') own(); else { set.set('own', false); set.set('quality', x); } changed('quality'); paint(); });
  choice(P, 'lines', 'Quality', LINES.map((n) => [n, n ? `${n}p` : 'Automatic']), (x) => { put('lines', x); paint(); });
  choice(P, 'limit', 'FPS limit', LIMITS.map((n) => [n, n ? `${n}` : 'Unlimited']), (x) => { put('limit', x); paint(); });
  tick(P, 'fps', 'Show FPS'); range(P, 'bright', 'Brightness', 0.6, 1.6, 0.05, pc);
  choice(P, 'shadows', 'Shadows', [[0, 'Off'], [1, 'Low'], [2, 'Medium'], [3, 'High']], part('shadows'), false); choice(P, 'edges', 'Smooth edges', [[0, 'Off'], [2, '2×'], [4, '4×']], part('edges'), false);
  tick(P, 'glow', 'Glow around bright things', part('glow')); tick(P, 'corners', 'Soft shade in corners', part('corners')); tick(P, 'air', AIR[NOW.id], part('air')); tick(P, 'plants', 'Small plants', part('plants'));

  // ---- the internet ----
  const N = page.Online.box; choice(N, 'region', 'Region', [['', 'None'], ...Object.entries(REGIONS)], (x) => { locker.d.rg = x; locker.save(); });
  words(picks.region.note, 'Shown next to your name on the wins board, where you can also list your region alone. It changes nothing in a dive: dives run on this device, against bots. There is no server to pick, so there is no lag either.');
  choice(N, 'data', 'Data use', [['normal', 'Normal'], ['low', 'Low']], (x) => { put('data', x); paint(); }); const load = make('p', N, { className: 'hint wide' });

  // ---- showing it ----
  const sum = () => { try { return [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')].reduce((n, e) => n + (e.transferSize || 0), 0); } catch { return 0; } };
  // What is chosen now, whoever chose it: you, Automatic, or your other device.
  function paint() {
    const p = pic(), q = p.mix(), most = p.most(); seen = p.pace.level; choose('quality', v.own ? 'own' : v.quality); choose('lines', v.lines); choose('limit', v.limit); choose('view', v.view); choose('shadows', q.shadows); for (const [x, i] of picks.edges.all) i.disabled = x > most; choose('edges', Math.min(q.edges, most)); for (const k of ['glow', 'corners', 'air', 'plants']) ticks[k].checked = q[k];
    choose('region', locker.d.rg); choose('data', v.data); words(picks.edges.note, most < 4 ? `At this Quality, ${most ? '4×' : '2× or 4×'} would need too much memory.` : '');
    words(picks.data.note, v.data === 'low' ? 'The wins board is only fetched when you open it.' : 'The wins board keeps itself up to date.'); const n = sum(); words(load, `${n > 5e4 ? `Loaded this time: ${(n / 1e6).toFixed(1)} MB. ` : ''}Diving needs no internet: your device draws the picture instead of streaming it, so there is no bitrate to set.`); tell();
  }
  // The numbers that move while you look.
  function tell() {
    const p = pic(); if (tab !== 'Graphics') return; if (seen !== p.pace.level) { paint(); return; } const [w, h] = p.now(), [W, H] = p.screen(), { hz } = p.pace;
    // Something you picked yourself is never turned down for you, so say so when it is too much.
    const goal = Math.min(v.limit || 60, hz), { fps } = p.pace; if (fps > 0) slow = fps < goal * (slow ? 0.8 : 0.6); const mine = v.own || v.quality !== 'auto', tip = 'That is more than this device can keep smooth, so try';
    words(picks.quality.note, `${GRAPHICS[v.own ? 'own' : v.quality]}${slow && mine && !v.lines ? ` ${tip} Automatic.` : ''}`);
    words(picks.lines.note, `Drawing ${w} × ${h} now.${slow && v.lines ? ` ${tip} a lower Quality or Automatic.` : ''} Your screen shows ${W} × ${H} here${v.lines > Math.min(W, H) ? ', so more than that only smooths the edges' : ''}.`);
    words(picks.limit.note, hz <= 30 ? `This screen only shows ${hz} a second right now. Low Power Mode does that.` : !v.limit ? `As many as this screen can show, which is ${hz} a second.` : v.limit > hz ? `This screen shows ${hz} a second at most, so that is what you get.` : v.limit < hz ? `This screen can show ${hz} a second. A lower limit saves battery.` : '');
  }
  function turn(name) { tab = name; for (const [k, q] of Object.entries(page)) { q.b.setAttribute('aria-pressed', k === name); q.box.hidden = k !== name; } $('settings').classList.toggle('look', name === 'Graphics'); if (name === 'Graphics') pic().time(); paint(); $('settings').firstElementChild.scrollTop = 0; }
  return { show: () => turn(tab), paint, tell };
}
