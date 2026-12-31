import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { GameServer } from './server';

const port = Number(process.env.PORT ?? 3001);
const webRoot = fileURLToPath(new URL('../../web/dist/', import.meta.url));
const contentTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

const httpServer = createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  if (!existsSync(webRoot)) {
    res.writeHead(404);
    res.end('Web build not found. Run npm run build first.');
    return;
  }
  const pathname = decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/');
  const relative = normalize(pathname).replace(/^(\.\.[/\\])+/, '').replace(/^[/\\]+/, '');
  let filePath = join(webRoot, relative);
  if (!relative || !existsSync(filePath) || !statSync(filePath).isFile()) {
    filePath = join(webRoot, 'index.html');
  }
  const type = contentTypes[extname(filePath)] ?? 'application/octet-stream';
  res.writeHead(200, { 'content-type': type });
  createReadStream(filePath).pipe(res);
});
const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
const game = new GameServer();
game.start(wss);

httpServer.listen(port, () => {
  console.log(`Where Wolf server listening on http://localhost:${port}`);
});
