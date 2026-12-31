import { randomBytes } from 'node:crypto';
import { WebSocketServer, type WebSocket } from 'ws';
import { clientMessageSchema, type ClientMessage, type ServerMessage } from '@where-wolf/shared';
import { generateRoomCode, Room, RoomError } from './room';

interface SocketSession {
  token: string;
  roomCode: string;
  playerId: string;
}

function send(socket: WebSocket, message: ServerMessage): void {
  if (socket.readyState === socket.OPEN) {
    socket.send(JSON.stringify(message));
  }
}

function error(socket: WebSocket, code: string, message: string): void {
  send(socket, { type: 'error', code, message });
}

function newToken(): string {
  return randomBytes(24).toString('hex');
}

export class GameServer {
  readonly rooms = new Map<string, Room>();
  private readonly sessions = new Map<string, SocketSession>();
  private readonly sockets = new Map<WebSocket, SocketSession>();
  private sweepTimer: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly roomTtlMs = 30 * 60 * 1000) {}

  start(wss: WebSocketServer): void {
    wss.on('connection', (socket) => this.onConnection(socket));
    this.sweepTimer = setInterval(() => this.sweep(), 1000);
  }

  stop(): void {
    if (this.sweepTimer) clearInterval(this.sweepTimer);
    this.sweepTimer = null;
  }

  private onConnection(socket: WebSocket): void {
    socket.on('message', (raw) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw.toString());
      } catch {
        error(socket, 'BAD_JSON', 'Invalid message format');
        return;
      }
      const result = clientMessageSchema.safeParse(parsed);
      if (!result.success) {
        error(socket, 'BAD_MESSAGE', result.error.issues[0]?.message ?? 'Invalid message');
        return;
      }
      try {
        this.dispatch(socket, result.data);
      } catch (err) {
        if (err instanceof RoomError) {
          error(socket, err.code, err.message);
        } else {
          console.error('Unhandled room error:', err);
          error(socket, 'INTERNAL', 'Something went wrong');
        }
      }
    });

    socket.on('close', () => {
      const session = this.sockets.get(socket);
      this.sockets.delete(socket);
      if (!session) return;
      const room = this.rooms.get(session.roomCode);
      if (!room) return;
      room.setConnection(session.playerId, false);
      this.broadcast(room);
    });
  }

  private dispatch(socket: WebSocket, msg: ClientMessage): void {
    const existing = this.sockets.get(socket);
    if (!existing) {
      this.handleJoin(socket, msg);
      return;
    }
    const room = this.rooms.get(existing.roomCode);
    if (!room) {
      error(socket, 'ROOM_NOT_FOUND', 'Room no longer exists');
      return;
    }
    room.handle(existing.playerId, msg);
    this.broadcast(room);
  }

  private handleJoin(socket: WebSocket, msg: ClientMessage): void {
    if (msg.type === 'createRoom') {
      let code = generateRoomCode();
      while (this.rooms.has(code)) code = generateRoomCode();
      const room = new Room(code);
      if (msg.roomName?.trim()) room.roomName = msg.roomName.trim().slice(0, 40);
      this.rooms.set(code, room);
      const player = room.addPlayer(newToken(), msg.nickname, newToken(), true);
      const session: SocketSession = { token: player.token, roomCode: code, playerId: player.id };
      this.bind(socket, session);
      send(socket, { type: 'welcome', token: session.token, playerId: player.id });
      this.broadcast(room);
      return;
    }
    if (msg.type === 'joinRoom') {
      const room = this.rooms.get(msg.code);
      if (!room) throw new RoomError('ROOM_NOT_FOUND', 'No room with that code');
      if (room.phase !== 'lobby') throw new RoomError('GAME_IN_PROGRESS', 'That game has already started');
      if (room.playingPlayers().length + 1 >= room.playerLimit + 1) {
        throw new RoomError('ROOM_FULL', 'That room is full');
      }
      const player = room.addPlayer(newToken(), msg.nickname, newToken(), false);
      const session: SocketSession = { token: player.token, roomCode: room.code, playerId: player.id };
      this.bind(socket, session);
      send(socket, { type: 'welcome', token: session.token, playerId: player.id });
      this.broadcast(room);
      return;
    }
    if (msg.type === 'resume') {
      const session = this.sessions.get(msg.token);
      const room = session ? this.rooms.get(session.roomCode) : undefined;
      const player = session && room ? room.players.get(session.playerId) : undefined;
      if (!session || !room || !player) {
        throw new RoomError('SESSION_EXPIRED', 'Your session has expired. Rejoin the room.');
      }
      const next = { ...session, playerId: player.id };
      this.bind(socket, next);
      player.connected = true;
      send(socket, { type: 'welcome', token: next.token, playerId: player.id });
      this.broadcast(room);
      return;
    }
    throw new RoomError('NOT_JOINED', 'Create or join a room first');
  }

  private bind(socket: WebSocket, session: SocketSession): void {
    const previous = this.sockets.get(socket);
    if (previous) {
      const oldRoom = this.rooms.get(previous.roomCode);
      if (oldRoom) {
        oldRoom.setConnection(previous.playerId, false);
        this.broadcast(oldRoom);
      }
    }
    this.sockets.set(socket, session);
    this.sessions.set(session.token, session);
  }

  private broadcast(room: Room): void {
    for (const [socket, session] of this.sockets) {
      if (session.roomCode !== room.code) continue;
      if (!room.players.has(session.playerId)) continue;
      send(socket, { type: 'state', room: room.viewFor(session.playerId) });
    }
  }

  private sweep(): void {
    const now = Date.now();
    for (const [code, room] of this.rooms) {
      const hasConnected = [...room.players.values()].some((p) => p.connected);
      if (!hasConnected && now - room.lastActivity > this.roomTtlMs) {
        for (const player of room.players.values()) this.sessions.delete(player.token);
        this.rooms.delete(code);
        continue;
      }
      if (room.checkDeadline()) this.broadcast(room);
    }
  }
}
