import { ROLES, type RoleId, type RoomView } from '@where-wolf/shared';
import { avatarInitial, avatarStyle, hueForName } from '../profile';
import { RolePortrait } from './RolePortrait';

interface Props {
  room: RoomView;
  onOpenRole?: (roleId: RoleId) => void;
}

export function Roster({ room, onOpenRole }: Props) {
  return (
    <div className="player-card-grid">
      {room.players.map((player) => (
        <div key={player.id} className={`player-card${player.alive ? '' : ' dead'}`}>
          {player.role ? (
            onOpenRole ? (
              <button
                className="portrait-button"
                onClick={() => onOpenRole(player.role!)}
                aria-label={`Open ${ROLES[player.role!].name} guide`}
              >
                <RolePortrait roleId={player.role} size="xs" />
              </button>
            ) : (
              <RolePortrait roleId={player.role} size="xs" />
            )
          ) : (
            <span className="avatar" style={avatarStyle(hueForName(player.nickname))}>
              {avatarInitial(player.nickname)}
            </span>
          )}
          <div className="player-card-main">
            <div className="player-card-name">{player.nickname}</div>
            <div className="player-card-sub">
              <span className={`status-dot${player.connected ? '' : ' offline'}`} />
              {player.connected ? 'Online' : 'Offline'}
            </div>
            <div className="row" style={{ marginTop: 6, flexWrap: 'wrap', gap: 4 }}>
              {player.isModerator && <span className="tag">Moderator</span>}
              {player.isHost && !player.isModerator && <span className="tag accent">Host</span>}
              {!player.alive && <span className="tag">Out</span>}
              {player.role && (
                <span className={`tag ${ROLES[player.role].alignment}`}>{ROLES[player.role].name}</span>
              )}
              {room.lastVoteTally?.[player.id] != null && player.alive && (
                <span className="tag">{room.lastVoteTally[player.id]} votes</span>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
