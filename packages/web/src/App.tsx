import { useEffect, useRef, useState } from 'react';
import type { ClientMessage, RoomView } from '@where-wolf/shared';
import { GameClient } from './api';
import { GameView } from './components/GameView';
import { Landing } from './components/Landing';

function codeFromUrl(): string {
  return new URLSearchParams(location.search).get('room')?.toUpperCase() ?? '';
}

export function App() {
  const [room, setRoom] = useState<RoomView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [resuming, setResuming] = useState(false);
  const clientRef = useRef<GameClient | null>(null);

  useEffect(() => {
    const client = new GameClient({
      onState: (next) => {
        setRoom(next);
        setResuming(false);
        const params = new URLSearchParams(location.search);
        if (params.get('room') !== next.code) {
          params.set('room', next.code);
          history.replaceState(null, '', `${location.pathname}?${params}`);
        }
      },
      onError: (_code, message) => setError(message),
      onStatus: setConnected,
      onSessionExpired: () => {
        setRoom(null);
        setResuming(false);
        setError(null);
      }
    });
    clientRef.current = client;
    if (client.savedToken) {
      setResuming(true);
      client.start({ type: 'resume', token: client.savedToken });
    }
    return () => client.stop();
  }, []);

  function start(nickname: string, code: string | null, roomName?: string) {
    setError(null);
    if (!clientRef.current) return;
    const message: ClientMessage = code
      ? { type: 'joinRoom', code, nickname }
      : { type: 'createRoom', nickname, roomName: roomName?.trim() || undefined };
    clientRef.current.start(message);
  }

  function send(message: ClientMessage) {
    clientRef.current?.send(message);
  }

  function leave() {
    clientRef.current?.leave();
    setRoom(null);
    setError(null);
    history.replaceState(null, '', location.pathname);
  }

  return (
    <div data-time={room && room.phase !== 'night' ? 'day' : 'night'}>
      <div className="atmosphere" aria-hidden="true">
        <div className="atmosphere-moon" />
        <div className="atmosphere-fog" />
        <div className="atmosphere-particles" />
        <div className="atmosphere-trees" />
      </div>
      {error && (
        <div className="banner" style={{ maxWidth: 1200, margin: '12px auto' }}>
          <span>{error}</span>
          <button className="small ghost" onClick={() => setError(null)}>
            Dismiss
          </button>
        </div>
      )}
      {room ? (
        <GameView room={room} connected={connected} send={send} onLeave={leave} />
      ) : (
        <Landing initialCode={codeFromUrl()} onStart={start} resuming={resuming} />
      )}
    </div>
  );
}
