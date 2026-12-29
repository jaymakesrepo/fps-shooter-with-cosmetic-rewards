// Builds every weapon, prop and prize in every finish it comes in, and says how heavy each one is.
import { ALL, GUN_IDS, PRIZE } from '../src/data.js'; import { THEMES } from '../src/season.js';
const { gun, gunGeometry, prop, PROPS, BUILD, KNIVES, coat } = await import('../src/guns.js'); let bad = 0, n = 0, most = ['', 0];
const FIN = ['', 'gold', 'rainbow', ...THEMES.map((t) => t.id)], ok = (g, what) => { const p = g.attributes.position.array, q = g.index.count / 3; n++; if (!q || !p.every(Number.isFinite)) { bad++; console.log('FAIL', what, 'is empty or broken'); } if (q > most[1]) most = [what, q]; };
for (const id of Object.keys(BUILD)) for (const f of GUN_IDS.includes(id) ? FIN : ['']) { const o = gun(id, f), parts = [...o.parts.keys()].join(','); if (!parts.includes('body')) { bad++; console.log('FAIL', id, f, 'has no body'); } ok(gunGeometry(id, f).geometry, `${id} ${f}`); }
for (const id of Object.keys(PROPS)) for (const f of id === 'wake' ? THEMES.map((t) => t.id) : id === 'bell' ? FIN : ['']) ok(prop(f ? `${id}*${f}` : id), `${id} ${f}`);
for (const f of FIN) if (!coat(f)?.shell) { bad++; console.log('FAIL no coat for', f); }
for (const k of KNIVES) if (!BUILD[k]) { bad++; console.log('FAIL no shape for the knife', k); }
for (const p of ALL) if (!PRIZE[p]?.name) { bad++; console.log('FAIL no name for', p); }
console.log(bad ? `BAD ${bad}` : 'ok  ', n, 'shapes built,', ALL.length, 'prizes named, heaviest', most.join(' '), 'triangles'); process.exit(bad ? 1 : 0);
