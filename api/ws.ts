import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import { GameServer } from '../packages/server/src/server';

const server = createServer((req, res) => {
  if (req.url === '/health' || req.url === '/api/ws/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  res.writeHead(426, { 'content-type': 'text/plain; charset=utf-8' });
  res.end('WebSocket upgrade required');
});
const wss = new WebSocketServer({ server });
const game = new GameServer();
game.start(wss);

export default server;
