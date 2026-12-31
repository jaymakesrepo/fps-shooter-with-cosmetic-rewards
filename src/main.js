// First thing to run: bring in the rest and show how far along it is.
const bar = document.querySelector('#load i'), line = document.querySelector('#load p');
export const progress = (f, words) => { bar.style.width = `${Math.round(f * 100)}%`; if (words) line.textContent = words; };
const fail = (why, head) => { document.body.dataset.at = 'fail'; if (why) document.getElementById('f-why').textContent = why; if (head) document.getElementById('f-head').textContent = head; };

// The opening gets its moment even when everything loads at once. A tap or a key skips it.
const opening = new Promise((ok) => {
  setTimeout(ok, Math.max(0, 4200 - performance.now()));
  for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => { document.body.classList.add('skip'); ok(); }, { once: true });
});

const files = ['util', 'bvh', 'kit', 'season', 'weather', 'data', 'terrain', 'materials', 'sight', 'growth', 'drift', 'builders', 'world', 'clay', 'tailor', 'people', 'wardrobe', 'guests', 'claude', 'cast', 'person', 'hands', 'sea', 'shoulder', 'snags', 'nav', 'post', 'octo', 'guns', 'moves', 'boss', 'rules', 'stage', 'gallery', 'view', 'divers', 'things', 'fx', 'audio', 'bots', 'game', 'mind', 'daily', 'challenges', 'coins', 'save', 'picture', 'input', 'hud', 'menu', 'options', 'rewards', 'couch', 'wheel', 'jigs', 'levels', 'lobby', 'modes', 'maker', 'board', 'account', 'app'];
let done = 0;
try {
  await Promise.all(['three', ...files.map((f) => `./${f}.js`)].map((f) => import(f).then(() => progress((++done / (files.length + 1)) * 0.3))));
  const { start } = await import('./app.js');
  await start(progress, fail, opening);
} catch (e) {
  console.error(e); if (/webgl|context/i.test(String(e))) fail(); else fail('Something went wrong while loading. Reload the page to try again.', 'It did not load');
}
