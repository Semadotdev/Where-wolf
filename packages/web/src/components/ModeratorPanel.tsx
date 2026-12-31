import { useEffect, useState } from 'react';
import {
  ALIGNMENT_LABELS,
  generateSetup,
  NIGHT_ACTION_ORDER,
  ROLES,
  ROLE_IDS,
  validateRoleConfig,
  type ClientMessage,
  type RoleId,
  type RoomView,
  type Winner
} from '@where-wolf/shared';
import { Roster } from './Roster';
import { RolePortrait } from './RolePortrait';

interface Props {
  room: RoomView;
  send: (msg: ClientMessage) => void;
  onOpenRole?: (roleId: RoleId) => void;
  onOpenGuide?: () => void;
}

interface NightDraft {
  targetId: string;
  result: string;
}

export function ModeratorPanel({ room, send, onOpenRole, onOpenGuide }: Props) {
  const [drafts, setDrafts] = useState<Record<string, NightDraft>>({});
  const [deaths, setDeaths] = useState<string[]>([]);
  const [executionOverride, setExecutionOverride] = useState<string>('auto');
  const [discussionMinutes, setDiscussionMinutes] = useState<string>('default');
  const [partingTarget, setPartingTarget] = useState<string>('');
  const [declaredWinner, setDeclaredWinner] = useState<Winner>('village');

  const livingTargets = room.players.filter((p) => p.alive && !p.isModerator);
  const nightActors = room.players
    .filter((p) => p.alive && !p.isModerator && p.role && ROLES[p.role].nightAction !== 'none')
    .sort((a, b) => NIGHT_ACTION_ORDER[ROLES[a.role!].nightAction] - NIGHT_ACTION_ORDER[ROLES[b.role!].nightAction]);

  useEffect(() => {
    const next: Record<string, NightDraft> = {};
    for (const action of room.nightActions) {
      next[action.actorId] = { targetId: action.targetId ?? '', result: action.result ?? '' };
    }
    setDrafts(next);
  }, [room.nightActions]);

  useEffect(() => {
    setDeaths(room.predictedDeaths);
  }, [room.predictedDeaths.join(',')]);

  useEffect(() => {
    setExecutionOverride('auto');
    setPartingTarget('');
  }, [room.phase]);

  function setDraft(actorId: string, patch: Partial<NightDraft>) {
    setDrafts((prev) => ({ ...prev, [actorId]: { targetId: '', result: '', ...prev[actorId], ...patch } }));
  }

  function saveNightAction(actor: RoomView['players'][number]) {
    const role = actor.role ? ROLES[actor.role] : null;
    if (!role || role.nightAction === 'none') return;
    const draft = drafts[actor.id];
    if (!draft?.targetId) return;
    send({
      type: 'moderatorNightAction',
      actorId: actor.id,
      action: role.nightAction,
      targetId: draft.targetId,
      result: role.nightAction === 'peek' ? draft.result || undefined : undefined
    });
  }

  function updateTimers(patch: { skillSeconds?: number; accusationSeconds?: number }) {
    send({
      type: 'configure',
      playerLimit: room.playerLimit,
      roleIds: room.roleConfig,
      roomName: room.roomName,
      ...patch
    });
  }

  function changeRoleCount(roleId: RoleId, delta: number) {
    const counts = new Map<RoleId, number>();
    for (const id of room.roleConfig) counts.set(id, (counts.get(id) ?? 0) + 1);
    const next = (counts.get(roleId) ?? 0) + delta;
    if (next < 0) return;
    counts.set(roleId, next);
    const roles: RoleId[] = [];
    for (const id of ROLE_IDS) {
      for (let i = 0; i < (counts.get(id) ?? 0); i++) roles.push(id);
    }
    if (validateRoleConfig(roles, roles.length)) return;
    send({ type: 'configure', playerLimit: roles.length, roleIds: roles });
  }

  const roleCounts = new Map<RoleId, number>();
  for (const id of room.roleConfig) roleCounts.set(id, (roleCounts.get(id) ?? 0) + 1);

  return (
    <div className="panel">
      <div className="panel-header">
        <h3>Moderator desk</h3>
        <div className="row" style={{ gap: 8 }}>
          <span className="tag">Only you see this</span>
          {onOpenGuide && (
            <button className="small ghost" onClick={onOpenGuide}>
              Role guide
            </button>
          )}
        </div>
      </div>

      {room.phase === 'lobby' && room.isModerator && (
        <div className="stack">
          <div className="row">
            <div style={{ flex: 1 }}>
              <label htmlFor="player-limit">Playing players</label>
              <input
                id="player-limit"
                type="number"
                min={3}
                max={75}
                value={room.playerLimit}
                onChange={(e) => {
                  const limit = Number(e.target.value);
                  if (limit >= 3 && limit <= 75) {
                    const roles = generateSetup(limit);
                    send({ type: 'configure', playerLimit: limit, roleIds: roles });
                  }
                }}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label htmlFor="moderator-pick">Host / Moderator (transfers the dashboard)</label>
              <select
                id="moderator-pick"
                value={room.moderatorId}
                onChange={(e) => send({ type: 'moderatorAssign', playerId: e.target.value })}
              >
                {room.players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nickname}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="row">
            <div style={{ flex: 1 }}>
              <label htmlFor="skill-timer">Skill timer (minutes, 0 = off)</label>
              <input
                id="skill-timer"
                type="number"
                min={0}
                max={60}
                value={room.skillSeconds / 60}
                onChange={(e) => {
                  const minutes = Number(e.target.value);
                  if (Number.isFinite(minutes) && minutes >= 0 && minutes <= 60) {
                    updateTimers({ skillSeconds: minutes * 60 });
                  }
                }}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label htmlFor="accusation-timer">Accusation timer (minutes, 0 = off)</label>
              <input
                id="accusation-timer"
                type="number"
                min={0}
                max={60}
                value={room.accusationSeconds / 60}
                onChange={(e) => {
                  const minutes = Number(e.target.value);
                  if (Number.isFinite(minutes) && minutes >= 0 && minutes <= 60) {
                    updateTimers({ accusationSeconds: minutes * 60 });
                  }
                }}
              />
            </div>
          </div>
          <div>
            <label>Role setup ({room.roleConfig.length} roles)</label>
            <div className="setup-list">
              {ROLE_IDS.map((id) => (
                <div key={id} className="setup-item setup-role" data-alignment={ROLES[id].alignment}>
                  <RolePortrait roleId={id} size="xs" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong>{ROLES[id].name}</strong>
                    <div className="muted setup-sub">{ALIGNMENT_LABELS[ROLES[id].alignment]} · {ROLES[id].nightActionLabel}</div>
                  </div>
                  {onOpenRole && (
                    <button
                      className="small ghost"
                      onClick={() => onOpenRole(id)}
                      aria-label={`View ${ROLES[id].name} details`}
                      title={`View ${ROLES[id].name} details`}
                    >
                      Info
                    </button>
                  )}
                  <div className="row">
                    <button
                      className="small"
                      onClick={() => changeRoleCount(id, -1)}
                      disabled={(roleCounts.get(id) ?? 0) === 0}
                      aria-label={`Remove ${ROLES[id].name}`}
                    >
                      −
                    </button>
                    <span className="count">{roleCounts.get(id) ?? 0}</span>
                    <button
                      className="small"
                      onClick={() => changeRoleCount(id, 1)}
                      aria-label={`Add ${ROLES[id].name}`}
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <button
            className="primary"
            onClick={() => send({ type: 'startGame' })}
            disabled={room.players.length - 1 !== room.roleConfig.length}
          >
            Deal roles and begin
          </button>
        </div>
      )}

      {room.pendingPartingShot && (
        <div className="action-row" style={{ marginBottom: 14 }}>
          <strong>Final shot</strong>
          <p className="muted" style={{ margin: 0 }}>
            {room.players.find((p) => p.id === room.pendingPartingShot)?.nickname} can take one player with them.
          </p>
          <select value={partingTarget} onChange={(e) => setPartingTarget(e.target.value)}>
            <option value="">Skip the shot</option>
            {livingTargets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nickname}
              </option>
            ))}
          </select>
          <button
            onClick={() =>
              send({ type: 'moderatorPartingShot', hunterId: room.pendingPartingShot!, targetId: partingTarget || undefined })
            }
          >
            Resolve final shot
          </button>
        </div>
      )}

      {room.phase === 'night' && (
        <div className="stack">
          <div>
            <label>Night actions (in resolution order)</label>
            <div className="action-grid">
              {nightActors.map((actor, index) => {
                const role = ROLES[actor.role!];
                const draft = drafts[actor.id] ?? { targetId: '', result: '' };
                const saved = room.nightActions.find((a) => a.actorId === actor.id);
                return (
                  <div key={actor.id} className="action-row action-card" data-alignment={role.alignment}>
                    <div className="action-card-head">
                      <span className="order-badge">{index + 1}</span>
                      <RolePortrait roleId={role.id} size="sm" />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                          <strong>{actor.nickname}</strong>
                          {saved && <span className="tag village">Recorded</span>}
                        </div>
                        <div className="muted">
                          {role.name} · {role.nightActionLabel}
                        </div>
                      </div>
                      {onOpenRole && (
                        <button
                          className="small ghost"
                          onClick={() => onOpenRole(role.id)}
                          aria-label={`View ${role.name} guide`}
                          title={`View ${role.name} guide`}
                        >
                          Info
                        </button>
                      )}
                    </div>
                    <select
                      value={draft.targetId}
                      onChange={(e) => setDraft(actor.id, { targetId: e.target.value })}
                      aria-label={`${role.name} target`}
                    >
                      <option value="">Choose a target…</option>
                      {livingTargets.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nickname}
                        </option>
                      ))}
                    </select>
                    {role.nightAction === 'peek' && (
                      <select
                        value={draft.result}
                        onChange={(e) => setDraft(actor.id, { result: e.target.value })}
                        aria-label={`${role.name} result`}
                      >
                        <option value="">Enter result…</option>
                        {role.reveal === 'role'
                          ? ROLE_IDS.map((id) => (
                              <option key={id} value={ROLES[id].name}>
                                {ROLES[id].name}
                              </option>
                            ))
                          : (['Village', 'Werewolf', 'Neutral'] as const).map((a) => (
                              <option key={a} value={a}>
                                {a}
                              </option>
                            ))}
                      </select>
                    )}
                    <div className="row">
                      <button
                        className="small primary"
                        onClick={() => saveNightAction(actor)}
                        disabled={!draft.targetId || (role.nightAction === 'peek' && !draft.result)}
                      >
                        {saved ? 'Update' : 'Record'}
                      </button>
                      {saved && (
                        <button
                          className="small ghost"
                          onClick={() => send({ type: 'moderatorClearNightAction', actorId: actor.id })}
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div>
            <label>Who dies before dawn</label>
            <div className="setup-list">
              {livingTargets.map((p) => (
                <label key={p.id} className="setup-item" style={{ textTransform: 'none', letterSpacing: 0, margin: 0 }}>
                  {p.role && <RolePortrait roleId={p.role} size="xs" />}
                  <span style={{ flex: 1 }}>{p.nickname}</span>
                  <input
                    type="checkbox"
                    style={{ width: 'auto' }}
                    checked={deaths.includes(p.id)}
                    onChange={(e) =>
                      setDeaths((prev) =>
                        e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id)
                      )
                    }
                  />
                </label>
              ))}
            </div>
          </div>
          <button className="primary" onClick={() => send({ type: 'moderatorResolveNight', deaths })}>
            Announce dawn
          </button>
        </div>
      )}

      {room.lastVoteTally && room.phase !== 'lobby' && (
        <div className="action-row" style={{ marginBottom: 14 }}>
          <strong>Last vote tally</strong>
          {Object.entries(room.lastVoteTally).length === 0 && <span className="muted">No votes cast.</span>}
          {Object.entries(room.lastVoteTally).map(([id, count]) => (
            <div key={id} className="row" style={{ justifyContent: 'space-between' }}>
              <span>{room.players.find((p) => p.id === id)?.nickname ?? id}</span>
              <span className="mono">{count}</span>
            </div>
          ))}
          {room.lastExecutedId && (
            <span className="muted">
              Executed: {room.players.find((p) => p.id === room.lastExecutedId)?.nickname}
            </span>
          )}
        </div>
      )}

      {room.phase === 'day_discussion' && (
        <div className="stack">
          {room.lastDeaths.length > 0 && (
            <p className="muted">
              Last night:{' '}
              <strong>
                {room.lastDeaths.map((id) => room.players.find((p) => p.id === id)?.nickname ?? id).join(', ')}
              </strong>{' '}
              died.
            </p>
          )}
          {room.discussionDeadline === null ? (
            <div className="row">
              <select
                id="discussion-timer"
                value={discussionMinutes}
                onChange={(e) => setDiscussionMinutes(e.target.value)}
              >
                <option value="default">Room setting ({room.accusationSeconds / 60} min)</option>
                <option value="0">No timer</option>
                <option value="2">2 minutes</option>
                <option value="5">5 minutes</option>
                <option value="10">10 minutes</option>
              </select>
              <button onClick={() => send({
                type: 'moderatorOpenDiscussion',
                durationSeconds: discussionMinutes === 'default'
                  ? undefined
                  : discussionMinutes === '0'
                    ? null
                    : Number(discussionMinutes) * 60
              })}>
                Open discussion
              </button>
            </div>
          ) : (
            <p className="muted">Discussion timer is running. Voting opens automatically when it ends.</p>
          )}
          <button className="primary" onClick={() => send({ type: 'moderatorOpenVote' })}>
            Open voting
          </button>
        </div>
      )}

      {room.phase === 'voting' && (
        <div className="stack">
          <p className="muted">{room.ballotsCast} of {livingTargets.length} ballots cast. Ballots stay secret until you close the vote.</p>
          <div className="row">
            <select value={executionOverride} onChange={(e) => setExecutionOverride(e.target.value)} style={{ flex: 1 }}>
              <option value="auto">Execute the top vote getter (auto)</option>
              <option value="none">No execution</option>
              {livingTargets.map((p) => (
                <option key={p.id} value={p.id}>
                  Execute {p.nickname}
                </option>
              ))}
            </select>
            <button
              className="primary"
              onClick={() => {
                if (executionOverride === 'auto') send({ type: 'moderatorCloseVote' });
                else send({ type: 'moderatorCloseVote', executedId: executionOverride === 'none' ? null : executionOverride });
              }}
            >
              Close vote
            </button>
          </div>
        </div>
      )}

      {room.phase === 'game_over' && (
        <button className="primary" onClick={() => send({ type: 'moderatorResetGame' })}>
          Deal a new game
        </button>
      )}

      {room.phase !== 'lobby' && (
        <details className="mod-roster" open>
          <summary>Village roster & secret roles</summary>
          <Roster room={room} onOpenRole={onOpenRole} />
        </details>
      )}

      {room.phase !== 'lobby' && room.phase !== 'game_over' && (
        <div className="row" style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
          <select value={declaredWinner} onChange={(e) => setDeclaredWinner(e.target.value as Winner)} style={{ flex: 1 }}>
            <option value="village">Village wins</option>
            <option value="werewolf">Werewolves win</option>
          </select>
          <button className="danger" onClick={() => send({ type: 'moderatorDeclareWinner', winner: declaredWinner })}>
            End game
          </button>
        </div>
      )}
    </div>
  );
}
