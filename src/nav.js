// Layered navigation grid. Built by walking outward from open sand, so decks, ramps and
// upstairs rooms are included exactly when a diver could really get there on foot.
import { hyp } from './util.js';
import { R, segTri } from './bvh.js';
import { SNAGS } from './snags.js';

const CELL = 1.5, W = 200, OFF = (W * CELL) / 2;
const DIR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const CAP = 60000;

export class Nav {
  constructor(T, world) {
    this.T = T; this.b = world.bvh;
    this.x = new Float32Array(CAP); this.y = new Float32Array(CAP); this.z = new Float32Array(CAP);
    this.link = new Int32Array(CAP * 8).fill(-1);
    this.cost = new Float32Array(CAP);         // extra cost near walls
    this.blocked = new Uint8Array(CAP);
    this.cells = new Map();                    // cell key -> node ids stacked by height
    this.n = 0;
    this.climb = new Set();                    // links where a diver has to scramble over something
    this.hit = { t: 0, nx: 0, ny: 0, nz: 0, surf: 0 };
    this.g = new Float32Array(CAP); this.f = new Float32Array(CAP); this.from = new Int32Array(CAP); this.seen = new Uint32Array(CAP); this.done = new Uint32Array(CAP); this.stamp = 0;
    this.heap = new Int32Array(CAP * 2);
  }

  // Room for a standing diver?
  clear(x, y, z, r = 0.36) {
    const b = this.b, y0 = y + 0.62, y1 = y + 1.5;
    return !b.query(x - r, y0 - r * 0.5, z - r, x + r, y1 + r, z + r, (i) => { segTri(x, y0, y1, z, b.t, i * 9); return R[4] < r * r; });
  }

  // Generator, so the loading bar can move while it works.
  *build(sx, sz) {
    const T = this.T, b = this.b, hit = this.hit;
    const key = (i, j) => j * W + i;
    const add = (i, j, y) => {
      if (this.n >= CAP) return -1;
      const id = this.n++, k = key(i, j);
      this.x[id] = (i + 0.5) * CELL - OFF; this.z[id] = (j + 0.5) * CELL - OFF; this.y[id] = y;
      if (!this.cells.has(k)) this.cells.set(k, []);
      this.cells.get(k).push(id);
      return id;
    };
    const near = new Uint8Array(W * W);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const x = (i + 0.5) * CELL - OFF, z = (j + 0.5) * CELL - OFF, y = T.height(x, z);
      near[key(i, j)] = b.any(x - 1.3, y - 3, z - 1.3, x + 1.3, y + 30, z + 1.3) ? 1 : 0;
    }
    yield 0.1;
    // Highest standable surface at (x,z) no more than `up` above y.
    const floor = (x, z, y, open) => {
      const g = T.height(x, z);
      if (open) return g;
      let best = g <= y + 1.05 ? g : -1e9;
      if (b.ray(x, y + 1.05, z, 0, -1, 0, 4, hit) && hit.ny > 0.62) { const h = y + 1.05 - hit.t; if (h > best) best = h; }
      return best;
    };
    const si = Math.floor((sx + OFF) / CELL), sj = Math.floor((sz + OFF) / CELL);
    const q = [add(si, sj, T.height((si + 0.5) * CELL - OFF, (sj + 0.5) * CELL - OFF))];
    for (let head = 0; head < q.length; head++) {
      if (head % 4000 === 3999) yield 0.1 + 0.85 * Math.min(1, head / 27000);
      const id = q[head], x = this.x[id], y = this.y[id], z = this.z[id];
      const i = Math.floor((x + OFF) / CELL), j = Math.floor((z + OFF) / CELL);
      let bad = 0;
      for (let d = 0; d < 8; d++) {
        const ni = i + DIR[d][0], nj = j + DIR[d][1];
        if (ni < 1 || nj < 1 || ni >= W - 1 || nj >= W - 1) continue;
        const nx = (ni + 0.5) * CELL - OFF, nz = (nj + 0.5) * CELL - OFF;
        if (hyp(nx, nz) > 147) continue;
        const open = !near[key(ni, nj)] && !near[key(i, j)];
        const ny = floor(nx, nz, y, open);
        const dy = ny - y, len = d < 4 ? CELL : CELL * 1.414;
        if (dy > len * 0.98 || dy < -len * 1.35) { bad++; continue; }
        if (!open) {
          if (!this.clear(nx, ny, nz)) { bad++; continue; }
          // Walk the gap: one sample midway, at foot height and at body height.
          const mx = (x + nx) / 2, mz = (z + nz) / 2, my = floor(mx, mz, Math.max(y, ny) - 0.35, false);
          if (my < Math.min(y, ny) - 0.7 || my > Math.max(y, ny) + 0.6 || !this.clear(mx, my, mz, 0.33)) { bad++; continue; }
        }
        let to = -1;
        const list = this.cells.get(key(ni, nj));
        if (list) for (const m of list) if (Math.abs(this.y[m] - ny) < 0.8) { to = m; break; }
        if (to < 0) { to = add(ni, nj, ny); if (to < 0) continue; q.push(to); }
        this.link[id * 8 + d] = to;
      }
      this.cost[id] = bad * 0.55;
    }
    if (!this.raw) { this.#snags(SNAGS.shut, (l) => { this.link[l] = -1; }); this.#snags(SNAGS.climb, (l) => this.climb.add(l)); }
    yield 1;
  }
  // Each snag is a cell and a direction, counted on from the one before, then the height in half metres.
  #snags(list, f) { let k = 0; for (const s of list.split(' ')) { const [a, h] = s.split(','); k += parseInt(a, 36); const m = this.cells.get(k >> 3)?.find((i) => Math.abs(this.y[i] - h / 2) < 0.5); if (m !== undefined && this.link[m * 8 + (k & 7)] >= 0) f(m * 8 + (k & 7)); } }
  // Does getting from node a to its neighbour b mean a scramble?
  steep(a, b) { for (let d = 0; d < 8; d++) if (this.link[a * 8 + d] === b) return this.climb.has(a * 8 + d); return false; }

  // Closest node to a point, searching outward.
  nearest(x, y, z, reach = 5) {
    const ci = Math.floor((x + OFF) / CELL), cj = Math.floor((z + OFF) / CELL);
    let best = -1, bd = 1e9;
    for (let r = 0; r <= reach; r++) {
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
        const l = this.cells.get(j * W + i);
        if (l) for (const m of l) {
          if (this.blocked[m]) continue;
          const d = hyp(this.x[m] - x, this.z[m] - z) + Math.abs(this.y[m] - y) * 1.6;
          if (d < bd) { bd = d; best = m; }
        }
      }
      if (best >= 0 && r > 0) break;
    }
    return best;
  }

  block(x, z, r, on) {
    const ci = Math.floor((x + OFF) / CELL), cj = Math.floor((z + OFF) / CELL), e = Math.ceil(r / CELL);
    for (let j = cj - e; j <= cj + e; j++) for (let i = ci - e; i <= ci + e; i++) {
      const l = this.cells.get(j * W + i);
      if (l) for (const m of l) if (hyp(this.x[m] - x, this.z[m] - z) < r) this.blocked[m] = on ? 1 : 0;
    }
  }
  unblockAll() { this.blocked.fill(0); }

  // A* from a to b. Returns [node ids] or null. avoid(id) may add cost.
  path(a, b, avoid = null, limit = 9000) {
    if (a < 0 || b < 0) return null;
    const { x, y, z, g, f, from, seen, done, link, heap } = this, st = ++this.stamp;
    const H = (i) => hyp(x[i] - x[b], z[i] - z[b]) + Math.abs(y[i] - y[b]) * 0.5;
    let hn = 0;
    const push = (i) => { let k = hn++; while (k > 0) { const p = (k - 1) >> 1; if (f[heap[p]] <= f[i]) break; heap[k] = heap[p]; k = p; } heap[k] = i; };
    const pop = () => { const top = heap[0], last = heap[--hn]; let k = 0; for (;;) { let c = k * 2 + 1; if (c >= hn) break; if (c + 1 < hn && f[heap[c + 1]] < f[heap[c]]) c++; if (f[heap[c]] >= f[last]) break; heap[k] = heap[c]; k = c; } if (hn) heap[k] = last; return top; };
    g[a] = 0; f[a] = H(a); from[a] = -1; seen[a] = st; push(a);
    let steps = 0, best = a, bh = H(a);
    while (hn) {
      const c = pop();
      if (done[c] === st) continue;
      done[c] = st;
      if (c === b) { best = b; break; }
      const hc = H(c); if (hc < bh) { bh = hc; best = c; }
      if (++steps > limit) break;
      for (let d = 0; d < 8; d++) {
        const m = link[c * 8 + d];
        if (m < 0 || this.blocked[m] || done[m] === st) continue;
        const len = (d < 4 ? CELL : CELL * 1.414) + Math.abs(y[m] - y[c]) * 0.4 + this.cost[m] + (avoid ? avoid(m) : 0);
        const ng = g[c] + len;
        if (seen[m] !== st || ng < g[m]) { seen[m] = st; g[m] = ng; f[m] = ng + H(m); from[m] = c; if (hn < CAP * 2 - 1) push(m); }
      }
    }
    if (best === a) return null;
    const out = [];
    for (let c = best; c >= 0; c = from[c]) out.push(c);
    return out.reverse();
  }

  // Can a diver go straight from node a to node b across linked cells?
  straight(a, b) {
    const { x, y, z, link } = this;
    let c = a;
    const tx = x[b], tz = z[b];
    for (let i = 0; i < 14; i++) {
      if (c === b) return true;
      const dx = tx - x[c], dz = tz - z[c];
      const sx = Math.abs(dx) < CELL * 0.4 ? 0 : Math.sign(dx), sz = Math.abs(dz) < CELL * 0.4 ? 0 : Math.sign(dz);
      let d = -1;
      const ax = Math.abs(dx), az = Math.abs(dz);
      if (ax > az * 2) d = sx > 0 ? 0 : 1; else if (az > ax * 2) d = sz > 0 ? 2 : 3; else d = sx > 0 ? (sz > 0 ? 4 : 5) : sz > 0 ? 6 : 7;
      const m = link[c * 8 + d];
      if (m < 0 || this.blocked[m] || Math.abs(y[m] - y[c]) > 1 || this.cost[m] > 1.2 || this.climb.has(c * 8 + d)) return false;
      c = m;
    }
    return false;
  }
}
