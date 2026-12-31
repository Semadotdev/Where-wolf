import { useState } from 'react';
import type { RoomView } from '@where-wolf/shared';

interface Props {
  room: RoomView;
  onVote: (targetId: string | null) => void;
}

export function VotePanel({ room, onVote }: Props) {
  const [pending, setPending] = useState<string | null | undefined>(undefined);
  if (!room.you.canVote) return null;
  const targets = room.players.filter((p) => p.alive && !p.isModerator && p.id !== room.you.id);
  const selected = pending === undefined ? room.you.yourVote : pending;
  const cast = room.ballotsCast;
  const total = Math.max(1, room.players.filter((p) => p.alive && !p.isModerator).length);

  function confirm() {
    if (selected === undefined) return;
    onVote(selected);
    setPending(undefined);
  }

  return (
    <div className="panel">
      <div className="panel-header">
        <h2 className="section-heading">Cast your vote</h2>
        <span className="muted">Secret ballot</span>
      </div>
      <div className="vote-progress">
        {cast} of {total} ballots cast · your choice stays hidden
      </div>
      <div className="vote-progress-bar" aria-hidden="true">
        <span style={{ width: `${Math.min(100, Math.round((cast / total) * 100))}%` }} />
      </div>
      <div className="stack">
        {targets.map((p) => (
          <button
            key={p.id}
            className={`vote-option${selected === p.id ? ' selected' : ''}`}
            onClick={() => setPending(p.id)}
          >
            <span>{p.nickname}</span>
            {room.you.yourVote === p.id && <span className="tag accent">Your vote</span>}
          </button>
        ))}
        <button
          className={`ghost${selected === null ? ' selected' : ''}`}
          onClick={() => setPending(null)}
        >
          Abstain
        </button>
        <button
          className="primary"
          onClick={confirm}
          disabled={selected === undefined}
        >
          Confirm vote
        </button>
      </div>
    </div>
  );
}
