// Couch+: what it is, what it costs and how long it lasts. It costs coins, and coins come from diving: there is nothing here to pay money for.
// It belongs to your account, so you have to be signed in, and it stops by itself when the days are over.
import { CUT, PAY, PLUS } from './coins.js';
import { $, make } from './menu.js';

const say = (e, s) => { if (e.textContent !== s) e.textContent = s; }, many = (n) => n.toLocaleString('en'), on = (ms) => new Date(ms).toLocaleDateString('en', { day: 'numeric', month: 'long' });
export const EARN = [['Finish a dive', PAY.dive], ['Each rival you reel in', PAY.reel], ['Win', PAY.win], ["Today's challenge", PAY.day], ['A season challenge', PAY.challenge]];
const COMES = [
  ['face*snug', 'Snug', 'A whole new diver who comes only with Couch+. Yours to keep.'],
  ['bell*sofa', 'The Sofa set', 'A bell, a suit, a finish for every gun, a knife, a wake and an emote. Yours to keep.'],
  ['', 'Your own game modes', 'Make them, play them, and share them with other players.'],
  ['wake*bunting', `Shop deals at ${CUT.plus * 100}% off`, `Everybody else gets ${(1 - CUT.deal) * 100}% off.`],
];

// A picture for the mode maker: a few things to slide, and a rule.
function maker(c) {
  const g = c.getContext('2d'), bar = (x, y, w, k) => { g.fillStyle = 'rgba(247,244,234,.28)'; g.fillRect(x, y - 3, w, 6); g.fillStyle = '#ffd23f'; g.fillRect(x, y - 3, w * k, 6); g.beginPath(); g.arc(x + w * k, y, 11, 0, 7); g.fill(); }, tag = (x, y, w, fill, ink, s) => { g.fillStyle = fill; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, 40, 6) : g.rect(x, y, w, 40); g.fill(); g.fillStyle = ink; g.font = '700 25px "Barlow Condensed","Arial Narrow",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x + w / 2, y + 22); };
  bar(22, 27, 104, 0.72); bar(22, 60, 104, 0.35); bar(22, 93, 104, 0.88); tag(158, 14, 120, '#f7f4ea', '#10262b', 'When'); tag(180, 66, 98, '#ffd23f', '#10262b', 'then'); g.strokeStyle = '#ffd23f'; g.lineWidth = 5; g.beginPath(); g.moveTo(167, 58); g.lineTo(167, 86); g.lineTo(178, 86); g.stroke();
}

// see: show what came with it in the locker.
export function couchView({ locker, thumbs, sound, click, sign, see }) {
  let sure = false, just = false;
  for (const [k, name, what] of COMES) { const li = make('li', $('c-list')), who = k.startsWith('face'), c = make('canvas', li, { width: who ? 128 : 300, height: who ? 128 : 120, className: who ? 'who' : '' }), p = make('p', li); if (k) c._k = k; else maker(c); make('b', p, { textContent: name }); make('span', p, { textContent: what }); }
  for (const [what, n] of EARN) { const d = make('div', $('c-how')); make('dt', d, { textContent: what }); make('dd', d, { textContent: `+${n}` }); }

  function card(fresh = false) {
    if (fresh) sure = just = false; for (const c of $('c-list').querySelectorAll('canvas')) if (c._k && !c._in) { c._in = true; thumbs.into(c, c._k); }
    const { coins, couch, member } = locker, more = PLUS.price - coins, b = $('c-in'), end = on(couch.end); if (more > 0) sure = false;
    $('c-coins').replaceChildren(make('i', $('c-coins'), { className: 'coin' }), many(coins));
    say($('c-say'), just ? `Couch+ is on until ${end}. What came with it is in your locker.` : sure ? `That leaves you ${many(coins - PLUS.price)} coins. It stops by itself ${couch.on ? `on ${on(couch.end + PLUS.days * 864e5)}` : `after ${PLUS.days} days`}.`
      : couch.on ? `Couch+ is on until ${end}. Then it stops by itself, and you keep Snug, the Sofa set and the modes you made.` : couch.ever && member ? `Couch+ ended on ${end}. Snug, the Sofa set and the modes you made are still yours.`
        : `${many(PLUS.price)} coins for ${PLUS.days} days. Coins come from diving, never from money, and it stops by itself.${member ? '' : ' It goes with your account, so sign in first.'}`);
    b.disabled = member && !just && more > 0; b.textContent = just ? 'See what you got' : !member ? 'Sign in with Claude' : more > 0 ? `${many(more)} more coins to go` : sure ? `Yes, pay ${many(PLUS.price)} coins` : couch.on ? `Add ${PLUS.days} days for ${many(PLUS.price)} coins` : `Get it for ${many(PLUS.price)} coins`;
  }
  $('c-in').addEventListener('click', () => { click(); if (just) { see(); return; } if (!locker.member) { sign(); return; } if (!sure) { sure = true; card(); return; } sure = false; if (locker.sit()) { just = true; sound.play('chest', { gain: 0.7 }); sound.play('kill', { gain: 0.5 }); } card(); });
  return card;
}
