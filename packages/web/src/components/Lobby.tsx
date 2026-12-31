import type { ReactNode } from 'react';  
import type { ClientMessage, RoomView } from '@where-wolf/shared';
import { avatarInitial, avatarStyle, hueForName } from '../profile';

interface Props {
  room: RoomView;
  connected: boolean;
  copied: boolean;
  onCopy: () => void;
  onLeave: () => void;
  send: (msg: ClientMessage) => void;
  moderatorDesk?: ReactNode;
  children?: ReactNode;
}

export function Lobby({ room, connected, copied, onCopy, onLeave, send, moderatorDesk, children }: Props) {
  const canReady = !room.isModerator;
  const me = room.players.find((p) => p.id === room.you.id);
  const moderator = room.players.find((p) => p.isModerator);
  const players = room.players.filter((p) => !p.isModerator);

  return (
    <div>
      <div className="lobby-head">
        <div>
          <div className="eyebrow">The village gathers</div>
          <h1 className="lobby-title">{room.roomName}</h1>
        </div>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <div className="code-box">
            <div>
              <div className="code-label">Room code</div>
              <span className="room-code">{room.code}</span>
            </div>
            <button className="small" onClick={onCopy}>
              {copied ? 'Copied' : 'Copy code'}
            </button>
          </div>
          <span className={`tag ${connected ? 'village' : ''}`}>{connected ? 'Connected' : 'Reconnecting'}</span>
          <button className="small ghost" onClick={onLeave}>Leave Room</button>
        </div>
      </div>

      {moderatorDesk && <div className="lobby-desk">{moderatorDesk}</div>}

      <div className="lobby-grid">
        <div className="panel lobby-players">
          <div className="panel-header">
            <h2 className="section-heading">Players in the lobby</h2>
            <span className="muted">Up to 75 · limit {room.playerLimit}</span>
          </div>
          <div className="count-line">
            <span className="muted">Seats filled</span>
            <strong>{players.length} / {room.playerLimit}</strong>
          </div>

          {moderator && (
            <div className="moderator-card">
              <span className="eyebrow" style={{ marginBottom: 0 }}>Moderator</span>
              <span className="avatar" style={avatarStyle(hueForName(moderator.nickname))}>
                {avatarInitial(moderator.nickname)}
              </span>
              <div className="player-card-main">
                <div className="player-card-name">
                  {moderator.nickname}
                  {moderator.id === room.you.id && <span className="muted"> (you)</span>}
                </div>
                <div className="player-card-sub">
                  <span className={`status-dot${moderator.connected ? '' : ' offline'}`} />
                  {moderator.connected ? 'Online' : 'Offline'}
                </div>
              </div>
              {moderator.isHost && <span className="tag accent">Host</span>}
            </div>
          )}

          {canReady && (
            <div className="action-row" style={{ marginBottom: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <strong>Ready to play</strong>
                <div className="muted" style={{ fontSize: 12 }}>Let the host know you are seated.</div>
              </div>
              <button
                className={me?.ready ? 'small active' : 'small primary'}
                onClick={() => send({ type: 'setReady', ready: !me?.ready })}
              >
                {me?.ready ? 'Not Ready' : 'Ready up'}
              </button>
            </div>
          )}

          <div className="player-card-grid">
            {players.map((player) => (
              <div
                key={player.id}
                className={`player-card${player.ready ? ' ready' : ''}${player.id === room.you.id ? ' you' : ''}`}
              >
                <span className="avatar" style={avatarStyle(hueForName(player.nickname))}>
                  {avatarInitial(player.nickname)}
                </span>
                <div className="player-card-main">
                  <div className="player-card-name">
                    {player.nickname}
                    {player.id === room.you.id && <span className="muted"> (you)</span>}
                  </div>
                  <div className="player-card-sub">
                    <span className={`status-dot${player.connected ? '' : ' offline'}`} />
                    <span>{player.connected ? 'Online' : 'Offline'}</span>
                    <span className="muted">·</span>
                    <span>{player.ready ? 'Ready' : 'Not ready'}</span>
                  </div>
                  <div className="row" style={{ marginTop: 6, flexWrap: 'wrap', gap: 4 }}>
                    {player.isHost && <span className="tag accent">Host</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="stack lobby-settings">
          {room.isModerator && (
            <div className="panel">
              <div className="panel-header">
                <h2 className="section-heading">Room settings</h2>
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="lobby-room-name">Room name</label>
                <div className="row">
                  <input
                    id="lobby-room-name"
                    value={room.roomName === 'Midnight Hunt' ? '' : room.roomName}
                    onChange={(e) => send({ type: 'configure', playerLimit: room.playerLimit, roleIds: room.roleConfig, roomName: e.target.value })}
                    placeholder="Midnight Hunt"
                    maxLength={40}
                  />
                </div>
              </div>
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
