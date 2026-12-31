import { ROLES, type RoomView } from '@where-wolf/shared';
import { RolePortrait } from './RolePortrait';

interface Props {
  room: RoomView;
  onPlayAgain: () => void;
  onReturn: () => void;
}

export function Results({ room, onPlayAgain, onReturn }: Props) {
  const winner = room.winner ?? 'village';
  const ownTeam = room.you.team;
  const isVictory = ownTeam ? winner === ownTeam : false;
  const title = room.isModerator
    ? winner === 'werewolf' ? 'The Werewolves Win' : 'The Village Wins'
    : isVictory
      ? 'Victory'
      : 'Defeat';
  const headline = winner === 'werewolf'
    ? 'The moon belongs to the pack.'
    : 'Dawn breaks over a surviving village.';
  const playing = room.players.filter((p) => !p.isModerator);
  const survivors = playing.filter((p) => p.alive).length;

  return (
    <div className="app">
      <div className={`result-banner${!room.isModerator && !isVictory ? ' defeat' : ''}`}>
        <div className="eyebrow">{ownTeam ? `Your alliance: ${ownTeam === 'werewolf' ? 'Werewolves' : ownTeam === 'village' ? 'Village' : 'Neutral'}` : 'The story is over'}</div>
        <h2>{title}</h2>
        <p className="muted" style={{ margin: '6px 0 0' }}>{room.winReason ?? headline}</p>
        <div className="result-stats">
          <div className="result-stat">
            <strong>{winner === 'werewolf' ? 'Werewolves' : 'Village'}</strong>
            <span>Winning team</span>
          </div>
          <div className="result-stat">
            <strong>{room.round}</strong>
            <span>Total rounds</span>
          </div>
          <div className="result-stat">
            <strong>{survivors} / {playing.length}</strong>
            <span>Survivors</span>
          </div>
        </div>
        <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
          {room.isModerator && (
            <button className="primary" onClick={onPlayAgain}>Play Again</button>
          )}
          <button onClick={onReturn}>Return to Lobby</button>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2 className="section-heading">Every role revealed</h2>
          <span className="muted">{playing.length} players</span>
        </div>
        <div className="player-card-grid">
          {playing.map((player) => (
            <div key={player.id} className={`player-card${player.alive ? '' : ' dead'}`}>
              {player.role && <RolePortrait roleId={player.role} size="sm" />}
              <div className="player-card-main">
                <div className="player-card-name">{player.nickname}</div>
                <div className="player-card-sub" style={{ textTransform: 'none', letterSpacing: 0 }}>
                  {player.role ? ROLES[player.role].name : 'Unknown'}
                  {player.role && ` · ${ROLES[player.role].alignment}`}
                </div>
                <div className="row" style={{ marginTop: 6, gap: 4, flexWrap: 'wrap' }}>
                  <span className="tag">{player.alive ? 'Survived' : 'Eliminated'}</span>
                  {player.role && (
                    <span className={`tag ${ROLES[player.role].alignment}`}>
                      {ROLES[player.role].alignment}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
