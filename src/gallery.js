// Pictures of weapons, things, prizes and divers, each made the first time it is wanted.
// A dive never waits for one: whatever it can show is asked for before it starts.
import { ITEM_IDS } from './data.js';

export class Gallery {
  constructor(stage) { this.stage = stage; this.done = new Map(); this.want = new Map(); }
  // k: a thing, or 'thing*finish', or 'face*skin' for the head and shoulders of a diver, or 'full*skin' for all of one.
  #make(k) { const [id, finish = ''] = k.split('*'), { stage } = this, c = id === 'face' ? stage.portrait(finish) : id === 'full' ? stage.portrait(finish, 300, 400) : ITEM_IDS.includes(id) ? stage.thumb(id, '', 128, 128) : stage.thumb(id, finish); this.done.set(k, c); return c; }
  get(k) { return this.done.get(k) || this.#make(k); }
  // Only if there is one already.
  peek(k) { return this.done.get(k); }
  // Put a picture on the page: at once if there is one, or as soon as it has been made. draw(canvas, picture) says how; left out, it is as large as fits, in the middle.
  into(canvas, k, draw = plain) { for (const L of this.want.values()) L.delete(canvas); const c = this.done.get(k); if (c) draw(canvas, c); else { if (!this.want.has(k)) this.want.set(k, new Map()); this.want.get(k).set(canvas, draw); } }
  // Make the next one somebody is waiting for. One at a time, so that nothing on screen stutters. True while there may be more.
  // A person nobody has drawn yet is put together first, a piece each time.
  tick() { for (const [k, L] of this.want) { if (![...L.keys()].some((c) => c.isConnected)) { this.want.delete(k); continue; } const [id, skin] = k.split('*'); if ((id === 'face' || id === 'full') && !this.stage.knows(skin)) return true; this.want.delete(k); const im = this.get(k); for (const [c, draw] of L) draw(c, im); if (!this.want.size) this.stage.freeThumbs(); return true; } return false; }
}
// Only the middle of a wide picture, where the diver is.
export const middle = (c, im) => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.drawImage(im, (im.width - im.height) / 2, 0, im.height, im.height, 0, 0, c.width, c.height); };
const plain = (c, im) => { const g = c.getContext('2d'), k = Math.min(c.width / im.width, c.height / im.height), w = im.width * k, h = im.height * k; g.clearRect(0, 0, c.width, c.height); g.drawImage(im, (c.width - w) / 2, (c.height - h) / 2, w, h); };
