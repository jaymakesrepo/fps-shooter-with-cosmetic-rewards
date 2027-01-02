// The director: loads the bay, runs dives, moves the camera, and answers the menus.
import * as THREE from 'three';
import { SunLight } from '../vendor/SunLight.js';
import { Account, accountView } from './account.js';
import { Sound } from './audio.js';
import { Board, boardView } from './board.js';
import { couchView } from './couch.js';
import { dayOf, goalOf, progress } from './daily.js';
import { about, ARMS, BAG, BOSS, CREW, GUNS, isOcto, ITEMS, ITEM_IDS, KNIFE, PEOPLE, personOf, PRIZE, SKINS, TIERS } from './data.js';
import { Divers } from './divers.js';
import { growths, motes } from './drift.js';
import { FX } from './fx.js';
import { Gallery } from './gallery.js';
import { eyeOf, Game, matesOf, STAND, up } from './game.js';
import { flags, kelp, lettering, tufts } from './growth.js';
import { keyOf } from './guns.js';
import { drawChart, Hud, nth } from './hud.js';
import { Input } from './input.js';
import { Kit } from './kit.js';
import { makeTextures, material, sandMaterial, SUN, U } from './materials.js';
import { bring, look, sight, squares, still, tend } from './sight.js';
import { seasonView } from './levels.js';
import { Lobby } from './lobby.js';
import { makerView } from './maker.js';
import { $, buildMenus, lead, make } from './menu.js';
import { cast, Mind, mindView } from './mind.js';
import { modesView, Shelf } from './modes.js';
import { Nav } from './nav.js';
import { options } from './options.js';
import { picture } from './picture.js';
import { Post } from './post.js';
import { count as many, faceOf, fullOf, keyFor, rewards, tell } from './rewards.js';
import { aim, lines as rulesOf } from './rules.js';
import { Locker, PARTS, Settings } from './save.js';
import { Sea } from './sea.js';
import { Shoulder } from './shoulder.js';
import { Stage } from './stage.js';
import { Terrain } from './terrain.js';
import { Things } from './things.js';
import { angDiff, clamp, damp, dampAng, easeInOut, easeOut, hyp, lerp, sat, smooth, TAU } from './util.js';
import { View } from './view.js';
import { POINTS } from './season.js';
import { LIGHT, NOW } from './weather.js';
import { wheelView } from './wheel.js';
import { World } from './world.js';

const V3 = THREE.Vector3;
const HINT = { turns: { touch: 'Tap the diver to see yourself', pad: 'D-pad right: see yourself', mouse: 'Press N to see yourself' }, waves: { touch: 'Tap the raised arms to emote', pad: 'D-pad down: emote', mouse: 'Press B to emote' } };   // one of them, a while after you land, on your first few dives
const rest = () => new Promise((r) => { let d = false; const go = () => { if (!d) { d = true; r(); } }; requestAnimationFrame(() => setTimeout(go)); setTimeout(go, 60); });
const SHEETS = ['settings', 'controls', 'board', 'season', 'account', 'couch', 'mind', 'game', 'maker'];   // cards that open over whatever you were doing

export async function start(show01, fail, opening) {
  const canvas = $('view'); let r; try { r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch { fail(); return; }
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setPixelRatio(1); r.info.autoReset = false;
  const set = new Settings(), locker = new Locker(); buildMenus(set, (k) => changed(k));

  // ---- build the bay ------------------------------------------------------------------
  const step = async (f, words) => { show01(f, words); await rest(); };
  await step(0.32, 'Painting the seabed'); makeTextures(); const T = new Terrain(); sight.low = T.h.reduce((a, b) => Math.min(a, b));
  await step(0.4, 'Sinking the ships'); const W = new World(T);
  await step(0.52); const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(72, 1.6, 0.035, 1600); scene.add(cam); const tx = T.textures(); U.uMap.value = tx.map; U.uHgt.value = tx.height;
  for (const m of T.meshes(sandMaterial())) scene.add(still(m));
  { const all = [...W.K.parts].filter(([, d]) => d.p.length), wide = ([k]) => /^(mid|rocks)/.test(k); for (const g of [...all.filter((e) => !wide(e)).map(([, d]) => Kit.toGeometry(d)), ...squares(Kit.toGeometry(Kit.join(all.filter(wide).map(([, d]) => d))), 50)]) { const m = still(new THREE.Mesh(g, material('static'))); m.receiveShadow = true; scene.add(m); } }
  await step(0.58, 'Growing kelp'); kelp(scene, W.kelp); const plants = [...tufts(scene, W.tufts), ...growths(scene, W)], air = [motes(scene)]; flags(scene, W.flags); try { await Promise.race([document.fonts.load('800 80px "Big Shoulders Stencil"'), new Promise((q) => setTimeout(q, 1500))]); } catch { /* use the fallback face */ } lettering(scene, W.labels, '"Big Shoulders Stencil",Impact,sans-serif');
  await step(0.62, 'Holding back the water'); const sea = new Sea(scene, r); sea.lamp(W.lamp); const sun = new SunLight(LIGHT.sun, LIGHT.power); sun.position.copy(SUN); sun.castShadow = true; sun.shadow.camera.far = 150; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; sun.shadow.radius = 1.5; scene.add(sun); sight.sun = sun;
  const post = new Post(r), view = new View(cam), divers = new Divers(scene), things = new Things(scene), fx = new FX(scene), hud = new Hud(cam), stage = new Stage(r, sea.env), sound = new Sound(), input = new Input(canvas, $('hud')); scene.add(view.trail); fx.hard = set.v.hits;
  await step(0.68, 'Teaching the rivals the way round'); const nav = new Nav(T, W); let nb = 0; for (const _ of nav.build(-20, -10)) if (++nb % 30 === 0) await step(Math.min(0.76, 0.68 + nb * 0.0002));
  await step(0.77, 'Tuning the squeezebox'); for (let q = 0, t = performance.now(); q < 1;) { q = sound.prepare(); if (performance.now() - t > 45) { await step(0.77 + q * 0.1); t = performance.now(); } }
  await step(0.88, 'Polishing the brass'); const chart = drawChart(T, W), thumbs = new Gallery(stage); hud.setup({ chart, thumbs }); for (const id of [...ARMS, 'shucker', ...ITEM_IDS]) { thumbs.get(id); if (thumbs.done.size % 3 === 0) await step(0.88 + thumbs.done.size * 0.002); }
  await step(0.91, 'Dressing the octopuses'); for (const [i, k] of SKINS.entries()) { thumbs.get(faceOf(k.id)); await step(0.91 + i * 0.003); }
  for (const [i, k] of PEOPLE.filter((p) => about(p, NOW.diver) || p.id === locker.skin).entries()) { await step(0.93 + i * 0.002, `Waking ${k.name}`); thumbs.get(faceOf(k.id)); }   // everybody you can meet in a dive. The other season divers wait until you look for them

  // ---- the picture ----------------------------------------------------------------------
  const note = (words) => { const e = $('note'); e.textContent = words; e.classList.add('on'); clearTimeout(S.noteT); S.noteT = setTimeout(() => e.classList.remove('on'), 9000); };
  const pic = picture({ r, canvas, post, sun, cam, set, hud, air, plants, eager: () => mode === 'title', told: (words) => { note(words); opts.paint(); },
    tell: () => { if (set.v.fps) $('fps').textContent = `${Math.round(pic.pace.fps)} FPS`; if (over === 'settings') opts.tell(); },
    lost: (mine) => { mode = 'fail'; over = null; show(); sound.pause(true); fail(`This device stopped drawing, most likely because its memory is full. Close the game and open it again. Everything you have won is safe.${mine ? ' Graphics and Quality are back on Automatic.' : ''}`, 'The picture stopped'); } });

  // ---- state ------------------------------------------------------------------------------
  let g = null, you = null, mode = 'title', over = null, t = 0, last = performance.now(), fade = 1, fadeTo = 0, offer = null, watch = null;
  const rig = new Shoulder(), third = () => set.v.view === 'third';   // third person: see shoulder.js
  const lobby = new Lobby(), S = { dropPitch: -0.95, land: null, kick: 0, rec: 0, shake: 0, fov: 72, hurt: 0, handT: 0, handId: 'charge', quick: null, big: false, wonT: 0, outT: 0, bob: 0, use: null, goal: null, day: '', got: null, missed: false, tick: 0, foe: false, near: null, wasWet: false, conf: 0, rest: 0, card: '' };
  // You have been reeled in, but your crew has not: how the dive ends is still up to them.
  const waiting = () => mode === 'out' && !!you?.still && !you.back && !g.over && !S.told, coming = () => mode === 'out' && !!you?.back, pals = () => you.mates.filter((m) => m.alive);
  const show = () => { const w = waiting(); $('watch').hidden = !!g?.over; $('watch').textContent = w ? 'Watch your crew' : 'Watch the rest'; $('w-say').hidden = !w; $('w-next').textContent = w ? 'Next crewmate' : 'Next diver'; $('w-next').hidden = w && pals().length < 2; $('w-done').textContent = w ? 'My dive so far' : 'Back to my result'; document.body.dataset.at = [mode, over, mode === 'out' && S.card].filter(Boolean).join(' '); input.live = !over && (mode === 'drop' || mode === 'play' || coming()); if (!input.live) { input.clear(); input.unlock(); wheel.close(); }
    // Only the screen on top can be reached, and it has the keyboard.
    const top = $(over || (mode === 'out' ? S.card : mode)); for (const e of document.querySelectorAll('.screen')) e.inert = e !== top; if (top === S.top) return; S.top = top; const f = top ? top.querySelector('.card') || top : canvas; f.tabIndex = -1; f.focus({ preventScroll: true });
  };
  const swap = (f) => { fadeTo = 1; S.next = f; };          // dip to dark, change what is behind, come back
  const speak = () => { sound.start(); sound.volume(set.v.vol, set.v.music); };
  const hear = (dt, s) => { if (S.deaf) return; try { sound.update(dt, s); } catch (e) { S.deaf = true; console.warn('Sound stopped:', e); } };   // sound may fail, the picture may not
  const click = () => { speak(); sound.play('click', { gain: 0.6, wet: 0 }); };

  // What you have put on and can meet with in a dive: its pictures and its shapes, all made before the dive starts.
  function pack() { for (const id of ARMS) view.warm(id, ''); for (const [id, f] of Object.entries(locker.finish)) { thumbs.get(keyOf(id, f)); view.warm(id, f); } for (const k of locker.knives) thumbs.get(k); wheel.warm(); stage.freeThumbs(); }
  // What you have in your belt, in first person and in third.
  function blade(k) { S.knife = hud.knife = you.knife = k; }
  function title() { sober(); mind.quit(); sound.dance(''); pic.time(); mode = 'title'; over = null; watch = null; S.goal = null; you = null; bay(); sound.setMusic('menu'); front(); show(); $('title').scrollTop = 0; below(); }   // at the top: something that is not on the screen cannot be scrolled, so this comes last
  // The lobby: a match between bots a good way off, and in front of it you, with your crew if you have one.
  function bay() { g = new Game({ T, W, nav, skill: 'choppy', you: false, landed: true, skin: locker.skin, guest: NOW.diver }); fx.clear(); stand(); }
  function stand() { lobby.dress({ skin: locker.skin, mates: crewed() ? matesOf(lobby.seed, locker.skin, NOW.diver) : null }, g); [...$('mates').children].forEach((e, i) => { const f = lobby.crew[i]; e.replaceChildren(f.name || '', make('small', e, { textContent: 'Bot' })); e._w = 0; }); S.mid = null; }
  function dive() {
    quit(); board.first = false; speak(); input.clear(); swap(() => {
      sober(); sound.dance(''); pic.time(); pack(); const M = (S.game = games.now()); S.fun = !!M.by; if (S.fun) locker.run = null; else locker.begin(); g = new Game({ T, W, nav, seed: lobby.seed, skill: set.v.skill, you: true, finish: locker.finish, crews: crewed(), skin: locker.skin, guest: NOW.diver, rules: M.rules }); you = g.you; lobby.next(); S.side = S.high = S.mindT = 0; mind.begin(g, plainly()); Object.assign(you, { dome: locker.bell, move: locker.move, moveT: 0 }); S.wake = locker.wake; if (isOcto(you.skin)) divers.wear(you.skin); view.dress(you.skin); fx.clear(); mode = 'drop'; over = null; watch = null; blade(locker.knife); divers.ready(you, locker.finish, g.actors); S.crate?.removeFromParent(); scene.add((S.crate = view.crate())); bring(); rig.reset(+third()); hud.reset(g, S.knife); view.set(S.knife); Object.assign(S, { dropPitch: -0.95, land: null, kick: 0, rec: 0, shake: 0, hurt: 0, quick: null, big: false, wonT: 0, outT: 0, foe: false, wasWet: false, conf: 0, use: null, handT: 0, told: false, tip: false, star: null, by: null, how: '', line: null, won: false, lost: '', near1: {}, hurry: false }); S.day = dayOf(); Object.assign(S, { goal: S.fun || locker.did(S.day) ? null : goalOf(S.day), got: null, missed: false, did: 0 }); hud.goal(null); S.c = new V3(you.x + Math.sin(you.yaw) * 9, you.y + 9, you.z + Math.cos(you.yaw) * 9); sound.setMusic('calm'); show(); hud.shout('Pick your spot', { touch: 'Steer with your left thumb, push far to fall faster', pad: 'Steer with the left stick, press it in to fall faster' }[input.kind] || 'Steer with W A S D, hold Shift to fall faster', 4.5);
    }); input.lock();
  }
  // Who thinks for the rivals: they do it themselves, or Claude does, if you want that. The first time since you opened the game that is settled before you go.
  const mind = new Mind(set), next = () => ({ names: cast(locker.skin, NOW.diver), crews: crewed(), skill: set.v.skill, rules: plainly() }), brain = mindView({ mind, click, about: next, dive }), go = () => { if (!mind.fresh) { dive(); return; } speak(); mind.plan(next()); brain(true); open('mind'); };
  mind.onchange = () => brain(); mind.onplan = () => { S.mindT = 5; }; brain();
  function pause() { if (over || (mode !== 'play' && mode !== 'drop' && !coming())) return; over = 'pause'; score(); sound.pause(true); show(); }
  function resume() { over = null; sound.pause(false); show(); input.lock(); last = performance.now(); }
  function open(what) { S.under = over; S.from = document.activeElement; over = what; show(); }
  function back() { if (over === 'maker') maker.close(); over = S.under || null; S.under = null; if (over === 'board') wins.draw(); if (over === 'couch') plus(); if (over === 'game') games.card(); show(); S.from?.focus?.({ preventScroll: true }); }
  function card(c) { S.card = c; show(); }

  // ---- menus --------------------------------------------------------------------------------
  const press = (id, f) => $(id).addEventListener('click', (e) => { click(); f(e); });
  press('dive', go); press('again', go); press('z-again', go); press('z-more', () => swap(gifts.reveal)); press('e-gift', () => swap(gifts.reveal)); press('resume', resume); press('leave', () => { sound.pause(false); over = null; locker.save(); swap(title); show(); }); press('e-title', () => { quit(); swap(title); }); press('watch', () => card('watching')); press('w-done', () => card('end')); press('w-next', () => { const L = waiting() ? pals() : g.actors.filter((a) => a.alive && a.state === 'live'); if (L.length) { watch = L[(L.indexOf(watch) + 1) % L.length]; S.cut = true; } });
  press('to-mind', () => { brain(false); open('mind'); }); press('to-board', () => { board.look(); wins.draw(); open('board'); }); for (const [id, side] of [['strip', 'pass'], ['quests', 'set'], ['p-quests', 'set']]) press(id, () => { season.card(side); open('season'); }); press('to-settings', () => choose()); press('p-settings', () => choose()); press('to-controls', () => open('controls')); press('p-controls', () => open('controls')); for (const b of document.querySelectorAll('.card .back')) b.addEventListener('click', () => { click(); back(); });
  press('e-edit', () => { const m = S.game; title(); games.front(); maker.open(games.now().id === m.id ? games.now() : m, true); open('maker'); }); press('to-modes', () => { games.draw(); shelf.look(); $('modes').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); document.querySelector('#g-own .tile').focus({ preventScroll: true }); }); press('g-up', () => { topmost(); $('dive').focus({ preventScroll: true }); }); press('to-locker', () => swap(() => gifts.rack())); press('to-shop', () => swap(() => gifts.store())); press('to-couch', () => sofa()); press('to-wheel', () => (wheel.on ? wheel.close() : wheel.open())); press('z-locker', () => swap(() => gifts.rack(gifts.R.at))); press('l-back', () => swap(title));
  window.addEventListener('keydown', (e) => { if (e.repeat) return; if (mode === 'title' && !over && !e.ctrlKey && !e.metaKey && !e.altKey) { const n = /^Digit([1-8])$/.exec(e.code); if (e.code === 'KeyB') { speak(); if (wheel.on) wheel.take(); else wheel.open(); } else if (n && wheel.on) wheel.pick(n[1] - 1); } if (e.code !== 'Escape') return; if (wheel.on) wheel.close(); else if (SHEETS.includes(over)) back(); else if (over === 'pause') resume(); else if (mode === 'locker') swap(title); else if (mode === 'out' && S.card === 'watching') card('end'); });
  input.onpause = pause; input.onkind = (k) => { document.body.classList.toggle('touch', k === 'touch'); document.body.classList.toggle('pad', k === 'pad'); hud.hold(k); }; if (set.touch) { input.kind = 'touch'; document.body.classList.add('touch'); } $('turn').setAttribute('aria-pressed', third());
  const count = () => { $('fps').hidden = !set.v.fps; $('fps').textContent = pic.pace.fps ? `${Math.round(pic.pace.fps)} FPS` : ''; }; count();
  function changed(k) { if (k === 'vol' || k === 'music') { speak(); sound.volume(set.v.vol, set.v.music); if (k === 'vol') sound.play('hit', { gain: 0.5 }); } if (k === 'quality' || k === 'lines' || PARTS.includes(k)) pic.change(); if (k === 'limit') pic.limit(); if (k === 'bright') pic.bright(); if (k === 'fps') count(); if (k === 'hits') fx.hard = set.v.hits; if (k === 'mode' && mode === 'title') { stand(); games.front(); } if (k === 'view') $('turn').setAttribute('aria-pressed', third()); if (k === 'data') board.data(set.v.data !== 'low'); }

  const opts = options({ set, changed, locker, pic: () => pic }), choose = () => { opts.show(); open('settings'); };

  // A gamepad works the menus too: nudge to move about, A to press, B to go back.
  function nudge(dt) {
    const o = input.nudge(dt); if (!o) return; if (mode === 'won') { onward(); return; } if (o.back) { if (wheel.on) { wheel.close(); $('to-wheel').focus({ preventScroll: true }); } else if (SHEETS.includes(over)) back(); else if (over === 'pause') resume(); else if (mode === 'locker') swap(title); else if (S.card === 'watching') card('end'); return; } if (o.start && over === 'pause') { resume(); return; }
    const box = $(wheel.on ? 'wheel' : over || (mode === 'out' ? S.card : mode)); if (!box) return; const L = [...box.querySelectorAll('button,input,select')].filter((e) => e.tabIndex >= 0 && !e.disabled && getComputedStyle(e).pointerEvents !== 'none' && e.getClientRects().length), at = document.activeElement, first = box.querySelector('button.main'); if (!L.length) return;
    if (!L.includes(at)) { (L.includes(first) && over !== 'settings' ? first : L[0]).focus(); return; } if (over === 'board' && o.y) box.querySelector('.card').scrollBy({ top: -o.y * 150 }); if (o.ok) { at.click(); return; } if (at.type === 'range' && o.x) { at.value = +at.value + o.x * at.step; at.dispatchEvent(new Event('input')); return; } if (at.tagName === 'SELECT' && o.x) { at.selectedIndex = clamp(at.selectedIndex + o.x, 0, at.options.length - 1); at.dispatchEvent(new Event('change')); return; }
    // The nearest one that way: what is straight above, below or beside comes before what is off to one side.
    const box4 = (e) => (e.closest('label') || e).getBoundingClientRect(), p = box4(at); let best = null, bd = 1e9; for (const e of L) { if (e === at) continue; const q = box4(e), dx = q.left + q.width / 2 - p.left - p.width / 2, dy = q.top + q.height / 2 - p.top - p.height / 2, go = dx * o.x + dy * o.y; if (go < 6) continue; const past = o.x ? Math.max(0, q.top - p.bottom, p.top - q.bottom) : Math.max(0, q.left - p.right, p.left - q.right), d = go + (past ? 140 + past * 2.4 : 0) + Math.abs(o.x ? dy : dx) * 0.5; if (d < bd) { bd = d; best = e; } } best?.focus(); best?.scrollIntoView({ block: 'nearest' });
  }

  // ---- winning, prizes, today's challenge and the board --------------------------------------
  const board = new Board(locker); board.data(set.v.data !== 'low'); const shelf = new Shelf(locker), account = new Account({ locker, board, shelf }), wins = boardView({ board, locker, account, thumbs, keyFor, faceOf }), enter = (m) => { mode = m; over = null; if (g?.you && g.over) you = null; show(); };
  // One line for the score card: where you stand among the others, or, the first time, that they can see you now.
  const standing = () => { const m = board.mine; return board.first ? 'You are on the wins board now. Everyone who can open this game sees your name, wins, prizes' + (locker.d.rg ? ', skin and region there.' : ' and skin there.') : m && board.live && board.rows.length > 1 ? `Wins board: ${nth(m.place)} of ${board.rows.length}.` : ''; };
  const keep = () => (account.state === 'off' && !account.left ? 'Kept in this browser. Sign in with Claude on the first screen to have it on every device.' : ''), gifts = rewards({ locker, stage, sound, thumbs, enter, swap, click, sign: () => { click(); mine(); }, standing: () => [g?.you && S.told && purse(), standing() || keep()].filter(Boolean).join(' '), couch: () => sofa() });
  // The season: on the title, on its own card, and on the score card. Tapping a prize on the card shows it in the locker, unless you are in the middle of a dive.
  const season = seasonView({ locker, thumbs, keyFor, faceOf, fullOf, busy: () => over === 'pause' || S.under === 'pause', pick: (p) => { click(); over = S.under = null; swap(() => gifts.rack(p)); } }), front = () => { S.mid = null; gifts.side(); season.strip(); wheel.fill(); $('purse').lastElementChild.textContent = locker.coins.toLocaleString('en'); if (mode === 'title' && g && !g.you) stand(); document.body.classList.toggle('dived', locker.d.dives > 0); lead(set.v.mode); games.front(); };
  // Coins: what the last dive brought. Couch+: a card of its own, from the shop.
  const purse = () => (locker.run?.coins ? `${many(locker.run.coins, 'coin')} for this dive. You have ${locker.coins.toLocaleString('en')}.` : ''), plus = couchView({ locker, thumbs, sound, click, sign: () => mine(), see: () => { over = S.under = null; swap(() => (locker.d.met.includes('snug') ? gifts.rack('snug') : gifts.reveal('snug'))); } }), sofa = () => { plus(true); open('couch'); };
  // The game modes. A mode that is picked stays picked. crewed: whether you dive with a crew in it. plainly: its rules in words, if it has any of its own.
  const games = modesView({ set, locker, account, shelf, thumbs, click, dive: () => { over = S.under = null; show(); go(); }, show: () => open('game'), hide: () => back(), top: () => topmost(), sign: () => mine(), sofa: () => sofa(), edit: (m, own) => { maker.open(m, own); if (over === 'game') { S.under = null; over = 'maker'; show(); } else open('maker'); }, picked: () => { if (mode === 'title') { front(); games.draw(); } } });
  const maker = makerView({ locker, thumbs, click, done: (m) => { maker.close(); if (m) { games.card({ id: `you:${m.id}`, by: 'you' }); over = 'game'; S.under = null; show(); } else back(); }, go: (m) => { maker.close(); set.set('game', `you:${m.id}`); over = S.under = null; show(); go(); } });
  const crewed = () => { const { team } = games.now().rules; return team === 'any' ? set.v.mode === 'crew' : team === 'crew'; }, plainly = () => { const m = games.now(); return m.id === 'dive' ? '' : rulesOf(m.rules).join('. '); }, topmost = () => $('title').scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
  // Scrolled down: the shared modes are fetched, and once the picture is out of sight it rests.
  const below = () => { const y = $('title').scrollTop, low = y > 60; S.deep = mode === 'title' && y > $('modes').offsetTop - 6; if (low && !S.low) { games.draw(); shelf.look(); } S.low = low; }; $('title').addEventListener('scroll', below, { passive: true });
  shelf.onchange = () => { if (S.low) games.draw(); if (mode === 'title') games.front(); if (over === 'game') games.card(games.at, false); };
  locker.onchange = () => { if (S.low) games.draw(); if (mode === 'locker') gifts.text(); if (over === 'couch') plus(); if (mode === 'title') front(); if (over === 'season') season.card(); if (over === 'settings') opts.paint(); }; locker.onsaved = () => { board.sync(); shelf.sync(); }; board.onchange = () => { if (over === 'board') wins.draw(); if (mode === 'out') score(); gifts.again(); };
  const self = accountView({ account, locker, click, thumbs, faceOf }), mine = () => { self.card(); locker.retry(); open('account'); }; account.onchange = () => { self.button(); if (S.low) games.draw(); if (over === 'couch') plus(); if (over === 'account') self.card(); if (over === 'board') wins.draw(); }; self.button(); for (const b of [...document.querySelectorAll('.sign'), $('b-in')]) b.addEventListener('click', () => { click(); mine(); });
  // The bonus is yours the moment you have earned it, whatever happens to you afterwards. The season's challenges count as you go, too.
  function check() {
    locker.count(you.stats); const c = locker.run?.did[S.did]; if (c && mode === 'play' && !(hud.sayT > 0)) { S.did++; hud.shout('Season challenge done', c.gift ? `${c.text}. That makes ${c.nth}: ${c.gift === 'pearl' ? 'a pearl' : PRIZE[c.gift].name} is waiting on the surface.` : `${c.text}. ${POINTS.challenge} points for you.`, 4.5); sound.play('chest', { gain: 0.8, wet: 0.3 }); }
    if (!S.goal || S.got) return; const p = progress(S.goal, you); hud.goal(S.goal, p); if (p.done) { S.got = locker.daily(S.day, S.goal.prize); if (mode === 'play') { hud.shout('Challenge done', S.got === 'pearl' ? 'A pearl is waiting on the surface' : `The ${PRIZE[S.got].name} is yours. It is waiting on the surface.`, 4.5); sound.play('chest', { gain: 0.8, wet: 0.3 }); } if (mode === 'out') score(); }
    else if (p.off && !S.missed) { S.missed = true; if (you.alive) hud.toast(`Challenge off for this dive: ${S.goal.why}`, 3.4); }
  }
  // Fill in the lines on the pause and score cards.
  function score() { const p = S.goal && progress(S.goal, you), why = S.missed && you.alive ? S.goal.why : ''; tell($('p-day'), S.goal, p, why); tell($('e-day'), S.goal, p); season.line(S.told ? locker.run : null); const w = locker.waiting.length > 0, h = waiting(), s = h ? 'Stay to the end: if your crew wins, you win.' : S.fun ? 'Just for fun: a mode made by a player brings no coins, wins or prizes.' : standing(); if (S.game) { const x = S.game.id !== 'dive'; $('p-mode').textContent = x ? `${S.game.name}: ${aim(S.game.rules)}` : ''; $('p-mode').hidden = !x; } $('e-gift').hidden = !w || h; if (w) $('e-gift').textContent = gifts.label(); $('watch').classList.toggle('main', h); $('again').classList.toggle('main', !w && !h); $('e-rank').textContent = s; $('e-rank').hidden = !s; const c = S.told ? purse() : ''; $('e-coins').lastElementChild.textContent = c; $('e-coins').hidden = !c; const m = mind.by ? `${mind.by} is thinking for your rivals` : ''; $('p-mind').textContent = m; $('p-mind').hidden = !m; $('e-mind').textContent = m.replace('is thinking', 'was thinking'); $('e-mind').hidden = !m; }

  function finish(won) { // the dive is over for you, one way or the other, and counts once
    if (!S.told) { const s = you.stats; S.told = true; S.won = won; you.place ||= g.left; if (!S.fun) locker.record({ won, place: (g.crews || S.game.id !== 'dive') && !won ? 0 : you.place, reeled: s.kills, outlasted: Math.max(0, g.crews ? (g.crews - you.place) * CREW.size : g.actors.length - you.place), crew: !!g.crews, stats: s }); mind.after(g, you, S.by, S.how); if (won && !S.fun) locker.hold(locker.offer(s.killsBy, s.by)); } check(); score(); sum();
  }
  const quit = () => { if (waiting()) finish(false); };   // leaving before your crew is done
  function sum() { // the score card. There is no place to give while your crew is still in it.
    const s = you.stats, a = s.shots ? Math.round((s.hits / s.shots) * 100) : 0, why = { sea: 'The sea took you', air: 'You ran out of air', crew: 'Your whole crew went down', charge: 'Your own depth charge got you', mako: 'Your own torpedo got you' }[S.how]; $('e-by').textContent = S.won ? S.game.name : S.lost ? S.lost : S.how === 'sea' ? why : S.by ? `Reeled in by ${S.by.name}${S.how === 'knife' ? ' with a knife' : GUNS[S.how] ? ` with a ${GUNS[S.how].name}` : S.how === 'charge' ? ' with a depth charge' : ''}` : why || 'Reeled in'; const q = S.by?.lines?.beat; $('e-quote').textContent = q ? `\u201c${q}\u201d` : ''; $('e-quote').hidden = !q; $('e-head').textContent = verdict(); $('e-edit').hidden = S.game.by !== 'you' || !locker.couch.on; $('e-stats').replaceChildren(); for (const [k, v] of [['Reeled in', s.kills], g.R.goal === 'chests' ? ['Chests', s.chests] : ['Damage', Math.round(s.damage)], ['Accuracy', `${a}%`], ['Time dry', held()]]) { const d = make('div', $('e-stats')); make('dt', d, { textContent: k }); make('dd', d, { textContent: v }); }
  }

  const held = () => { const s = you.endT || g.clock; return `${(s / 60) | 0}:${String((s % 60) | 0).padStart(2, '0')}`; };   // how long you were in
  const verdict = () => { const { R } = g, all = R.sides === 'all'; if (S.won) return 'You won'; if (waiting()) return 'Your crew fights on'; if (R.goal === 'stay') return `Dry for ${held()}`; if (R.goal === 'boss' && (g.actors.length === 2 || g.why === 'time')) return `${BOSS.name} wins`; if (!all) return `${g.left - 1} still there`; return g.crews ? `${nth(you.place)} of ${g.crews} crews` : `${nth(you.place)} of ${g.actors.length}`; };
  // How it ended, when it was not you.
  const ended = (w) => { const { R } = g, n = w && (g.crews && R.sides === 'all' ? `${CREW.names[w.crew]} crew` : w.name); if (!w) return 'Nobody stayed dry'; if (R.sides === 'you') return 'They win this one'; if (g.why === 'score') return R.goal === 'chests' ? `${n} opened ${R.n} chests` : `${n} got to ${R.n} first`; if (g.why === 'boss') return `${n} beat ${BOSS.name}`; if (g.why === 'time') return w === g.boss ? `Time is up, and ${n} is still there` : R.goal === 'stay' ? `Time is up, and ${n} is still dry` : `Time is up. ${n} ${R.goal === 'chests' ? 'opened the most chests' : 'reeled in the most'}`; if (w === g.boss && R.goal === 'boss') return `${n} wins this one`; return `${n} is the last one dry`; };
  const hurrah = () => { const { R } = g; return { reels: `First to ${R.n}`, chests: `${R.n} chests open`, boss: `${BOSS.name} is beaten`, stay: 'Still dry', most: 'Most reeled in' }[g.why === 'last' || (g.why === 'time' && R.goal !== 'most' && R.goal !== 'stay') ? '' : R.goal] || (g.why === 'time' ? (R.goal === 'chests' ? 'Most chests open' : 'Most reeled in') : g.crews ? 'Last crew dry' : 'Last one dry'); };
  const lives = () => (Number.isFinite(you.lives) ? (you.lives === 1 ? 'Your last life' : `${you.lives} lives left`) : '');

  // ---- what just happened -------------------------------------------------------------------------
  const D3 = new V3(), E3 = new V3(), P3 = new V3();
  const jolt = (v) => { S.shake = Math.min(1.4, S.shake + (set.v.sway ? v : v * 0.25)); };
  const gunOf = (a) => { const y = a.y + a.h * 0.78 * a.big, c = Math.cos(a.pitch); return P3.set(a.x + Math.cos(a.yaw) * 0.12 - Math.sin(a.yaw) * c * 0.9, y + Math.sin(a.pitch) * 0.9, a.z - Math.sin(a.yaw) * 0.12 - Math.cos(a.yaw) * c * 0.9); };
  function happen(e) {
    const a = e.a, me = !!a && a === you, first = me && mode === 'play', eyes = first && rig.eyes; switch (e.type) {   // first: it is you. eyes: and you are looking through your own
      case 'land': sound.at('dong', e.x, e.y, e.z, { gain: 1, ref: 14, max: 120 }); for (let i = 0; i < 10; i++) { const q = (i / 10) * TAU; fx.dust(e.x + Math.cos(q) * 1.5, e.y, e.z + Math.sin(q) * 1.5, 0, 2.4); } if (me && e.again) { S.land = { t: 0, p: cam.position.clone(), q: cam.quaternion.clone(), f: cam.fov }; mode = 'play'; you.pitch = 0; S.shake = 0; jolt(0.5); view.set(you.gun || S.knife, you.finish, you.tier); hud.names(false); show(); } else if (me) { S.clue = Math.min(set.v.turns, set.v.waves) < 2 ? 12 : 0; S.land = { t: 0, p: cam.position.clone(), q: cam.quaternion.clone(), f: cam.fov }; mode = 'play'; you.pitch = 0; S.shake = 0; jolt(0.7); view.set(you.gun || S.knife, you.finish, you.tier); hud.names(false); if (S.game.id !== 'dive') hud.shout(aim(g.R), g.blades ? 'No guns anywhere' : you.slot || !g.R.loot ? '' : 'Chests glow. Bubbles hold loot.', 3.8); else hud.shout('Find a gun', g.crews ? { touch: 'Your crew follows you. Tap the pin to point.', pad: 'Your crew follows you. D-pad left points.' }[input.kind] || 'Your crew follows you. Press Z to point.' : 'Chests glow. Bubbles hold loot.', g.crews ? 5 : 3.4); show(); input.live = true; } break;
      case 'thud': if (e.v > 3.5) { if (first) { view.thump(e.v); sound.play('thud', { gain: sat(e.v / 14) * 0.8 }); if (e.v > 11) jolt(0.25); } else sound.at('thud', a.x, a.y, a.z, { gain: 0.6, max: 40 }); fx.dust(a.x, a.y, a.z, a.surf || 0, sat(e.v / 9)); } break;
      case 'mantle': if (first) sound.play('cloth', { gain: 0.6 }); break;
      case 'jump': if (first) sound.play('jump', { gain: 0.5 }); break;
      case 'slide': if (first) sound.play('slide', { gain: 0.8 }); else sound.at('slide', a.x, a.y, a.z, { gain: 0.8, max: 40 }); break;
      case 'vent': sound.at('vent', e.v.x, e.v.y, e.v.z, { gain: 1.2, ref: 12, max: 110 }); fx.spray(e.v.x, e.v.y, e.v.z, 1, e.v.power / 21); if (first) jolt(0.2); break;
      case 'step': sound.stepAt(a, e.surf, first, e.soft); if (e.surf === 6 || (a.running && !e.soft)) fx.dust(a.x, a.y, a.z, e.surf, e.surf === 6 ? 1 : 0.5); break;
      case 'shot': shot(e, first, eyes); break;
      case 'hurt': hurt(e); break;
      case 'say': if (you?.alive && mode === 'play' && (e.far || hyp(a.x - you.x, a.z - you.z) < 55)) voice(a, e.words, 3.8); break;   // somebody has something to say
      case 'down': down(e); break;
      case 'fell': fell(e); break;
      case 'helped': helped(e); break;
      case 'out': gone(e); break;
      case 'mark': sound.play('click', { gain: 0.7, wet: 0 }); hud.toast(!you.mates.some(up) ? 'Nobody is free to go' : e.who ? 'Your crew goes after them' : 'Your crew is on its way', 1.6); break;
      case 'over': if (!you) break; if (e.w && e.w.crew === you.crew) win(); else if (mode !== 'out' || coming()) lost(e.w); else hud.shout(ended(e.w), '', 5); break;
      case 'back': if (me) again(); break;
      case 'given': if (me && mode !== 'won') { hud.pick({ heal: '+50 health', suit: '+50 shield', full: 'Good as new', ammo: 'Full ammo', fast: 'Fast feet', high: 'High jumps', point: '+1', charge: '2 × Depth charge', wall: '2 × Breakwater', med: 'Med kit' }[e.what] || (you.slot ? GUNS[you.slot.id].name : '')); sound.play('pop', { gain: 0.6, rate: 1.1 }); } break;
      case 'slash': if (first) { view.swing(); sound.play(S.knife === 'shucker' ? 'swing' : 'rswing', { gain: 0.8 }); } else sound.at('swing', a.x, a.y + 1, a.z, { gain: 0.8, max: 30 }); break;
      case 'stab': if (e.v) { sound.at('stab', e.v.x, e.v.y + 1.1, e.v.z, { gain: 1, max: 40 }); if (first) jolt(0.12); } else if (e.h) { hitSound(e.x, e.y, e.z, e.h.surf); if (e.h.surf !== 6) fx.impact(e.x, e.y, e.z, e.h.nx, e.h.ny, e.h.nz, e.h.surf, 0.6); } break;
      case 'reload': if (first) { if (!GUNS[e.id].single) { const d = GUNS[e.id].reload * TIERS[a.tier].reload; S.rel = [sound.play('magout', { gain: 0.8, delay: d * 0.12 }), sound.play('magin', { gain: 0.9, delay: d * 0.62 }), sound.play('bolt', { gain: 0.6, delay: d * 0.76 })]; } } else sound.at('magin', a.x, a.y + 1, a.z, { gain: 0.6, max: 24 }); break;
      case 'shell': case 'loaded': if (first && a.slot && GUNS[a.slot.id].single) { sound.play('shell', { gain: 0.8 }); if (e.type === 'loaded') sound.play('pump', { gain: 0.6, delay: 0.1 }); } break;
      case 'dry': if (first) sound.play('dry', { gain: 0.7 }); break;
      case 'equip': if (first) { quiet(); view.set(a.gun || S.knife, a.finish, a.tier); sound.play('equip', { gain: 0.8 }); S.kick = 0; } break;
      case 'use': { const [id, rate] = { small: ['patch', 1.6], wrap: ['wrap', 1], med: ['wrap', 1] }[e.id] || ['patch', 1]; if (first) { S.use = [sound.play(id, { gain: 0.9, rate })]; if (e.id === 'med') S.use.push(sound.play('patch', { gain: 0.9, delay: 2.2 })); } else sound.at(id, a.x, a.y + 1, a.z, { gain: 0.7, max: 22, rate }); break; }
      case 'unuse': case 'used': if (first) { hush(); if (e.type === 'used') { sound.play('healed', { gain: 0.7 }); hud.pick(ITEMS[e.id].what); } } break;
      case 'nope': if (first) { const I = ITEMS[e.id]; sound.play('nope', { gain: 0.6 }); hud.toast(e.why === 'room' ? 'No room for a breakwater here' : I ? (I.heal ? 'Your health is full' : 'Your shield is full') : e.why === 'full' ? 'Nothing needs healing' : 'No shields or healing left'); } break;
      case 'toss': if (first) sound.play('toss', { gain: 0.8 }); else sound.at('toss', a.x, a.y + 1, a.z, { gain: 0.6, max: 26 }); break;
      case 'clink': sound.at('clink', e.x, e.y, e.z, { gain: 0.9, max: 40 }); break;
      case 'boom': { const fire = !!GUNS[e.how]; sound.at(fire ? 'blast' : 'boom', e.x, e.y, e.z, { gain: 1.5, ref: 14, max: 190, wet: 0.3 }); if (fire) fx.blast(e.x, e.y, e.z, e.n); else fx.boom(e.x, e.y, e.z); const d = Math.hypot(e.x - cam.position.x, e.y - cam.position.y, e.z - cam.position.z); jolt(sat(1 - d / 32) * 1.2); break; }
      case 'wall': sound.at('wall', e.s.x, e.s.y + 1, e.s.z, { gain: 1, max: 60 }); fx.dust(e.s.x, e.s.y, e.s.z, 0, 2); if (eyes) { S.handT = 0.34; S.handId = 'wall'; } break;
      case 'wallbreak': sound.at('crack', e.s.x, e.s.y + 1, e.s.z, { gain: 1.1, max: 80 }); fx.splinters(e.s.x, e.s.y, e.s.z); break;
      case 'chest': sound.at('chest', e.c.x, e.c.y + 0.5, e.c.z, { gain: 1, max: 40 }); fx.chest(e.c.x, e.c.y, e.c.z); close(a); break;
      case 'take': { const l = e.l, c = l.kind === 'gun' ? new THREE.Color(TIERS[l.tier].hex).toArray() : [0.8, 0.95, 1]; if (Math.abs(l.x - cam.position.x) + Math.abs(l.z - cam.position.z) < 50) fx.pop(l.x, l.y + 0.5, l.z, c); if (me) { sound.play(l.kind === 'gun' ? 'take' : 'pop', { gain: 0.7, rate: l.kind === 'gun' ? 1 : 0.95 + Math.random() * 0.2 }); hud.pick(l.kind === 'gun' ? `${TIERS[l.tier].name} ${GUNS[l.gun].name}` : l.kind === 'ammo' ? `${l.n} ${{ light: 'light rounds', heavy: 'heavy rounds', shells: 'shells', bolts: 'bolts', torps: l.n > 1 ? 'torpedoes' : 'torpedo' }[l.ammo]}` : `${l.n > 1 ? `${l.n} × ` : ''}${ITEMS[l.kind].name}`); } break; }
      case 'tide': if (!you || mode === 'won') break; if (e.mode === 'close') { sound.play('horn', { gain: 0.8, wet: 0.5 }); hud.shout('The sea is coming', 'Follow the yellow mark on the compass', 3.6); } else if (e.mode === 'hold') sound.play('bell', { gain: 0.5, wet: 0.4 }); break;
    }
  }
  const cut = (list) => { for (const s of list || []) try { s?.s.stop(); } catch { /* already over */ } }, quiet = () => { cut(S.rel); S.rel = null; }, hush = () => { cut(S.use); S.use = null; };
  const hitSound = (x, y, z, surf) => sound.at(surf === 2 ? 'imetal' : surf === 3 || surf === 7 ? 'iwood' : surf === 6 ? 'water1' : surf === 1 ? 'irock' : 'isand', x, y, z, { gain: 0.8, ref: 5, max: 45, rate: 0.9 + Math.random() * 0.25 });
  function shot(e, first, eyes) {
    const { a, id, hits } = e, gd = GUNS[id], A = a.aim || a, m = eyes ? view.muzzle : first && rig.body ? divers.muzzle : gunOf(a), mx = m.x, my = m.y, mz = m.z, d = Math.hypot(mx - cam.position.x, my - cam.position.y, mz - cam.position.z), tube = !!gd.swim, big = tube || id === 'grouper' || id === 'longfin'; D3.set(-Math.sin(A.yaw) * Math.cos(A.pitch), Math.sin(A.pitch), -Math.cos(A.yaw) * Math.cos(A.pitch));
    if (first) { view.fire(id); sound.play(id, { gain: 0.9, wet: 0.2, rate: 0.97 + Math.random() * 0.06 }); if (id === 'grouper') sound.play('pump', { gain: 0.6, delay: 0.26 }); if (id === 'longfin') sound.play('bolt', { gain: 0.7, delay: 0.42 }); jolt((tube ? 0.34 : big ? 0.22 : 0.05) * (eyes ? 1 : 0.6)); }
    if (eyes) { fx.flash(mx + D3.x * 1.1, my + D3.y * 1.1 + 0.12, mz + D3.z * 1.1, big ? 15 : 8, big ? 0.09 : 0.06); fx.smoke(mx, my, mz, D3.x, D3.y, D3.z, big ? 0.9 : 0.45); const j = view.eject; if (tube) fx.smoke(j.x, j.y, j.z, -D3.x * 1.6, -D3.y, -D3.z * 1.6, 2.2); else if (id !== 'longfin') fx.casing(j.x, j.y, j.z, Math.cos(a.yaw), -Math.sin(a.yaw), a.vx, a.vz, a.y, big); }
    else { if (!first) sound.shotAt(id, mx, my, mz, d); else if (!tube && id !== 'longfin') fx.casing(mx - D3.x * 0.6, my - D3.y * 0.6, mz - D3.z * 0.6, Math.cos(a.yaw), -Math.sin(a.yaw), a.vx, a.vz, a.y, big); if (d < 140) fx.muzzle(mx, my, mz, D3.x, D3.y, D3.z, big); if (d < 26 && !fx.lt) fx.flash(mx, my, mz, 14, 0.05); if (!first && you?.alive && a.crew !== you.crew && d < 95) hud.heard(a); }
    hits.forEach((h, i) => {
      if (i < 4 || hits.length === 1) fx.tracer(mx, my, mz, h.x, h.y, h.z, eyes, e.tier === 3); const q = h.h; if (q && q.what !== 'actor') { const n = Math.hypot(h.x - cam.position.x, h.z - cam.position.z); if (n < 90) fx.impact(h.x, h.y, h.z, q.nx, q.ny, q.nz, q.surf, id === 'longfin' ? 1.6 : 1); if (i === 0 && n < 45) hitSound(h.x, h.y, h.z, q.surf); }
      if (i === 0 && !first && you?.alive && mode === 'play') { const ex = cam.position.x - mx, ey = cam.position.y - my, ez = cam.position.z - mz, k = ex * D3.x + ey * D3.y + ez * D3.z, len = Math.hypot(h.x - mx, h.y - my, h.z - mz); if (k > 4 && k < len + 1) { const mi = Math.hypot(ex - D3.x * k, ey - D3.y * k, ez - D3.z * k); if (mi < 2.4 && q?.a !== you) sound.play('whizz', { gain: 0.5 * (1 - mi / 2.6), rate: 0.9 + Math.random() * 0.3 }); } }
    });
  }
  const voice = (a, words, last) => { S.line = { say: `${a.name}: \u201c${words}\u201d`, last, t: Math.max(0, hud.sayT) }; };   // what somebody says, as soon as the big words are off the screen
  function hurt(e) {
    const { v, by } = e, flat = v.state === 'felled' && v.fellT < g.t; if (v === you) { sober(); const hard = set.v.hits, sea = e.how === 'sea'; S.hurt = Math.min(1, S.hurt + (0.25 + e.d / 60) * (hard ? 1 : 0.4)); if (!sea) { if (hard && (e.broke || e.d >= 34)) hud.crunch(e.broke); jolt(hard ? 0.2 + e.d / 110 : 0.16 + e.d / 160); sound.play(e.broke ? 'suit' : 'hurt', { gain: 0.9 }); } else sound.play('cold', { gain: 0.7 }); if (by && by !== you) hud.sting(by.x, by.z); if (e.broke && mode === 'play' && up(you)) hud.toast('Shield broken'); return; }
    if (e.how !== 'sea' && e.x !== undefined) fx.puncture(e.x, e.y, e.z, by ? (v.x - by.x) / 10 : 0, by ? (v.z - by.z) / 10 : 0, e.suit > 0, e.head, e.d); if (e.broke) fx.suitBreak(v.x, v.y + 1.1, v.z); if (by === you && you) { hud.number(e); hud.mark(flat ? '' : v.hp <= 0.5 ? 'kill' : e.head ? 'head' : e.suit > 0 ? 'suit' : ''); sound.play(e.head && e.how !== 'knife' ? 'head' : 'hit', { gain: 0.7, wet: 0, rate: e.suit > 0 ? 1.12 : 1 }); if (v === g.boss) mind.boss(); if (e.broke) sound.play('suit', { gain: 0.6 }); }
  }
  function down(e) {
    const { v, by } = e, boss = v === g.boss; hud.down(v, by, e.how); fx.reel(v.x, v.y, v.z); if (boss && by) { fx.blast(v.x, v.y + 1.1, v.z); sound.at('blast', v.x, v.y + 1, v.z, { gain: 1.2, ref: 14, max: 190, wet: 0.3 }); } sound.at('winch', v.x, v.y + 1, v.z, { gain: 0.9, ref: 8, max: 80 }); sound.at('reel', v.x, v.y + 1, v.z, { gain: 1, ref: 8, max: 60 });
    if (v === you) { sober(); S.how = e.how; S.by = by; mode = 'out'; S.outT = 0; S.done = false; quiet(); watch = null; S.land = { t: 0, p: cam.position.clone(), q: cam.quaternion.clone(), f: cam.fov }; view.root.visible = false; S.card = ''; sound.setMusic('none'); if (e.back) hud.shout('Reeled in', [lives(), 'Back in a moment'].filter(Boolean).join('. '), 2.7); show(); }
    else if (by === you && you) { sound.play('kill', { gain: 0.8 }); if (!boss) { if (v.lines?.lost) voice(v, v.lines.lost, 2.8); else hud.toast(`You reeled in ${v.name}`); } } else if (g.crews && you && v.crew === you.crew) { sound.play('bell', { gain: 0.6, rate: 0.6, wet: 0.4 }); if (you.alive) hud.toast(`${v.name} has been reeled in`, 2.4); if (mode === 'out') show(); } if (by) close(by); if (g.lasting && you?.alive && !g.over && (g.crews ? g.left === 2 : g.alive <= 5)) mind.few(); if (g.lasting && !g.crews && you?.alive && g.alive <= 5 && g.alive > 1 && mode === 'play') { sound.setMusic('final'); if (g.alive === 5 || g.alive === 3 || g.alive === 2) hud.shout(g.alive === 2 ? 'One rival left' : `${g.alive} left`, '', 2.4); }
    if (boss && you?.alive && mode === 'play' && !g.over) { if (by === you) { sound.play('chest', { gain: 0.9, wet: 0.3 }); hud.shout('Boss beaten', v.lines?.lost ? `\u201c${v.lines.lost}\u201d Everything it had is yours to take.` : `Everything ${v.name} had is lying there. Take it!`, v.lines?.lost ? 4.6 : 3.6); } else hud.toast(by ? `${by.name} beat ${v.name}` : `The sea took ${v.name}, guns and all`, 3); }
  }
  // Somebody is one short of winning.
  function close(a) { const { R } = g; if (!you || !a || g.over || (R.goal !== 'reels' && R.goal !== 'chests') || g.score(a) !== R.n - 1 || S.near1[a.crew]) return; S.near1[a.crew] = true; sound.setMusic('final'); if (a.crew === you.crew) hud.shout('One more', 'And you have won', 2.6); else hud.toast(`${g.crews ? `${CREW.names[a.crew]} crew` : a.name} needs only one more`, 3.2); }
  // On your way down again, in a mode where you have more than one life.
  function again() { S.blink = 1; mode = 'drop'; watch = null; you.pitch = 0; Object.assign(S, { land: null, dropPitch: -0.95, kick: 0, rec: 0, hurt: 0, quick: null, big: false, card: '', done: false, line: null }); S.c.set(you.x + Math.sin(you.yaw) * 9, you.y + 9, you.z + Math.cos(you.yaw) * 9); sound.setMusic('calm'); hud.shout('Down you go', lives(), 2); show(); }
  // It is over, you are still in it, and somebody else has won.
  function lost(w) {
    const flying = mode === 'drop'; sober(); wheel.close(); quiet(); hush(); S.lost = ended(w); S.by = null; S.how = ''; mode = 'out'; S.outT = 0; S.done = false; S.card = ''; watch = w; S.cut = true; you.back = 0; Object.assign(you.in, { mx: 0, mz: 0, fire: false, press: false, sprint: false, crouch: false }); S.land = { t: 0, p: cam.position.clone(), q: cam.quaternion.clone(), f: cam.fov }; view.root.visible = false; if (flying || !you.alive) { S.blink = 1; S.outT = 3; S.done = true; finish(false); card('end'); } sound.setMusic('none'); hud.shout(S.lost, '', 3.4); show();
  }
  // ---- with a crew: down, helped up, and crews leaving the match ----
  function fell(e) {
    const { v, by } = e, ours = !!you && v.crew === you.crew; sound.at('thud', v.x, v.y, v.z, { gain: 1, max: 50 }); fx.dust(v.x, v.y, v.z, v.surf || 0, 1.4); if (ours) sound.play('bell', { gain: v === you ? 0.8 : 0.6, rate: 0.75, wet: 0.4 });
    if (v === you) { sober(); wheel.close(); quiet(); S.quick = null; S.kick = S.rec = 0; jolt(0.6); hud.shout('You are down', 'Crawl to cover. Your crew can help you up.', 3.4); return; }
    if (ours && you.alive && !S.tip && up(you)) { S.tip = true; hud.shout(`${v.name} is down`, { touch: 'Go to them and tap Help', pad: 'Go to them and press X' }[input.kind] || 'Go to them and press E', 3.4); } else if (ours) hud.toast(`${v.name} is down`, 2.4); else if (by === you && you) { sound.play('kill', { gain: 0.6, rate: 0.85 }); hud.toast(`${v.name} is down`); }
  }
  function helped({ a, v }) {
    fx.pop(v.x, v.y + 0.9, v.z, [0.8, 0.95, 1]); if (v === you) { view.set(you.gun || S.knife, you.finish, you.tier); sound.play('healed', { gain: 0.8 }); hud.toast(`${a.name} helped you up`, 2.6); } else if (a === you && you) { hush(); sound.play('healed', { gain: 0.8 }); hud.toast(`You helped ${v.name} up`, 2.4); } else if (you && v.crew === you.crew) sound.at('healed', v.x, v.y + 1, v.z, { gain: 0.6, max: 40 });
  }
  function gone(e) { // a whole crew is out of the match
    if (!you) return; if (e.crew === you.crew) { if (mode === 'out' && S.done && !S.told) { finish(false); card('end'); } return; } if (!you.still || g.left < 2) return; if (g.left === 2) sound.setMusic(you.alive ? 'final' : 'none'); hud.shout(g.left === 2 ? 'One rival crew left' : `${g.left} crews left`, '', 2.4);
  }
  // If you were reeled in and your crew won it for you, one of them has the picture.
  function win() {
    const star = (S.star = you.alive ? you : pals()[0] || you), blink = mode === 'out'; if (blink) S.blink = 1; sober(); mode = 'won'; S.wonT = 0; S.conf = 0; S.done = false; quiet(); view.root.visible = false; hud.reset(g, S.knife); S.land = { t: +blink, p: cam.position.clone(), q: cam.quaternion.clone(), f: cam.fov }; S.face = star.yaw = facing(star); sound.setMusic('none'); finish(true); star.cur = 0; star.use = null; star.useT = 0; for (const m of g.actors) m.knife = ''; if (g.crews) gather(star); $('won').firstElementChild.textContent = hurrah(); show();
  }
  // The others come and stand on either side, wherever there is room.
  function gather(star) {
    const c = Math.cos(star.yaw), s = Math.sin(star.yaw), room = [[1.15, 0.4], [-1.15, 0.4], [0.6, 1.3], [-0.6, 1.3], [2, 0.9], [-2, 0.9]].map(([r, b]) => { const x = star.x + c * r + s * b, z = star.z - s * r + c * b; return [x, g.floorAt(x, z, star.y + 0.9), z]; }).filter(([x, y, z]) => Math.abs(y - star.y) < 0.6 && g.fits(x, y, z, STAND));
    for (const m of [you, ...pals()]) { if (m === star || !m.alive) continue; Object.assign(m, { cur: 0, use: null, useT: 0, mantle: null, slideT: 0 }); const at = room.shift(); if (at) Object.assign(m, { x: at[0], y: at[1], z: at[2], vx: 0, vy: 0, vz: 0, yaw: star.yaw, pitch: 0 }); }
  }
  const onward = () => { if (mode === 'won' && S.wonT > 1.8 && !S.done) { S.done = true; swap(S.fun ? laurels : gifts.reveal); } }, laurels = () => { mode = 'out'; S.outT = 9; watch = S.star; S.cut = true; S.card = 'end'; sound.setMusic('none'); sum(); score(); show(); };   // a win just for fun: no prize to choose, but a score card window.addEventListener('pointerdown', onward); window.addEventListener('keydown', onward);

  // ---- your hands on the controls -----------------------------------------------------------------------
  function interact() { if (!offer) return false; if (offer.type === 'mate') g.help(you, offer.o); else if (offer.type === 'chest') g.open(you, offer.o); else g.take(you, offer.o, true); return true; }
  // Show your crew where to go, or who to go for: whatever is under the crosshair.
  function point() {
    if (!g.crews || !pals().length || t - (S.pointT || -9) < 0.35) return; S.pointT = t; const y = eyeOf(you), A = you.aim || you, c = Math.cos(A.pitch), dx = -Math.sin(A.yaw) * c, dy = Math.sin(A.pitch), dz = -Math.cos(A.yaw) * c; let who = null, near = 0.06;
    for (const a of g.actors) { if (a.crew === you.crew || !a.alive || a.state !== 'live') continue; const ex = a.x - you.x, ey = a.y + a.h * 0.6 - y, ez = a.z - you.z, d = Math.hypot(ex, ey, ez), q = Math.acos(clamp((ex * dx + ey * dy + ez * dz) / d, -1, 1)) - 0.4 / d; if (d < 120 && q < near && g.sight(you.x, y, you.z, a.x, a.y + a.h * 0.72, a.z)) { near = q; who = a; } }
    if (who) { g.mark(you, who.x, who.y, who.z, who); return; } const h = g.trace(you.x, y, you.z, dx, dy, dz, 160, you, false), i = h ? nav.nearest(you.x + dx * h.t, y + dy * h.t, you.z + dz * h.t, 5) : -1; if (i < 0) hud.toast('Point at the ground or at a rival'); else g.mark(you, nav.x[i], nav.y[i], nav.z[i]);
  }
  function cycle(d) { const L = BAG.order.filter((n) => !n || you.bag[n]?.kind === 'gun'), i = L.indexOf(you.cur); g.select(you, L[(i + d + L.length) % L.length]); }
  const throwOne = () => { if (!g.toss(you) && !you.has('charge')) hud.toast('No depth charges'); }, putUp = () => { if (!g.build(you) && !you.has('wall')) hud.toast('No breakwaters left'); };
  // Reach into the bag: hold a weapon, use anything else. The knife, when you already have it out: change to the next one you own.
  function reach(n) {
    const s = you.bag[n]; S.quick = null; if (!n) { if (you.cur) g.select(you, 0); else otherKnife(); } else if (s?.kind === 'gun') g.select(you, n); else if (s?.kind === 'charge') throwOne(); else if (s?.kind === 'wall') putUp(); else if (s) g.heal(you, s.kind);
  }
  function otherKnife() { const L = locker.knives; if (L.length < 2) { view.inspect(); return; } blade(L[(L.indexOf(S.knife) + 1) % L.length]); locker.carry(S.knife); view.set(S.knife); you.equipT = 0.32; sound.play('equip', { gain: 0.8 }); hud.toast(PRIZE[S.knife]?.name || KNIFE.name); }
  // First person, or third: at any time in a dive.
  function turn() { set.set('view', third() ? 'first' : 'third'); changed('view'); set.set('turns', 9); hud.toast(third() ? 'Third person' : 'First person', 1.2); }
  // ---- emotes: you turn to the camera and go on until you do something else, and meanwhile you can look at it from all round ----
  const wheel = wheelView({ locker, thumbs, keyFor, click, done: (p) => dance(p) }), IDLE = ['emote', 'map', 'view', 'pause', 'point'];   // IDLE: what you can do without stopping
  function dance(p) {
    if (mode === 'title') { sound.dance(lobby.dance(p)); return; } const a = you; if (mode !== 'play' || !up(a)) return; if (!a.ground || a.mantle || a.slideT > 0 || a.use) { hud.toast('Not just now', 1.2); return; }
    S.act = { face: S.act ? S.act.face : a.yaw, to: a.yaw + Math.PI - 0.4, held: true }; Object.assign(a, { cheer: 1, move: PRIZE[p].finish, moveT: 0 }); document.body.classList.add('acting'); sound.dance(PRIZE[p].finish); if (set.v.waves < 9) set.set('waves', 9);
  }
  function sober() { if (!S.act) return; S.act = null; if (you) Object.assign(you, { cheer: 0, move: locker.move, moveT: 0 }); document.body.classList.remove('acting'); sound.dance(''); }
  // While the wheel is open it has the mouse, the right stick and the buttons, and it keeps the buttons until you let go of them. Your legs stay yours.
  function party(o) {
    const pad = input.kind === 'pad', low = pad && o.crouch, had = S.had || {}; S.had = { ads: o.ads, low }; if (wheel.on) { S.mute = true; wheel.aim(o.lx, o.ly); o.lx = o.ly = 0; o.taps = o.taps.filter((k) => !wheel.key(k)); if (wheel.on && o.press) wheel.take(); else if (wheel.on && ((o.ads && !had.ads) || (low && !had.low))) wheel.close(); }
    if (S.mute) { S.mute = wheel.on || o.fire || o.ads || o.jump || low; o.fire = o.press = o.ads = o.jump = false; if (low) o.crouch = false; }
    if (S.act) { const go = hyp(o.x, o.y) > 0.3; if (!go) S.act.held = false; if ((go && !S.act.held) || o.crouch || o.fire || o.press || o.ads || !you.ground || o.taps.some((k) => !IDLE.includes(k))) sober(); else o.x = o.y = 0; }
  }
  function control(dt, o) {
    if (mode === 'play' && up(you)) party(o); const a = you, i = a.in, v = set.v, zoom = Math.tan((cam.fov * Math.PI) / 360) / Math.tan((S.base * Math.PI) / 360), slow = assist(dt, o); let sx = o.lx * v.sens * zoom * slow, sy = o.ly * v.sens * zoom * slow * (v.invert ? -1 : 1); a.yaw -= sx; if (mode === 'drop') S.dropPitch = clamp(S.dropPitch - sy, -1.45, -0.3); else a.pitch = clamp(a.pitch - sy, -1.5, 1.5); if (S.rec > 0 && sy > 0) S.rec = Math.max(0, S.rec - sy);
    const c = Math.cos(a.yaw), s = Math.sin(a.yaw); i.mx = o.x * c - o.y * s; i.mz = -o.x * s - o.y * c; i.sprint = (o.sprint || (v.sprint && o.y > 0.5)) && (mode === 'drop' || o.y > 0.3); i.crouch = o.crouch; i.hold = o.jump; S.lx = sx; S.ly = sy;
    if (mode === 'drop') { for (const t of o.taps) { if (t === 'pause') pause(); if (t === 'map') S.big = !S.big; } i.fire = i.press = i.ads = false; return; }
    if (a.state === 'felled') { for (const t of o.taps) { if (t === 'pause') pause(); if (t === 'map') S.big = !S.big; if (t === 'point' || t === 'padl') point(); if (t === 'view') turn(); } i.fire = i.press = i.ads = false; S.quick = null; return; }   // on the ground you can look, crawl and point
    i.ads = o.ads; i.fire = o.fire; if (o.press) i.press = true; if (input.kind === 'touch' && v.autofire && S.foe && !S.act && !wheel.on && !a.use?.mate && a.slot && a.cool <= 0 && !a.reloadT) { i.fire = true; i.press = true; }
    for (const t of o.taps) switch (t) { case 'jump': i.jump = true; break; case 'reload': i.reload = true; break; case 'act': interact(); break; case 'padx': if (!interact()) i.reload = true; break; case 'heal': g.heal(a); break; case 'charge': throwOne(); break; case 'wall': putUp(); break; case 'knife': if (a.cur) { S.quick = { back: a.cur, t: 0 }; g.select(a, 0); a.equipT = 0.1; } else i.press = true; break; case 'inspect': view.inspect(); break; case 'view': turn(); break; case 'emote': if (input.t.ads) { input.t.ads = false; document.querySelector('#pad .ads').classList.remove('on'); } wheel.open(); break; case 'map': S.big = !S.big; break; case 'pause': pause(); break; case 'next': cycle(1); break; case 'prev': cycle(-1); break; case 'point': point(); break; case 'padl': if (g.crews) point(); else cycle(-1); break; default: if (t[0] === 's') reach(+t[1]); }
    if (S.quick) { const q = S.quick; q.t += dt; if (a.cur !== 0) S.quick = null; else if (q.t > 0.1 && !q.hit) { q.hit = true; a.equipT = 0; g.slash(a); } else if (q.t > 0.52) { S.quick = null; if (!o.fire) g.select(a, q.back); } }
  }
  // Thumbs and sticks get a gentle hand near a target.
  function assist(dt, o) {
    if (input.kind === 'mouse' || mode !== 'play' || !you.slot || S.act || wheel.on) return 1; const y = eyeOf(you), O = rig.out ? rig.at : { x: you.x, y, z: you.z }; let best = null, bd = 0.075; for (const a of g.actors) { if (a.crew === you.crew || !a.alive || a.state !== 'live') continue; const dx = a.x - you.x, dz = a.z - you.z, d = hyp(dx, dz); if (d > 80 || d < 1) continue; const ex = a.x - O.x, ez = a.z - O.z, ya = angDiff(you.yaw, Math.atan2(-ex, -ez)), pa = Math.atan2(a.y + a.h * 0.72 - O.y, hyp(ex, ez)) - you.pitch, q = Math.hypot(ya, pa); if (q < bd + 0.35 / d && g.sight(you.x, y, you.z, a.x, a.y + a.h * 0.72, a.z)) { bd = q; best = { ya, pa }; } } if (!best) return 1; if (Math.abs(o.lx) + Math.abs(o.ly) > 0.0004 || hyp(o.x, o.y) > 0.2) { const k = 1 - Math.exp(-dt * (you.ads > 0.5 ? 5 : 3)); you.yaw += best.ya * k; you.pitch += best.pa * k * 0.7; } return 0.58;
  }

  // ---- the camera ---------------------------------------------------------------------------------------------
  const A3 = new V3(), B3 = new V3(), QA = new THREE.Quaternion(), EU = new THREE.Euler(0, 0, 0, 'YXZ'), M4 = new THREE.Matrix4(), UP = new V3(0, 1, 0);
  const lookAt = (p, at) => QA.setFromRotationMatrix(M4.lookAt(p, at, UP));
  const clear = (from, to, pad = 0.35) => { D3.subVectors(to, from); const d = D3.length(); D3.divideScalar(d || 1); const h = g.trace(from.x, from.y, from.z, D3.x, D3.y, D3.z, d + pad, null, false); if (h) to.copy(from).addScaledVector(D3, Math.max(0.4, h.t - pad)); const y = T.height(to.x, to.z) + 0.4; if (to.y < y) to.y = y; return to; };
  // In third person, from your eyes to over your shoulder. A gun with a scope still goes up to your eye.
  const EYE = new V3(), seat = (dt) => { if (dt) EYE.copy(cam.position); const gd = you.slot && GUNS[you.slot.id]; cam.position.copy(rig.step(g, you, EYE, dt, !!S.act || (third() && !(gd?.scope && you.ads > 0.12)), !!S.act)); rig.bells(g.actors, EYE); };
  // The part of the screen that the lobby leaves free for you, measured again whenever the screen changes.
  const gap = () => { if (S.mid && S.mid.a === cam.aspect && S.mid.h0 === innerHeight) return S.mid; const e = document.querySelector('.mid'), q = e.getBoundingClientRect(), y = q.top + $('title').scrollTop, foot = $('title').scrollTop - 10 + Math.min(q.bottom, ...[$('to-wheel'), document.querySelector('#prizes .wait')].map((b) => b?.getBoundingClientRect()).filter((b) => b?.width && b.top > q.top && b.left < q.right && b.right > q.left).map((b) => b.top)); return (S.mid = { a: cam.aspect, x: (q.left + q.width / 2) / innerWidth, w: q.width / innerWidth, y: (y + foot) / 2 / innerHeight, h: Math.max(0.2, (foot - y) / innerHeight), h0: innerHeight }); };
  const slowmo = () => (mode === 'won' ? lerp(0.22, 1, smooth(0.9, 2.2, S.wonT)) : 1);   // the moment you win
  const mark = landing(scene); let calm = false; try { calm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { /* no preference known */ }
  // Once around the winner, k seconds in, for the picture of the win: what it looks at in B3, and from where in A3.
  const around = (w, face, k) => { const an = face + Math.PI + 0.55 - k * 0.24, z = !g.crews && personOf(w.skin)?.small ? 0.7 : 1, R = lerp(3.1, 4.6, sat(k / 6)) * (cam.aspect < 1.1 ? 1.35 : 1) * (g.crews ? 1.22 : 1) * z; B3.set(w.x, w.y + 1.32 * z, w.z); A3.set(w.x + Math.sin(an) * R, w.y + (1.0 + k * 0.10) * z, w.z + Math.cos(an) * R); S.room = 1 / R; clear(E3.copy(B3), A3); S.room *= A3.distanceTo(B3); return z; };
  // Which way to face for it: the way you already do, if there is room, or else a little to one side, or the other.
  const facing = (w) => { let best = 0, most = -1; for (const o of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]) { let m = 1; for (const k of [0.4, 1.4, 2.6, 4, 5.5]) { around(w, w.yaw + o, k); m = Math.min(m, S.room); } if (m > most + 0.02) { most = m; best = o; } if (m > 0.97) break; } return w.yaw + best; };
  function camera(dt) {
    const port = cam.aspect < 1.1; S.base = Math.max((360 / Math.PI) * Math.atan(Math.tan((set.v.fov * Math.PI) / 360) / (16 / 9)), Math.min(98, (360 / Math.PI) * Math.atan(Math.tan((58 * Math.PI) / 360) / cam.aspect))); if (rig.out && mode === 'play' && !port) S.base = lerp(S.base, (360 / Math.PI) * Math.atan(Math.tan((S.base * Math.PI) / 360) * 0.86), easeInOut(rig.out)); let fov = S.base; mark.visible = false;
    if (mode === 'title') {
      const v = lobby.camera(cam, gap()); fov = v.fov; S.side = v.side; S.high = v.high;
    } else if (mode === 'drop') {
      const b = you.bell, n = b.node >= 0 ? b.node : 0, gy = nav.y[n], alt = b.y - gy, k = sat(alt / 40), p = lerp(-0.42, S.dropPitch, k), c = Math.cos(p), dist = lerp(8.5, 11, k); B3.set(b.x, b.y + 2.2, b.z); A3.set(b.x + Math.sin(you.yaw) * c * dist, b.y + 2.6 - Math.sin(p) * dist, b.z + Math.cos(you.yaw) * c * dist); if (alt < 40) clear(B3, A3); S.c.x = damp(S.c.x, A3.x, 9, dt); S.c.z = damp(S.c.z, A3.z, 9, dt); S.c.y = A3.y; cam.position.copy(S.c); EU.set(p, you.yaw, 0); cam.quaternion.setFromEuler(EU); fov = S.base + 6; mark.visible = true; mark.position.set(nav.x[n], gy + 0.06, nav.z[n]); mark.userData.k.value = sat(alt / 14); S.alt = alt;
    } else if (mode === 'play') {
      const a = you, gd = a.slot && GUNS[a.slot.id], run = a.ground && a.slideT <= 0 && !a.mantle ? hyp(a.vx, a.vz) : 0;
      // Recoil climbs fast and settles part of the way back.
      S.kick += a.kick; a.kick = 0; const up = S.kick * (1 - Math.exp(-dt * 26)); S.kick -= up; a.pitch = Math.min(1.5, a.pitch + (up * Math.PI) / 180); S.rec += (up * Math.PI) / 180 * 0.62; const sd = a.kickX * (1 - Math.exp(-dt * 26)); a.kickX -= sd; a.yaw += (sd * Math.PI) / 180; if (a.shotT > 0.09 && S.rec > 0) { const d = S.rec * (1 - Math.exp(-dt * 8)); S.rec -= d; a.pitch -= d; }
      S.bob += dt * run * 1.55; const w = set.v.sway ? sat(run / 7) * (1 - a.ads * 0.85) : 0; cam.position.set(a.x, eyeOf(a) - (a.lift || 0) + Math.abs(Math.cos(S.bob)) * 0.035 * w - 0.02 * w, a.z); S.tilt = damp(S.tilt || 0, (a.slideT > 0 ? 0.05 : 0) * (set.v.sway ? 1 : 0), 8, dt); const h = S.shake * S.shake, q = t * 34; seat(dt); const near = 1 - rig.out; EU.set(a.pitch + Math.sin(q * 1.1) * h * 0.022 + (view.land.x || 0) * 0.25 * near, a.yaw + Math.sin(q * 0.83 + 2) * h * 0.02, (Math.sin(S.bob) * 0.0035 * w + S.tilt) * near + Math.sin(q * 0.71) * h * 0.03); cam.quaternion.setFromEuler(EU);
      const e = easeInOut(a.ads); fov = lerp(S.base + (a.running ? 5 : 0) + (a.slideT > 0 ? 7 : 0), (360 / Math.PI) * Math.atan(Math.tan((S.base * Math.PI) / 360) / (gd ? gd.zoom : 1)), e); const L = S.land; if (L) { L.t += dt / 0.85; const k = easeInOut(sat(L.t)); A3.copy(cam.position); QA.copy(cam.quaternion); cam.position.lerpVectors(L.p, A3, k); cam.quaternion.copy(L.q).slerp(QA, k); if (L.t >= 1) S.land = null; } S.fov = a.ads > 0 ? fov : damp(S.fov, fov, 9, dt); fov = S.fov;
    } else if (mode === 'out' && S.won) {   // a win just for fun: the score card is up, and the camera stays with whoever has won
      const k = (S.wonT += dt), w = S.star, n = Math.min(k, 6), z = around(w, S.face + n * 0.24 + Math.sin(k * 0.22) * 0.4, n); B3.y += 0.25 * z; cam.position.copy(A3); cam.quaternion.copy(lookAt(A3, B3)); fov = port ? 62 : 50; w.cheer = 1; if (w === you) you.moveT += dt;
    } else if (mode === 'out') {
      S.outT += dt; const L = S.land, k = S.outT; if (k < 3 || coming()) { A3.set(you.x + Math.sin(you.yaw) * 3.4, you.y + 3 + k * 1.5, you.z + Math.cos(you.yaw) * 3.4); B3.set(you.x, you.y + 1, you.z); clear(B3.clone(), A3); const q = easeOut(sat(k / 0.9)); cam.position.lerpVectors(L.p, A3, q); cam.quaternion.copy(L.q).slerp(lookAt(cam.position, B3), sat(k / 0.8)); if (k > 1.5 && !S.done && !waiting() && !coming()) { S.done = true; finish(false); card('end'); } } else { if (!S.done) { S.done = true; if (waiting()) { score(); sum(); card('watching'); } else { finish(false); card('end'); } } follow(dt, k < 3.05); } fov = lerp(S.base, 58, sat(k));
    } else if (mode === 'won') {
      S.wonT += dt; const k = S.wonT, L = S.land, w = S.star, z = around(w, S.face, k); B3.y += 0.25 * z; const q = L.t || easeInOut(sat(k / 1.1)); cam.position.lerpVectors(L.p, A3, q); cam.quaternion.copy(L.q).slerp(lookAt(A3, B3), q); fov = lerp(L.f, port ? 62 : 50, q); w.cheer = 1; if (w === you && k > 0.6) you.moveT += dt * slowmo();
    }
    // While the score card is up, keep whoever you are watching clear of it: beside it, or above it on an upright screen.
    const lid = mode === 'out' && S.card === 'end', wide = cam.aspect > 1.2; if (mode !== 'title') { S.side = damp(S.side || 0, lid && wide ? 0.2 : 0, 4, dt); S.high = damp(S.high || 0, lid && !wide ? 0.24 : 0, 4, dt); } if (Math.abs(S.side) + Math.abs(S.high) > 0.002) cam.setViewOffset(cam.aspect, 1, -S.side * cam.aspect, S.high, cam.aspect, 1); else if (cam.view?.enabled) cam.clearViewOffset();
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); S.shake = Math.max(0, S.shake - dt * 2.6);
  }
  // Watching the rest: over the shoulder of whoever is still in it.
  function follow(dt, snap) {
    if (!watch || (!watch.alive && watch.reelT > 1.4)) { const n = (watch ? watch.lastBy : S.by) || null; watch = waiting() ? pals().find(up) || pals()[0] || watch : n?.alive && !n.you ? n : g.actors.filter((a) => a.alive && a.state === 'live')[0] || watch; S.wy = watch?.yaw || 0; snap = true; } if (S.cut) { S.cut = false; S.wy = watch.yaw; snap = true; } const w = watch; if (!w) return; if (S.who !== w) { S.who = w; $('w-who').textContent = w.name; } S.wy = g.over ? S.wy + dt * (S.tight ? 1.4 : 0.3) : dampAng(S.wy, w.yaw, 2.2, dt); B3.set(w.x, w.y + 1.6, w.z);
    // With a rock or a bell in the way, start from whichever side has the most room, and go past it faster.
    const stand = (q) => { A3.set(w.x + Math.sin(q) * 4.6 + Math.cos(q) * 0.9, w.y + 2.7, w.z + Math.cos(q) * 4.6 - Math.sin(q) * 0.9); clear(E3.copy(B3), A3); return A3.distanceTo(B3); }; let far = stand(S.wy); if (snap && far < 3.4) { const q0 = S.wy; for (const o of [0.7, -0.7, 1.4, -1.4, 2.2, -2.2, 3.1]) { const d = stand(q0 + o); if (d > far + 0.2) { far = d; S.wy = q0 + o; } } stand(S.wy); } S.tight = far < 2.2; S.wp = snap || !S.wp ? A3.clone() : S.wp.lerp(A3, 1 - Math.exp(-7 * dt)); S.wa = snap || !S.wa ? B3.clone() : S.wa.lerp(B3, 1 - Math.exp(-10 * dt)); cam.position.copy(S.wp); B3.copy(S.wa); B3.x -= Math.sin(S.wy) * 6; B3.z -= Math.cos(S.wy) * 6; cam.quaternion.copy(lookAt(S.wp, B3));
  }

  // ---- every frame ---------------------------------------------------------------------------------------------------------
  const base = { ads: 0, speed: 0, ground: true, sprint: false, crouch: false, slide: false, vy: 0, dx: 0, dy: 0, reload: 0, equip: 1, use: null, throwT: 0, throwId: 'charge', empty: false, hide: false, scoped: false };
  function hands(dt) {
    const a = you, w = a.slot, gd = w && GUNS[w.id], scoped = !!gd?.scope && a.ads > 0.82 && rig.out < 0.2; S.handT -= dt; S.scoped = scoped; view.update(dt, Object.assign(base, { ads: easeInOut(a.ads), speed: hyp(a.vx, a.vz), ground: a.ground && !a.mantle, sprint: a.running, crouch: a.crouch, slide: a.slideT > 0, vy: a.vy, dx: S.lx || 0, dy: S.ly || 0, reload: a.reloadT > 0 && gd ? a.reloadT / (gd.reload * TIERS[w.tier].reload) : 0, equip: 1 - sat(a.equipT / 0.32), use: a.use, throwT: Math.max(a.throwT - 0.16, S.handT, 0), throwId: S.handT > 0 ? S.handId : 'charge', empty: !!w && w.mag === 0, hide: scoped || rig.out > 0.12 || (S.land && S.land.t < 0.72) || mode !== 'play' || a.state === 'felled', scoped, blade: rig.body ? divers.blade : null })); if (a.mantle) view.land.v -= dt * 1.2;
  }
  function world(dt) { // one step of the match and everything it stirs up
    for (const a of g.actors) a.floorAt = (x, z) => g.floorAt(x, z, a.y + 0.6); let left = dt; while (left > 1e-5) { const h = Math.min(left, 1 / 45); g.step(h); left -= h; for (const e of g.events.splice(0)) happen(e); if (mode === 'title') { g.tide.r = 104; g.tide.x = g.tide.z = 0; g.tide.left = 99; g.tide.mode = 'hold'; } }
    if (you && (mode === 'play' || mode === 'drop' || mode === 'out')) check(); if (you && mode === 'play') { offer = g.offer(you); const y = eyeOf(you), A = you.aim || you, c = Math.cos(A.pitch), h = you.slot ? g.trace(you.x, y, you.z, -Math.sin(A.yaw) * c, Math.sin(A.pitch), -Math.cos(A.yaw) * c, GUNS[you.slot.id].scope ? 200 : GUNS[you.slot.id].far * 1.1, you) : null; S.foe = h?.what === 'actor'; rig.check(h); } else { offer = null; S.foe = rig.shut = false; }
    for (const p of g.throws) if (p.blast.swim) fx.churn(p, dt);
    if (you?.slideT > 0 && mode === 'play' && Math.random() < dt * 40) fx.dust(you.x, you.y, you.z, you.surf, 0.6);
  }
  // Everything that can be seen from here takes its place in the picture.
  function place(dt) { if (mode !== 'play') for (const a of g.actors) if (a.bell) a.bell.clear = false; S.wide = cam.aspect; look(cam); tend(); const A = S.act, as = A && [you.yaw, you.pitch, you.cur]; if (A) { A.face = dampAng(A.face, A.to, 9, dt); you.moveT += dt; Object.assign(you, { yaw: A.face, pitch: 0, cur: 0 }); }
    divers.update(dt, t, mode === 'title' ? lobby.all : g.actors, mode === 'play' && !rig.body ? you : null, true); if (A) [you.yaw, you.pitch, you.cur] = as; things.update(g, cam.position, offer?.type === 'loot' ? offer.o : null); }
  function frame(now) {
    requestAnimationFrame(frame); if (!pic.due(now)) return; const raw = (now - last) / 1000; last = now; if (raw <= 0) return; let dt = Math.min(raw, 0.05); pic.measure(raw);
    // Fades between places.
    fade = clamp(fade + Math.sign(fadeTo - fade) * dt * 4.2, Math.min(fade, fadeTo), Math.max(fade, fadeTo)); if (S.next && fade >= 1) { const f = S.next; S.next = null; f(); fadeTo = 0; if (S.next) fadeTo = 1; } if (S.blink) { S.blink = Math.max(0, S.blink - dt * 1.6); }
    const f = post.fx; f.fade = Math.max(easeInOut(fade), S.blink ? S.blink : 0); r.info.reset();
    if (!input.live) nudge(raw); if (mode !== 'drop' && mode !== 'play' && mode !== 'won' && !thumbs.tick()) view.sew(locker.skin); if (mode === 'prize' || mode === 'locker') { t += dt; gifts.update(t, dt); hear(dt, { wall: 60, inside: false, hush: true }); stage.render(post, t); return; }
    if (mode === 'title' && (S.tick += raw) > 15) { S.tick = 0; gifts.today(); season.strip(); }   // the challenge, and now and then the season, turns over at midnight
    if (over && you) { if (S.wide !== cam.aspect) { place(0); divers.send(r); } post.render(scene, cam, t); return; }   // paused: hold the picture, but turning the device shows more of it
    if (mode === 'title' && S.deep) { t += dt; hear(dt, { wall: 60, inside: false, hush: true }); return; }
    const o = input.poll(dt); if (you && (mode === 'play' || mode === 'drop') && !over) { control(dt, o); if (over) return; if (mode === 'play' && rig.out) rig.step(g, you, EYE, 0, true); }
    const slow = slowmo(); t += dt; world(dt * slow); if (mode === 'title') { const b = lobby.busy; lobby.update(dt); if (b && !lobby.busy) sound.dance(''); } if (mode === 'drop' && S.wake && you.bell.falling) fx.wake(S.wake, you.bell, dt); camera(dt); if (S.clue > 0 && mode === 'play' && (S.clue -= dt) <= 0 && up(you)) { const k = set.v.turns <= set.v.waves ? 'turns' : 'waves'; set.set(k, set.v[k] + 1); hud.toast(HINT[k][input.kind], 3.4); } if (S.line && mode === 'play' && (S.line.t -= dt) <= 0) { if (up(you)) hud.toast(S.line.say, S.line.last); S.line = null; } if (you && g.limit && !S.hurry && !g.over && g.limit - g.clock < 30 && mode === 'play') { S.hurry = true; sound.setMusic('final'); hud.shout('30 seconds left', '', 2.6); } if (S.mindT > 0 && mode === 'play' && (S.mindT -= dt) <= 0 && up(you)) hud.toast(`${mind.by} is thinking for your rivals`, 3.2); if (you && mode === 'play') hands(dt); else view.root.visible = false; view.trail.visible = view.trail.visible && mode === 'play';
    const c = cam.position, wet = hyp(c.x - g.tide.x, c.z - g.tide.z) > g.tide.r && c.y < 34; sea.update(t, dt, g.tide, c); place(dt * slow); fx.update(dt * slow);
    S.hurt = Math.max(0, S.hurt - dt * 2.2); f.hurt = S.hurt * S.hurt; f.low = damp(f.low, mode === 'play' && you.hp < you.most[0] * 0.35 ? (1 - you.hp / (you.most[0] * 0.5)) * (set.v.hits ? 1 : 0.5) : 0, 5, dt); f.wet = damp(f.wet, wet ? 1 : 0, 8, dt); f.gold = damp(f.gold, mode === 'won' ? 0.12 : 0, 2, dt); if (wet !== S.wasWet && mode === 'play') { S.wasWet = wet; sound.play('water0', { gain: 0.9 }); jolt(0.2); }
    if (you) { hud.update(dt, { a: mode === 'out' ? watch : you, card: mode === 'out' && S.card === 'end', yaw: mode === 'out' ? S.wy || 0 : you.yaw, drop: mode === 'drop', alt: S.alt || 0, spread: spread(), foe: S.foe, strong: set.v.hits && mode === 'play' && rig.eyes, eyes: rig.eyes, shut: rig.shut, scoped: S.scoped && mode === 'play', big: S.big && (mode === 'play' || mode === 'drop'), offer: mode === 'play' && !you.use ? offer : null }); hud.names(mode === 'drop'); }
    Object.assign(sound.l, { x: c.x, y: c.y, z: c.z, yaw: mode === 'out' ? S.wy || 0 : you ? you.yaw : 0 }); hear(dt, { wall: Math.max(0, g.tide.r - hyp(c.x - g.tide.x, c.z - g.tide.z)), inside: wet, fall: mode === 'drop', high: sat(c.y / 60), hush: mode === 'won' });
    if (mode === 'won') { if (S.wonT > 0.5 && S.conf === 0) { S.conf = 1; sound.setMusic('win'); } if (S.conf && S.wonT > S.conf * 0.5 && S.conf < 9) { S.conf++; const q = S.conf * 2.4; const w = S.star; fx.confetti(w.x + Math.cos(q) * 2.2, w.y + 0.4, w.z + Math.sin(q) * 2.2, 34); } if (S.wonT > 6.4) onward(); }
    if (mode === 'title') { if (g.over && g.overT > 5) bay(); tags(); } if (mode === 'out' && g.over && !$('watch').hidden) show(); if (mode === 'out' && S.card === 'watching' && g.over && g.overT > 5) card('end'); divers.send(r); post.render(scene, cam, t); if (S.crate) { S.crate.removeFromParent(); S.crate = null; }
  }
  // Your crew's names, over their heads, until you scroll down.
  function tags() { const box = $('mates'), on = lobby.on && !over && $('title').scrollTop < 40; box.classList.toggle('on', on); if (!on) return;
    // Inside the part that is free, and clear of each other: whoever stands further back gets the higher line.
    const m = gap(), L = lobby.crew.map((f, i) => { const e = box.children[i], [x, y] = lobby.over(f, cam); if (!e._w) { e._w = e.offsetWidth; e._h = e.offsetHeight; } return { e, x: Math.max((m.x - m.w / 2) * innerWidth + e._w / 2, Math.min((m.x + m.w / 2) * innerWidth - e._w / 2, x * innerWidth)), y: y * innerHeight }; }).sort((a, b) => b.y - a.y);
    L.forEach((a, i) => { for (const b of L.slice(0, i)) if (Math.abs(a.x - b.x) < (a.e._w + b.e._w) / 2 + 6 && b.y - a.y < b.e._h) a.y = b.y - b.e._h; a.e.style.transform = `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px) translate(-50%,-100%)`; });
  }
  function spread() { const px = innerHeight / 2 / Math.tan((cam.fov * Math.PI) / 360); return you?.slot ? 3 + Math.tan((g.spread(you) * Math.PI) / 180) * px : 6; }

  // ---- ready ------------------------------------------------------------------------------------------------------------------
  await step(0.95, 'Opening the hatch'); pic.fit(); title(); document.body.dataset.at = 'load'; while (thumbs.tick() || view.sew(locker.skin)) await step(0.95); stage.freeThumbs(); camera(0); sea.update(0, 0.016, g.tide, cam.position); lobby.update(0.016); divers.update(0.016, 0, lobby.all, null); things.update(g, cam.position, null); fx.update(0.016); divers.wear('reef', 0.06).show(true); r.setRenderTarget(post.main); try { await Promise.race([r.compileAsync(scene, cam), new Promise((q) => setTimeout(q, 6000))]); } catch { /* it will compile as it goes */ } r.setRenderTarget(null); divers.drop('reef');
  await step(1); await opening; $('intro').remove(); fadeTo = 0; fade = 1; document.body.classList.add('ready', 'first'); setTimeout(() => document.body.classList.remove('first'), 2600);
  { const e = document.querySelector('h1'), A = e.getBoundingClientRect(); show(); const B = e.getBoundingClientRect(); if (!calm) e.animate([{ transform: `translate(${A.left - B.left}px,${A.top - B.top}px) scale(${A.width / B.width})` }, { transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.25,.8,.25,1)' }); } S.mid = null; lobby.grab(document.querySelector('.front'));   // the name goes up to its place
  last = performance.now(); requestAnimationFrame(frame); pic.sorry(); account.find(window.claude); mind.find(window.claude);
  if (location.hostname === 'localhost') window.app = { THREE, S, mind, brain, go, wheel, dance, plus, sofa, sight, things, sea, divers, set, locker, account, pic, rig, turn, pace: pic.pace, post, scene, cam, view, sound, input, hud, fx, stage, nav, T, W, r, sun, title, dive, facing, around, gifts, board, wins, games, maker, shelf, check, resume, pause, fit: pic.fit, opts, note, KNIFE, get g() { return g; }, get you() { return you; }, get mode() { return mode; }, get t() { return t; }, lobby, bay, stand, step: (n, dt) => { for (let i = 0; i < n; i++) world(dt); }, draw: () => { look(cam); tend(); post.render(scene, cam, t); } };
}

// Where the bell will come down: a ring on the ground and a thin column of light.
function landing(scene) {
  const G = new THREE.Group(), k = { value: 1 }, mk = (geo, fs, blending) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { k, uTime: U.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; uniform float k,uTime; void main(){ ${fs} }` })); m.renderOrder = 6; m.frustumCulled = false; G.add(m); return m; };
  const p = new THREE.PlaneGeometry(9, 9); p.rotateX(-Math.PI / 2); mk(p, 'vec2 q=u*2.-1.; float r=length(q), a=atan(q.y,q.x), d=step(.3,fract(a*1.9099+uTime*.3)); float w=smoothstep(.075,.045,abs(r-.62))*d+smoothstep(.05,.025,abs(r-.36)); float e=smoothstep(.12,.05,abs(r-.62))*d+smoothstep(.10,.04,abs(r-.36)); float p=smoothstep(.06,.0,abs(r-fract(uTime*.7)*.9))*.55*(1.-r); float A=clamp(max(e*.7,w)+p,0.,1.)*k; gl_FragColor=vec4(mix(vec3(.01,.05,.06),vec3(1.5,1.02,.02),clamp(w+p,0.,1.)),A);', THREE.NormalBlending).material.depthTest = false;
  const c = new THREE.CylinderGeometry(0.5, 0.5, 70, 20, 1, true); c.translate(0, 35, 0); mk(c, 'gl_FragColor=vec4(vec3(1.,.72,.1)*pow(1.-u.y,2.2)*.95*k,1.);', THREE.AdditiveBlending); G.userData.k = k; G.visible = false; scene.add(G); return G;
}
