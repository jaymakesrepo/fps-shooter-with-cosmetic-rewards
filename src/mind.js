// Claude thinks for the rivals and for The Dredger, if you want it to. The game asks at most three short questions in a dive, each when
// something happens that only happens once: you set out, you first hurt the boss, and only a few are left. An answer is a set of orders in
// words the game knows (WAY and ACT in bots.js) and a few short lines to say. The game does the running, the aiming and the counting itself,
// never waits for an answer in the middle of a dive, and gets by without one.
import { ACT, WAY } from './bots.js';
import { about, BOSS, GUNS, NAMES, PEOPLE, personOf } from './data.js';
import { $ } from './menu.js';
import { hyp } from './util.js';

const ID = 'claude-sonnet-5-6', NAME = 'Claude Sonnet 5.6';   // the one that is asked for. If another one answers, the game just says Claude
const ways = Object.keys(WAY), metres = (a, b) => Math.round(hyp(a.x - b.x, a.z - b.z)), gunOf = (a) => (a.slot ? `${GUNS[a.slot.id].name} (${GUNS[a.slot.id].kind.toLowerCase()})` : 'only a knife');

// ---- what is asked ---------------------------------------------------------------------------------------
const SCENE = `You think for the computer divers in Slackwater, a cheerful battle royale game for ages 13 and up. Twenty divers land on a seabed that the tide has left dry, find gear, and fight while the sea closes in as a ring. The last one dry wins. Whoever is beaten is reeled up to the boat, unharmed. ${BOSS.name} is the boss: a huge diver in a suit of raw iron who guards one place with a torpedo launcher and a rifle and never leaves it.

The game does the running and the aiming. You decide how each diver goes about it. Aim for a varied and exciting dive that this player can win.`;
const WAYS = `Ways:
rush: goes looking for a fight and gets close
flank: comes round the side
hold: waits in a good spot inside the ring
hide: keeps out of it until few are left
snipe: fights from far away
loot: collects gear first and fights later`;
const MOVES = `Moves for ${BOSS.name}: press (walks right up), keep (stays well back), circle (keeps moving round), cover (ducks out of sight between bursts). Guns: torpedo, rifle, both. Extra: charge (throws depth charges), wall (puts up a breakwater), none.`;
const LINES = 'Lines are at most 40 characters, in plain English, funny and in character, about the sea, diving or boats. Never insults, swearing, death, blood, alcohol or real people.';
const ONLY = 'Decide quickly. Answer with JSON only, in exactly this shape:';

const who = (n) => { const p = PEOPLE.find((k) => k.name === n); return p ? `${n} (${p.what.replace(/\s+/g, ' ')})` : n; };
// Setting out. names: everybody there is to think for. crews: whether they are in fours. last: how your last dive went, if there was one since you opened the game.
export function askOpen({ names, crews, skill, last, rules = '' }) {
  return `${SCENE}

${WAYS}

${MOVES}

This dive: ${crews ? 'crews of four that stay together and help each other up' : 'everybody for themselves'}. The player asked for ${{ calm: 'easy', gale: 'hard' }[skill] || 'normal'} rivals.${rules && `
This dive has its own rules: ${rules}. Where they differ from the usual ones, they count.`}
The player's last dive: ${last || 'not known'}
Divers: ${names.map(who).join('; ')}

Give every diver a way. Use all the ways, and let what you know about the player decide which ones you use most. For each of them, and for ${BOSS.name}, write two lines: "beat", said when they beat the player, and "lost", said when the player beats them. ${BOSS.name} also has a "hello". ${LINES}

${ONLY}
{"dredger":{"move":"circle","gun":"both","extra":"wall","hello":"...","beat":"...","lost":"..."},"rivals":[["name","way","beat","lost"],["name","way","beat","lost"]]}`;
}
// The boss has just been hurt by you for the first time.
export function askBoss(g) {
  const b = g.boss, y = g.you, s = g.tide, pals = b.mates.filter((m) => m.alive).length;
  return `${SCENE}

${MOVES}

The player has just hit ${BOSS.name} from ${metres(b, y)} metres away.
Player: shield ${Math.round(y.suit)} of 100, health ${Math.round(y.hp)} of 100, holding ${gunOf(y)}${y.mates.some((m) => m.alive) ? `, with ${y.mates.filter((m) => m.alive).length} friends` : ''}.
${BOSS.name}: shield ${Math.round(b.suit)} of ${b.most[1]}, health ${Math.round(b.hp)} of ${b.most[0]}, ${b.ammo.torps + (b.guns.find((q) => GUNS[q.id].swim)?.mag || 0)} torpedoes, ${b.ammo.heavy} rifle rounds, ${b.has('charge')} depth charges, ${b.has('wall')} breakwaters${pals ? `, ${pals} guards` : ', alone'}.
${s.mode === 'close' ? 'The sea is closing in now.' : `The sea moves in ${Math.max(0, Math.round(s.left))} seconds.`}

Plan the rest of the fight in three stages: now, below two thirds of its strength, and below one third. Answer what the player is doing: make it harder for them in a way they can see and learn to beat. For the second and the third stage write one line for ${BOSS.name} to say. ${LINES}

${ONLY}
{"stages":[{"move":"...","gun":"...","extra":"...","say":""},{"move":"...","gun":"...","extra":"...","say":"..."},{"move":"...","gun":"...","extra":"...","say":"..."}]}`;
}
// Few are left.
export function askLast(g) {
  const y = g.you, s = g.tide, L = foes(g).filter((a) => a !== g.boss);
  return `${SCENE}

${WAYS.split('\n').filter((l) => !/^(hide|loot)/.test(l)).join('\n')}

It is nearly over. ${g.crews ? 'Two crews are left.' : `${g.alive} divers are left.`}
Player: shield ${Math.round(y.suit)}, health ${Math.round(y.hp)}, holding ${gunOf(y)}${y.stats.kills ? `, has beaten ${y.stats.kills}` : ''}.
Rivals: ${L.map((a) => `${a.name}: shield ${Math.round(a.suit)}, health ${Math.round(a.hp)}, holding ${gunOf(a)}, ${metres(a, y)} metres from the player`).join('; ')}
${s.mode === 'hold' ? `The dry ring is ${Math.round(s.r * 2)} metres across. In ${Math.max(0, Math.round(s.left))} seconds it starts closing to ${Math.round(s.to.r * 2)}.` : `The dry ring is closing to ${Math.round(s.to.r * 2)} metres across.`}

Give each rival the way that suits what they hold and where they are. Then pick one of them to say one line. ${LINES}

${ONLY}
{"rivals":[["name","way"]],"say":["name","..."]}`;
}
const foes = (g) => g.actors.filter((a) => a.brain && a.alive && a.crew !== g.you.crew);
// How a dive of yours went, in a sentence for the next one. Nothing in it says who you are.
export function lastDive(g, you, by, how) {
  const s = you.stats, best = Object.entries(s.killsBy).sort((a, b) => b[1] - a[1])[0]?.[0], n = g.crews || g.actors.length, said = { knife: 'a knife', charge: 'a depth charge' };
  return `${g.winner?.crew === you.crew ? 'won' : `came ${you.place} of ${n}`}, beat ${s.kills}${best ? `, mostly with ${GUNS[best] ? `the ${GUNS[best].name} (${GUNS[best].kind.toLowerCase()})` : said[best] || best}` : ''}, ${s.far} of them from over 30 metres away. ${s.boss ? 'Beat' : 'Did not beat'} ${BOSS.name}. Opened ${s.chests} chests.${how === 'sea' ? ' The sea took them.' : by ? ` Was beaten by ${by.name}${GUNS[how] ? ` with a ${GUNS[how].name}` : ''}.` : ''}`;
}
// Everybody you could meet in your next dive.
export const cast = (skin, guest) => [...new Set([...NAMES, ...PEOPLE.filter((p) => about(p, guest)).map((p) => p.name)])].filter((n) => n !== personOf(skin)?.name);

// ---- what comes back -------------------------------------------------------------------------------------
// The answer is somebody else's words: only what the game knows gets in, and the lines are plain text of a decent length.
export function read(text) {
  if (typeof text !== 'string') return null; const a = text.indexOf('{'), b = text.lastIndexOf('}'); for (const s of [text, text.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1], a >= 0 && b > a ? text.slice(a, b + 1) : '']) { if (!s) continue; try { const o = JSON.parse(s); if (o && typeof o === 'object' && !Array.isArray(o)) return o; } catch { /* the next way of looking at it */ } } return null;
}
const NOT = new Set('5q60u 1f3sxt0 ataqsr 5y7d3 gruj64 4v4ozv 1i7dpjg 1c1l8t6 6joa 5mx8q 5o9bz 5on5g 5o4m3 531gst 5yam7 56nn4a 6mxx aidc5j ef4ntb 51pykf g9c5p5 1xhw5yw 5xfcb g72lcg 5wfsy 6wov 5y5i2 5v9xr 51kxlc 5nhwn 4v8f70 5yvcr 6l78 5wbds 5o6sl 5ohgl 1qycneb 60m8e 5z5a5 zlygy8 5uvmx bl3bzh 485ywf biuxye 5ubgz 60oz8 5ou93 4we1ws 4we22l 5na9j 60s5s 56833u afydb1 io0zsg 6wbn 6nvp 4zghhr 97a3k4 6o0l 4umndt sws47b'.split(' ')), sum = (s) => { let n = 7; for (const c of s) n = (n * 31 + c.charCodeAt(0)) >>> 0; return n.toString(36); };   // words that nobody has to read, not even here
export function line(s, most = 56) {
  if (typeof s !== 'string') return ''; const t = s.normalize('NFC').replace(/[\u201c\u201d\u201e"\u00ab\u00bb]/g, '').replace(/[\u2018\u2019`]/g, "'").replace(/\s+/g, ' ').trim();
  if (!/\p{L}/u.test(t) || t.length > most || /[^\p{L}\p{M}\p{N} .,!?'\u2013\u2014:;\u2026&%+-]/u.test(t) || /\b(kill\w*|die[ds]?|dying|dead|death|murder\w*|blood\w*|corpse|stupid|idiot|dumb|ugly|hate)\b|www|https?|\w\.(com|net|org)\b/i.test(t)) return '';
  return t.toLowerCase().split(/[^\p{L}]+/u).some((w) => NOT.has(sum(w))) ? '' : t;
}
const one = (L, v, d) => (L.includes(v) ? v : d), row = (r) => (Array.isArray(r) ? r : r && typeof r === 'object' ? [r.name, r.way, r.beat, r.lost] : []);
const stage = (o, was = {}) => ({ move: one(ACT.move, o?.move, was.move || 'circle'), gun: one(ACT.gun, o?.gun, was.gun || 'both'), extra: one(ACT.extra, o?.extra, 'none'), say: line(o?.say) });
export const tidy = {
  open(o, names) { const rivals = {}; for (const r of Array.isArray(o?.rivals) ? o.rivals : []) { const [n, w, beat, lost] = row(r); if (names.includes(n) && ways.includes(w) && !rivals[n]) rivals[n] = { way: w, beat: line(beat), lost: line(lost) }; } const d = o?.dredger; if (Object.keys(rivals).length < names.length / 3) return null; return { rivals, dredger: { ...stage(d), say: '', hello: line(d?.hello), beat: line(d?.beat), lost: line(d?.lost) } }; },
  boss(o) { const L = o?.stages; if (!Array.isArray(L) || L.length < 2 || !L.every((s) => s && typeof s === 'object')) return null; const out = []; for (let i = 0; i < 3; i++) out.push(stage(L[i], out[i - 1])); out[0].say = ''; return out; },
  last(o, names) { const rivals = {}; for (const r of Array.isArray(o?.rivals) ? o.rivals : []) { const [n, w] = row(r); if (names.includes(n) && ways.includes(w)) rivals[n] = w; } if (!Object.keys(rivals).length) return null; const [n, s] = Array.isArray(o.say) ? o.say : []; return { rivals, say: names.includes(n) && line(s) ? { name: n, words: line(s) } : null }; },
};

// ---- asking --------------------------------------------------------------------------------------------------
const GONE = ['sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'];
export class Mind {
  // state: wait (it is not clear yet whether Claude can be asked here), none (it cannot), off, on, busy (thinking about your next dive), rest (it is on, but something is in the way).
  // why, when it is off or resting: no (you said no to Claude's question), limit (your usage), odd (anything else).
  constructor(set) { Object.assign(this, { set, sample: null, state: 'wait', why: '', who: '', met: false, misses: 0, next: null, job: null, dive: null, last: '', onchange: () => {} }); }
  async find(claude) { try { this.sample = claude?.use ? await claude.use('sample') : null; } catch { this.sample = null; } this.#be(!this.sample ? 'none' : this.set.v.mind ? 'on' : 'off'); }
  #be(state, why = '') { this.state = state; this.why = why; this.onchange(); }
  // Your first dive since you opened the game waits for a moment, because Claude may have a question for you first, and that should not be in the way later.
  get fresh() { return this.state === 'on' && !this.met && !this.next && !this.job; }
  get by() { return this.dive?.by || ''; }   // who thought for the rivals in this dive, if anybody did

  // On or off, by hand. Turning it on makes the plan for your next dive.
  turn(on, about) { this.set.set('mind', on); this.misses = 0; if (!on) { this.job?.stop.abort(); this.job = null; this.next = null; this.quit(); this.#be('off'); return null; } return this.plan(about); }
  // The plan for a dive that has not started, or that is just starting.
  plan(about) {
    if (this.job) return this.job.done; const names = about.names, job = (this.job = { stop: new AbortController() }); this.#be('busy');
    return (job.done = this.#ask(askOpen({ ...about, last: this.last }), job.stop).then((o) => { if (this.job !== job) return null; this.job = null; const p = o && tidy.open(o, names); if (o && !p) this.#miss(); if (p) { this.misses = 0; this.next = p; if (this.state === 'busy') this.#be('on'); this.#give(); } else if (this.state === 'busy') this.#be('on'); return p; }));
  }
  // One question. Whatever goes wrong, the answer is null and the game goes on.
  async #ask(input, stop) {
    try { const a = await this.sample(input, { model: ID, modelTier: 'default', cache: false, signal: stop.signal }), o = read(a?.text); this.who = a?.modelApplied === ID ? NAME : 'Claude'; this.met = true; if (!o) this.#miss(); return o; } catch (e) { this.#sorry(e?.code); return null; }
  }
  #miss() { if (++this.misses > 1) this.#be('rest', 'odd'); }
  #sorry(code) {
    if (code === 'cancelled' || this.state === 'off') return; if (code === 'not_granted') { this.set.set('mind', false); this.#be('off', 'no'); return; } if (GONE.includes(code)) { this.sample = null; this.#be('none'); return; }
    if (code === 'rate_limited') this.#be('rest', 'limit'); else this.#miss();
  }

  // ---- in a dive ----
  begin(g, rules = '') { this.quit(); this.dive = { g, by: '', asked: {}, stop: new AbortController() }; if (this.next) this.#give(); else if (this.state === 'on') this.plan({ names: foes(g).filter((a) => a !== g.boss).map((a) => a.name), crews: !!g.crews, skill: this.set.v.skill, rules }); }
  // A dive is over, or you left it. A plan that is still on its way is for the next one.
  quit() { this.dive?.stop.abort(); this.dive = null; }
  after(g, you, by, how) { this.last = lastDive(g, you, by, how); this.dive?.stop.abort(); }
  get #here() { const d = this.dive; return d && !d.g.over && d.g.you?.alive && this.state === 'on' ? d : null; }
  #give() { const d = this.dive, p = this.next; if (!d || d.g.over || !p) return; this.next = null; orders(d.g, p); d.by = this.who; this.onplan?.(this.who); }
  async #during(kind, input, use) { const d = this.#here; if (!d || d.asked[kind]) return; d.asked[kind] = true; const o = await this.#ask(input(d.g), d.stop); if (!o || this.dive !== d || d.g.over) return; const p = use(o, d.g); if (p) { d.by = this.who; this.misses = 0; } else this.#miss(); }
  boss() { return this.#during('boss', askBoss, (o, g) => { const p = tidy.boss(o); if (p && g.boss.alive) Object.assign(g.boss.brain, { stages: p, stageN: undefined }); return p; }); }
  few() { return this.#during('last', askLast, (o, g) => { const L = foes(g), p = tidy.last(o, L.map((a) => a.name)); if (p) { for (const a of L) if (p.rivals[a.name]) a.brain.way = p.rivals[a.name]; const a = p.say && L.find((k) => k.name === p.say.name); if (a) g.emit('say', { a, words: p.say.words, far: true }); } return p; }); }
}
// Hand the plan out. Your own crew thinks for itself.
export function orders(g, p) {
  for (const a of foes(g)) { const o = p.rivals[a.name]; if (a === g.boss || !o) continue; a.brain.way = o.way; a.lines = { beat: o.beat, lost: o.lost }; } const b = g.boss, d = p.dredger; if (b?.brain) { b.brain.stages = [{ ...d, say: '' }]; b.brain.hello = d.hello; b.lines = { beat: d.beat, lost: d.lost }; }
}

// ---- the card, and the button that opens it ----------------------------------------------------------------------
const put = (id, s) => { const e = $(id); if (e.textContent !== s) e.textContent = s; e.hidden = !s; };
const WHAT = `${NAME} can think for your rivals and for ${BOSS.name}. It decides who rushes in, who comes round the side, who lies in wait, and what they say. The game still does the running and the aiming.`, COST = 'This uses a little of your own Claude usage: three short questions in a dive, at most. Claude asks you before the first one.';
// about(): what there is to say about your next dive. dive(): set out.
export function mindView({ mind, click, about, dive }) {
  let ask = false; const on = () => ['on', 'busy', 'rest'].includes(mind.state);
  $('m-off').addEventListener('click', () => { click(); mind.turn(false); }); $('m-on').addEventListener('click', () => { click(); if (ask) dive(); else mind.turn(true, about()); });
  // setting: you were on your way out, and this is the moment before.
  return (setting) => {
    const { state, why, who, next } = mind; if (setting !== undefined) ask = setting; if (state === 'none') ask = false;
    $('to-mind').hidden = state === 'wait' || state === 'none'; $('to-mind').classList.toggle('on', on()); $('to-mind').querySelector('small').textContent = !on() ? 'Built in' : state === 'rest' ? 'Resting' : 'Sonnet 5.6';
    put('m-head', ask ? 'Before you dive' : 'Rival AI'); put('m-what', ask ? '' : WHAT); put('m-cost', ask || state === 'none' ? '' : COST);
    put('m-say', state === 'none' ? 'Claude cannot be asked here, so your rivals think for themselves.' : why === 'no' ? 'You said no, so nothing is asked, and your rivals think for themselves. Open the game again if you change your mind.'
      : state === 'busy' ? `${ask ? 'Claude is planning for your rivals.' : 'Asking Claude for a plan.'} The first one can take up to a minute.` : state === 'rest' ? `${why === 'limit' ? 'Your Claude usage is at its limit for now' : 'Claude could not answer just now'}, so your rivals think for themselves.`
      : state === 'on' ? (next ? `${who} has a plan for your next dive.` : 'It is on. Claude makes a new plan every time you dive.') : '');
    const hi = state === 'on' && next?.dredger.hello; put('m-hi', hi ? `${BOSS.name}: \u201c${hi}\u201d` : ''); $('m-off').hidden = !on() || ask;
    const b = $('m-on'); b.hidden = !ask && (state === 'on' || state === 'busy' || state === 'none' || why === 'no'); b.textContent = ask ? (state === 'busy' ? 'Dive now' : 'Dive in') : state === 'rest' ? 'Try again' : 'Turn it on'; $('m-back').textContent = ask ? 'Back' : b.hidden ? 'Done' : 'Not now'; $('m-back').classList.toggle('main', b.hidden);
  };
}
