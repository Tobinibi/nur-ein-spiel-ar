// Lokaler Testserver für den AR-Prototyp (nur Entwicklung).
// Liefert den Ordner AR/ aus und nimmt die kompilierte Tracking-Datei entgegen.
// Start: node AR/tools/server.mjs  → http://localhost:5173
import http from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = 5173;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.mind': 'application/octet-stream',
  '.json': 'application/json', '.svg': 'image/svg+xml',
};

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (req.method === 'POST' && url.pathname === '/tools/save-mind') {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const buf = Buffer.concat(chunks);
    await writeFile(join(ROOT, 'assets', 'target.mind'), buf);
    console.log(`target.mind gespeichert (${buf.length} Bytes)`);
    res.writeHead(200, { 'Content-Type': 'text/plain' }).end(`ok ${buf.length}`);
    return;
  }
  if (req.method === 'POST' && url.pathname === '/tools/save-png') {   // Plakat-Sticker aus render-props.html
    const name = (url.searchParams.get('name') || '').replace(/[^a-z0-9_-]/gi, '');
    if (!name) { res.writeHead(400).end('name fehlt'); return; }
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const buf = Buffer.from(Buffer.concat(chunks).toString().replace(/^data:image\/png;base64,/, ''), 'base64');
    await mkdir(join(ROOT, 'assets', 'poster'), { recursive: true });
    await writeFile(join(ROOT, 'assets', 'poster', `${name}.png`), buf);
    console.log(`poster/${name}.png gespeichert (${buf.length} Bytes)`);
    res.writeHead(200, { 'Content-Type': 'text/plain' }).end(`ok ${name} ${buf.length}`);
    return;
  }
  let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
  if (path.endsWith('/')) path += 'index.html';
  try {
    const data = await readFile(join(ROOT, path));
    res.writeHead(200, { 'Content-Type': TYPES[extname(path)] || 'application/octet-stream' }).end(data);
  } catch {
    res.writeHead(404).end('not found');
  }
}).listen(PORT, () => console.log(`AR-Prototyp: http://localhost:${PORT}/  (Demo: /?demo=1)`));
