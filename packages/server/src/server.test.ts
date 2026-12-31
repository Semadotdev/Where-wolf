import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import type { ClientMessage, RoleId, RoomView, ServerMessage } from '@where-wolf/shared';
import { GameServer } from './server';

interface TestClient {
  socket: WebSocket;
  messages: ServerMessage[];
  waitFor: (predicate: (msg: ServerMessage) => boolean, timeoutMs?: number) => Promise<ServerMessage>;
  send: (msg: ClientMessage) => void;
  state: () => RoomView;
}

describe('GameServer', () => {
  let httpServer: ReturnType<typeof createServer>;
  let wss: WebSocketServer;
  let game: GameServer;
  let port: number;
  const clients: TestClient[] = [];

  beforeEach(async () => {
    httpServer = createServer();
    wss = new WebSocketServer({ server: httpServer, path: '/ws' });
    game = new GameServer();
    game.start(wss);
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    const address = httpServer.address();
    port = typeof address === 'object' && address ? address.port : 0;
  });

  afterEach(async () => {
    for (const client of clients) client.socket.close();
    clients.length = 0;
    game.stop();
    await new Promise<void>((resolve) => wss.close(() => resolve()));
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  });

  async function connect(): Promise<TestClient> {
    const socket = new WebSocket(`ws://localhost:${port}/ws`);
    const messages: ServerMessage[] = [];
    const waiters: Array<{ predicate: (m: ServerMessage) => boolean; resolve: (m: ServerMessage) => void }> = [];
    socket.on('message', (raw) => {
      const msg = JSON.parse(raw.toString()) as ServerMessage;
      messages.push(msg);
      for (let i = waiters.length - 1; i >= 0; i--) {
        const waiter = waiters[i]!;
        if (waiter.predicate(msg)) {
          waiters.splice(i, 1);
          waiter.resolve(msg);
        }
      }
    });
    await new Promise<void>((resolve, reject) => {
      socket.once('open', resolve);
      socket.once('error', reject);
    });
    const client: TestClient = {
      socket,
      messages,
      waitFor: (predicate, timeoutMs = 5000) => {
        const existing = messages.find(predicate);
        if (existing) return Promise.resolve(existing);
        return new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            const index = waiters.findIndex((w) => w.resolve === resolve);
            if (index !== -1) waiters.splice(index, 1);
            reject(new Error('Timed out waiting for server message'));
          }, timeoutMs);
          waiters.push({
            predicate,
            resolve: (msg) => {
              clearTimeout(timer);
              resolve(msg);
            }
          });
        });
      },
      send: (msg) => socket.send(JSON.stringify(msg)),
      state: () => {
        const last = [...messages].reverse().find((m) => m.type === 'state');
        if (!last || last.type !== 'state') throw new Error('No state received');
        return last.room;
      }
    };
    clients.push(client);
    return client;
  }

  async function join(client: TestClient, nickname: string, code?: string): Promise<string> {
    client.send(code ? { type: 'joinRoom', code, nickname } : { type: 'createRoom', nickname });
    const welcome = await client.waitFor((m) => m.type === 'welcome');
    if (welcome.type !== 'welcome') throw new Error('Expected welcome');
    await client.waitFor((m) => m.type === 'state');
    return welcome.playerId;
  }

  function roleHolder(code: string, role: RoleId): { id: string; client: TestClient } {
    const room = game.rooms.get(code);
    const player = [...(room?.players.values() ?? [])].find((p) => p.role === role);
    if (!player) throw new Error(`No player with role ${role}`);
    const client = clients.find((c) => {
      const welcome = [...c.messages].reverse().find((m) => m.type === 'welcome');
      return welcome?.type === 'welcome' && welcome.playerId === player.id;
    });
    if (!client) throw new Error(`No client for ${role}`);
    return { id: player.id, client };
  }

  it('creates a room and deals roles privately', async () => {
    const host = await connect();
    const hostId = await join(host, 'Alice');
    const code = host.state().code;

    const bob = await connect();
    const bobId = await join(bob, 'Bob', code);
    const carol = await connect();
    const carolId = await join(carol, 'Carol', code);
    const dave = await connect();
    await join(dave, 'Dave', code);

    host.send({ type: 'configure', playerLimit: 3, roleIds: ['werewolf', 'seer', 'villager'] });
    await host.waitFor((m) => m.type === 'state' && m.room.playerLimit === 3);
    host.send({ type: 'startGame' });
    await Promise.all([
      host.waitFor((m) => m.type === 'state' && m.room.phase === 'night'),
      bob.waitFor((m) => m.type === 'state' && m.room.phase === 'night'),
      carol.waitFor((m) => m.type === 'state' && m.room.phase === 'night'),
      dave.waitFor((m) => m.type === 'state' && m.room.phase === 'night')
    ]);

    expect(host.state().isModerator).toBe(true);
    expect(host.state().you.role).toBeNull();
    expect(host.state().players.find((p) => p.id === hostId)?.isModerator).toBe(true);
    expect(host.state().players.filter((p) => p.role !== null)).toHaveLength(3);
    expect(bob.state().you.role).toBeTruthy();
    expect(bob.state().players.filter((p) => p.role !== null)).toHaveLength(1);
    expect(carol.state().players.find((p) => p.id === bobId)?.role).toBeNull();
    expect(bob.state().players.find((p) => p.id === carolId)?.role).toBeNull();
  });

  it('isolates wolf den chat and privately delivers Seer visions', async () => {
    const host = await connect();
    await join(host, 'Mod');
    const code = host.state().code;
    await join(await connect(), 'Wolf', code);
    await join(await connect(), 'Seer', code);
    const villager = await connect();
    await join(villager, 'Villager', code);

    host.send({ type: 'configure', playerLimit: 3, roleIds: ['werewolf', 'seer', 'villager'] });
    await host.waitFor((m) => m.type === 'state' && m.room.playerLimit === 3);
    host.send({ type: 'startGame' });
    await villager.waitFor((m) => m.type === 'state' && m.room.phase === 'night');

    const wolf = roleHolder(code, 'werewolf');
    const seer = roleHolder(code, 'seer');
    const villagerRole = roleHolder(code, 'villager');

    villagerRole.client.send({ type: 'chat', channel: 'town', text: 'hello?' });
    const villagerErr = await villagerRole.client.waitFor((m) => m.type === 'error');
    expect(villagerErr.type === 'error' && villagerErr.code).toBe('BAD_PHASE');

    wolf.client.send({ type: 'chat', channel: 'wolf', text: ' Tonight we take the villager ' });
    await host.waitFor((m) => m.type === 'state' && m.room.chat.some((c) => c.text.includes('take the villager')));
    expect(villagerRole.client.state().chat.some((c) => c.text.includes('take the villager'))).toBe(false);
    expect(seer.client.state().chat.some((c) => c.text.includes('take the villager'))).toBe(false);

    host.send({ type: 'moderatorNightAction', actorId: seer.id, action: 'peek', targetId: wolf.id, result: 'Werewolf' });
    await seer.client.waitFor((m) => m.type === 'state' && m.room.you.privateResults.length === 1);
    expect(seer.client.state().you.privateResults[0]?.value).toBe('Werewolf');
    expect(villagerRole.client.state().you.privateResults).toHaveLength(0);
    expect(host.state().you.privateResults).toHaveLength(1);
  });

  it('resolves night, vote tally, Hunter parting shot, and game over', async () => {
    const host = await connect();
    await join(host, 'Mod');
    const code = host.state().code;
    await join(await connect(), 'Wolf', code);
    await join(await connect(), 'Hunter', code);
    await join(await connect(), 'Villager', code);

    host.send({ type: 'configure', playerLimit: 3, roleIds: ['werewolf', 'hunter', 'villager'] });
    await host.waitFor((m) => m.type === 'state' && m.room.playerLimit === 3);
    host.send({ type: 'startGame' });
    await host.waitFor((m) => m.type === 'state' && m.room.phase === 'night');

    const wolf = roleHolder(code, 'werewolf');
    const hunter = roleHolder(code, 'hunter');

    host.send({ type: 'moderatorNightAction', actorId: wolf.id, action: 'kill', targetId: hunter.id });
    await host.waitFor((m) => m.type === 'state' && m.room.predictedDeaths.includes(hunter.id));
    host.send({ type: 'moderatorResolveNight' });
    await host.waitFor((m) => m.type === 'state' && m.room.pendingPartingShot === hunter.id);
    expect(host.state().players.find((p) => p.id === hunter.id)?.alive).toBe(false);

    host.send({ type: 'moderatorPartingShot', hunterId: hunter.id });
    await host.waitFor((m) => m.type === 'state' && m.room.phase === 'game_over');
    expect(host.state().winner).toBe('werewolf');
  });

  it('tracks room name, ready state, and round numbers', async () => {
    const host = await connect();
    host.send({ type: 'createRoom', nickname: 'Alice', roomName: 'The Hollow' });
    const welcome = await host.waitFor((m) => m.type === 'welcome');
    await host.waitFor((m) => m.type === 'state');
    const hostId = welcome.type === 'welcome' ? welcome.playerId : '';
    expect(host.state().roomName).toBe('The Hollow');
    expect(host.state().round).toBe(0);

    const bob = await connect();
    const bobId = await join(bob, 'Bob', host.state().code);
    await join(await connect(), 'Carol', host.state().code);
    await join(await connect(), 'Dave', host.state().code);
    expect(bob.state().players.find((p) => p.id === bobId)?.ready).toBe(false);
    expect(host.state().players.find((p) => p.id === hostId)?.isModerator).toBe(true);

    bob.send({ type: 'setReady', ready: true });
    await bob.waitFor((m) => m.type === 'state' && m.room.players.some((p) => p.id === bobId && p.ready));
    bob.send({ type: 'setReady', ready: false });
    await bob.waitFor((m) => m.type === 'state' && m.room.players.every((p) => !p.ready));

    host.send({ type: 'configure', playerLimit: 3, roleIds: ['werewolf', 'seer', 'villager'], roomName: 'New Moon' });
    await host.waitFor((m) => m.type === 'state' && m.room.roomName === 'New Moon');
    host.send({ type: 'startGame' });
    await host.waitFor((m) => m.type === 'state' && m.room.phase === 'night');
    expect(host.state().round).toBe(1);
  });

  it('configures skill and accusation timers and auto-advances deadlines', async () => {
    const host = await connect();
    await join(host, 'Mod');
    const code = host.state().code;
    await join(await connect(), 'Wolf', code);
    await join(await connect(), 'Seer', code);
    await join(await connect(), 'Villager', code);

    host.send({
      type: 'configure',
      playerLimit: 3,
      roleIds: ['werewolf', 'seer', 'villager'],
      roomName: 'Timed Hunt',
      skillSeconds: 1,
      accusationSeconds: 1
    });
    await host.waitFor((m) => m.type === 'state' && m.room.skillSeconds === 1 && m.room.accusationSeconds === 1);
    expect(host.state().roomName).toBe('Timed Hunt');

    host.send({ type: 'startGame' });
    await host.waitFor((m) => m.type === 'state' && m.room.phase === 'night');
    expect(host.state().nightDeadline).not.toBeNull();

    await host.waitFor((m) => m.type === 'state' && m.room.phase === 'day_discussion', 10000);
    expect(host.state().nightDeadline).toBeNull();
    expect(host.state().discussionDeadline).not.toBeNull();

    await host.waitFor((m) => m.type === 'state' && m.room.phase === 'voting', 10000);
    expect(host.state().voteDeadline).not.toBeNull();
  }, 15000);

  it('transfers the unified host and moderator dashboard to the new host', async () => {
    const host = await connect();
    const hostId = await join(host, 'Alice');
    const code = host.state().code;
    const bob = await connect();
    const bobId = await join(bob, 'Bob', code);
    await join(await connect(), 'Carol', code);
    await join(await connect(), 'Dave', code);

    host.send({ type: 'moderatorAssign', playerId: bobId });
    await bob.waitFor((m) => m.type === 'state' && m.room.isHost && m.room.isModerator);
    expect(bob.state().hostId).toBe(bobId);
    expect(bob.state().moderatorId).toBe(bobId);
    expect(bob.state().players.find((p) => p.id === hostId)?.isHost).toBe(false);
    expect(bob.state().players.find((p) => p.id === hostId)?.isModerator).toBe(false);

    host.send({ type: 'configure', playerLimit: 3, roleIds: ['werewolf', 'seer', 'villager'] });
    const denied = await host.waitFor((m) => m.type === 'error');
    expect(denied.type === 'error' && denied.code).toBe('FORBIDDEN');

    bob.send({ type: 'configure', playerLimit: 3, roleIds: ['werewolf', 'seer', 'villager'], skillSeconds: 90, accusationSeconds: 180 });
    await bob.waitFor((m) => m.type === 'state' && m.room.skillSeconds === 90 && m.room.accusationSeconds === 180);
    bob.send({ type: 'startGame' });
    await bob.waitFor((m) => m.type === 'state' && m.room.phase === 'night');

    bob.send({ type: 'leaveRoom' });
    const afterLeave = await host.waitFor((m) =>
      m.type === 'state' &&
      m.room.players.length === 3 &&
      !m.room.players.some((p) => p.id === bobId));
    expect(afterLeave.type === 'state' && afterLeave.room.isHost).toBe(true);
    expect(afterLeave.type === 'state' && afterLeave.room.isModerator).toBe(true);
    expect(afterLeave.type === 'state' && afterLeave.room.hostId).toBe(hostId);
    expect(afterLeave.type === 'state' && afterLeave.room.moderatorId).toBe(hostId);
  });

  it('supports reconnect via resume token and rejects unauthorized moderator actions', async () => {
    const host = await connect();
    const hostId = await join(host, 'Alice');
    const code = host.state().code;
    const bob = await connect();
    await join(bob, 'Bob', code);
    const carol = await connect();
    await join(carol, 'Carol', code);

    bob.send({ type: 'moderatorOpenNight' });
    const denied = await bob.waitFor((m) => m.type === 'error');
    expect(denied.type === 'error' && denied.code).toBe('FORBIDDEN');

    const welcome = [...host.messages].find((m) => m.type === 'welcome');
    const token = welcome && welcome.type === 'welcome' ? welcome.token : '';
    expect(token.length).toBeGreaterThan(10);
    host.socket.close();

    const resumed = await connect();
    resumed.send({ type: 'resume', token });
    const resumedWelcome = await resumed.waitFor((m) => m.type === 'welcome');
    expect(resumedWelcome.type === 'welcome' && resumedWelcome.playerId).toBe(hostId);
    expect(resumed.state().players.find((p) => p.id === hostId)?.connected).toBe(true);
  });
});
