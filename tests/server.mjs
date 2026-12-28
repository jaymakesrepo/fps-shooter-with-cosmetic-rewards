// A small web server for the tests, on this computer only: http://localhost:8123
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.txt': 'text/plain' };
http.createServer((q, r) => {
  const no = (code) => { r.writeHead(code); r.end(); }; let u; try { u = decodeURIComponent(q.url.split('?')[0]); } catch { return no(400); }
  const f = path.join(ROOT, u === '/' ? 'index.html' : u); if (!f.startsWith(ROOT) || path.relative(ROOT, f).split(path.sep).some((p) => p.startsWith('.'))) return no(404);
  fs.readFile(f, (e, b) => { if (e) return no(404); r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b); });
}).listen(8123, 'localhost', () => console.log('http://localhost:8123'));
