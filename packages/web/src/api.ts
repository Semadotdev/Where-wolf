import type { ClientMessage, RoomView, ServerMessage } from '@where-wolf/shared';

const TOKEN_KEY = 'where-wolf-token';

type Handlers = {
  onState: (room: RoomView) => void;
  onError: (code: string, message: string) => void;
  onStatus: (connected: boolean) => void;
  onSessionExpired: () => void;
};

export class GameClient {
  private socket: WebSocket | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private closed = false;
  private startMessage: ClientMessage | null = null;
  private token: string | null = localStorage.getItem(TOKEN_KEY);

  constructor(private readonly handlers: Handlers) {}

  get savedToken(): string | null {
    return this.token;
  }

  start(message: ClientMessage): void {
    this.startMessage = message;
    this.closed = false;
    this.open();
  }

  send(message: ClientMessage): void {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(message));
    }
  }

  leave(): void {
    this.send({ type: 'leaveRoom' });
    this.clearSession();
    this.stop();
  }

  stop(): void {
    this.closed = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.socket?.close();
    this.socket = null;
  }

  private clearSession(): void {
    this.token = null;
    localStorage.removeItem(TOKEN_KEY);
  }

  private open(): void {
    if (this.closed) return;
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${location.host}/ws`;
    const socket = new WebSocket(url);
    this.socket = socket;

    socket.onopen = () => {
      this.handlers.onStatus(true);
      if (this.token) {
        this.send({ type: 'resume', token: this.token });
      } else if (this.startMessage) {
        this.send(this.startMessage);
      }
    };

    socket.onmessage = (event) => {
      let message: ServerMessage;
      try {
        message = JSON.parse(String(event.data)) as ServerMessage;
      } catch {
        return;
      }
      if (message.type === 'welcome') {
        this.token = message.token;
        localStorage.setItem(TOKEN_KEY, message.token);
        return;
      }
      if (message.type === 'state') {
        this.handlers.onState(message.room);
        return;
      }
      if (message.code === 'SESSION_EXPIRED') {
        this.clearSession();
        this.handlers.onSessionExpired();
        return;
      }
      this.handlers.onError(message.code, message.message);
    };

    socket.onclose = () => {
      this.handlers.onStatus(false);
      if (this.closed) return;
      this.retryTimer = setTimeout(() => this.open(), 1200);
    };
  }
}
