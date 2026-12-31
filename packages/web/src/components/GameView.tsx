import { useEffect, useState } from 'react';
import { ROLES, type ClientMessage, type RoleId, type RoomView } from '@where-wolf/shared';
import { ChatPanel } from './ChatPanel';
import { Lobby } from './Lobby';
import { ModeratorPanel } from './ModeratorPanel';
import { Results } from './Results';
import { RoleGuide } from './RoleGuide';
import { RolePortrait } from './RolePortrait';
import { RoleReveal } from './RoleReveal';
import { Roster } from './Roster';
import { VotePanel } from './VotePanel';

interface Props {
  room: RoomView;
  connected: boolean;
  send: (msg: ClientMessage) => void;
  onLeave: () => void;
}

const PHASES = [
  { key: 'night', label: 'Night' },
  { key: 'day_discussion', label: 'Discussion' },
  { key: 'voting', label: 'Vote' },
  { key: 'game_over', label: 'Dawn' }
] as const;

const PHASE_HINTS: Record<RoomView['phase'], string> = {
  lobby: 'Gather the village, set the roles, and deal the cards.',
  night: 'The village sleeps while the moderator resolves secret actions.',
  day_discussion: 'Dawn breaks. Share what you know and watch who falters.',
  voting: 'Cast a secret ballot to execute your top suspect.',
  game_over: 'The story is over. Deal a new game when you are ready.'
};

function useCountdown(deadline: number | null): string | null {
  const [remaining, setRemaining] = useState<number | null>(null);
  useEffect(() => {
    if (deadline === null) {
      setRemaining(null);
      return;
    }
    const update = () => setRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [deadline]);
  if (remaining === null) return null;
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function GameView({ room, connected, send, onLeave }: Props) {
  const [tab, setTab] = useState<'stage' | 'chat' | 'players'>('stage');
  const [copied, setCopied] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideRole, setGuideRole] = useState<RoleId | null>(null);
  const [revealOpen, setRevealOpen] = useState(false);
  const [hasRevealed, setHasRevealed] = useState(false);
  const activeDeadline =
    room.phase === 'night'
      ? room.nightDeadline
      : room.phase === 'day_discussion'
        ? room.discussionDeadline
        : room.phase === 'voting'
          ? room.voteDeadline
          : null;
  const countdown = useCountdown(activeDeadline);
  const countdownLabel =
    room.phase === 'night' ? 'Skills' : room.phase === 'day_discussion' ? 'Accusations' : 'Vote';

  useEffect(() => {
    if (room.phase === 'lobby') setHasRevealed(false);
    if (room.phase === 'night' && room.you.role && !hasRevealed) setRevealOpen(true);
  }, [room.phase, room.you.role, hasRevealed]);

  const role = room.you.role ? ROLES[room.you.role] : null;
  const activePhase = PHASES.findIndex((p) => p.key === room.phase);

  function copyInvite() {
    const link = `${location.origin}/?room=${room.code}`;
    navigator.clipboard?.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  function closeReveal() {
    setRevealOpen(false);
    setHasRevealed(true);
  }

  function moderatorPanel() {
    return (
      <ModeratorPanel
        room={room}
        send={send}
        onOpenGuide={() => {
          setGuideRole(null);
          setGuideOpen(true);
        }}
        onOpenRole={(roleId) => {
          setGuideRole(roleId);
          setGuideOpen(true);
        }}
      />
    );
  }

  if (room.phase === 'game_over') {
    return (
      <>
        <Results
          room={room}
          onPlayAgain={() => send({ type: 'moderatorResetGame' })}
          onReturn={onLeave}
        />
        {guideOpen && (
          <RoleGuide
            mode={room.isModerator ? 'moderator' : 'player'}
            ownRoleId={room.you.role}
            initialRoleId={room.isModerator ? guideRole : null}
            onClose={() => { setGuideOpen(false); setGuideRole(null); }}
          />
        )}
      </>
    );
  }

  if (room.phase === 'lobby') {
    return (
      <>
        <div className="app">
          <Lobby
            room={room}
            connected={connected}
            copied={copied}
            onCopy={copyInvite}
            onLeave={onLeave}
            send={send}
            moderatorDesk={room.isModerator ? moderatorPanel() : undefined}
          >
            {!room.isModerator && (
              <div className="panel">
                <div className="panel-header">
                  <h2 className="section-heading">Waiting to begin</h2>
                </div>
                <p className="muted">
                  The moderator will configure the roles and deal the cards. Ready up when you are seated.
                </p>
              </div>
            )}
          </Lobby>
        </div>
        {guideOpen && (
          <RoleGuide
            mode="moderator"
            ownRoleId={null}
            initialRoleId={guideRole}
            onClose={() => { setGuideOpen(false); setGuideRole(null); }}
          />
        )}
      </>
    );
  }

  const deaths = room.lastDeaths
    .map((id) => room.players.find((p) => p.id === id)?.nickname ?? id)
    .join(', ');
  const executed = room.lastExecutedId
    ? room.players.find((p) => p.id === room.lastExecutedId)?.nickname ?? room.lastExecutedId
    : null;

  return (
    <div className="app">
      <header className="topbar">
        <div className="row">
          <span className="brand">
            <span className="brand-sigil" aria-hidden="true">W</span>
            {room.roomName}
          </span>
          <span className={`tag ${connected ? 'village' : ''}`}>{connected ? 'Connected' : 'Reconnecting'}</span>
        </div>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <span className="muted">Room</span>
          <span className="room-code">{room.code}</span>
          <button className="small" onClick={copyInvite}>{copied ? 'Copied' : 'Copy invite'}</button>
          {role && (
            <button className="small ghost" onClick={() => setRevealOpen(true)}>View role</button>
          )}
          {room.isModerator && (
            <button className="small ghost" onClick={() => { setGuideRole(null); setGuideOpen(true); }}>
              Role guide
            </button>
          )}
          <button className="small ghost" onClick={onLeave}>Leave</button>
        </div>
      </header>

      <div className="phase-track">
        {PHASES.map((p, index) => (
          <div key={p.key} className={`phase-step${index === activePhase ? ' active' : ''}`}>
            {p.label}
          </div>
        ))}
      </div>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 18, flexWrap: 'wrap' }}>
        <p className="phase-hint" style={{ margin: 0 }}>{PHASE_HINTS[room.phase]}</p>
        <div className="row">
          <span className="tag">Round {room.round}</span>
          {countdown !== null && (
            <span className="timer-box">
              <span className="muted" style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                {countdownLabel}
              </span>
              {countdown}
            </span>
          )}
        </div>
      </div>

      {(deaths || executed) && (
        <div className={`announcement${deaths ? ' danger' : ''}`}>
          <div className="eyebrow">Dawn's decree</div>
          {deaths && <p style={{ margin: '0 0 4px' }}><strong>{deaths}</strong> did not survive the night.</p>}
          {executed && <p style={{ margin: 0 }}><strong>{executed}</strong> was executed by the village.</p>}
        </div>
      )}

      <div className="mobile-tabs">
        <button className={tab === 'stage' ? 'active small' : 'small'} onClick={() => setTab('stage')}>
          {room.isModerator ? 'Moderator' : 'Role & Vote'}
        </button>
        <button className={tab === 'chat' ? 'active small' : 'small'} onClick={() => setTab('chat')}>
          Activity
        </button>
        <button className={tab === 'players' ? 'active small' : 'small'} onClick={() => setTab('players')}>
          Players
        </button>
      </div>

      <div className="layout">
        <div className={tab === 'stage' ? '' : 'pane-hidden'}>
          {role && (
            <div className="panel">
              <div className="panel-header">
                <h2 className="section-heading">Your role</h2>
                <button className="small ghost" onClick={() => setGuideOpen(true)}>Role details</button>
              </div>
              <div className="role-card" data-alignment={role.alignment}>
                <div className="role-card-head">
                  <RolePortrait roleId={role.id} size="lg" />
                  <div>
                    <span className={`tag ${role.alignment}`}>{role.alignment}</span>
                    <h2>{role.name}</h2>
                    <div className="muted">{room.you.team}</div>
                    <p className="role-tagline">{role.tagline}</p>
                  </div>
                </div>
                <p>{role.description}</p>
                <ul className="role-mechanics">
                  {role.mechanics.map((item) => <li key={item}>{item}</li>)}
                </ul>
                <p className="muted" style={{ marginBottom: 0 }}>
                  <strong>Tonight:</strong> {room.you.nightInstructions}
                </p>
              </div>
              {room.you.privateResults.length > 0 && (
                <div style={{ marginTop: 14 }}>
                  <label>What you have seen</label>
                  {room.you.privateResults.map((r, i) => (
                    <div key={i} className="player-row">
                      <strong style={{ flex: 1 }}>
                        {room.players.find((p) => p.id === r.targetId)?.nickname ?? r.targetId}
                      </strong>
                      <span className="tag accent">{r.value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {room.isModerator && moderatorPanel()}
          <VotePanel room={room} onVote={(targetId) => send({ type: 'submitVote', targetId })} />
        </div>

        <div className={tab === 'chat' ? '' : 'pane-hidden'}>
          <ChatPanel
            room={room}
            onSend={(channel, text, recipientId) => send({ type: 'chat', channel, text, recipientId })}
          />
        </div>

        <div className={tab === 'players' ? '' : 'pane-hidden'}>
          <div className="panel">
            <div className="panel-header">
              <h2 className="section-heading">Village roster</h2>
              <span className="muted">{room.players.length} in room</span>
            </div>
            <Roster room={room} onOpenRole={room.isModerator ? (id) => {
              setGuideOpen(true);
              setGuideRole(id);
            } : undefined} />
          </div>
        </div>
      </div>

      {revealOpen && role && (
        <RoleReveal
          roleId={role.id}
          instructions={room.you.nightInstructions}
          onContinue={closeReveal}
        />
      )}

      {guideOpen && (
        <RoleGuide
          mode={room.isModerator ? 'moderator' : 'player'}
          ownRoleId={room.you.role}
          initialRoleId={room.isModerator ? guideRole : null}
          onClose={() => { setGuideOpen(false); setGuideRole(null); }}
        />
      )}
    </div>
  );
}
