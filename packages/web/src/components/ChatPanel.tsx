import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ROLES, type ChatChannel, type RoomView } from '@where-wolf/shared';

interface Props {
  room: RoomView;
  onSend: (channel: ChatChannel, text: string, recipientId?: string) => void;
}

export function ChatPanel({ room, onSend }: Props) {
  const [channel, setChannel] = useState<ChatChannel>('town');
  const [text, setText] = useState('');
  const [recipientId, setRecipientId] = useState('');
  const logRef = useRef<HTMLDivElement | null>(null);

  const isWolf = room.you.team === 'werewolf';
  const canSeeWolf = room.isModerator || isWolf;
  const townOpen = room.isModerator || room.phase === 'day_discussion' || room.phase === 'voting' || room.phase === 'game_over';
  const wolfOpen = room.phase === 'night' && canSeeWolf;
  const recipients = room.players.filter((p) => !p.isModerator);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [room.chat.length, channel]);

  const messages = room.chat.filter((m) => m.channel === channel);
  const channelClosed =
    (channel === 'town' && !townOpen) ||
    (channel === 'wolf' && !wolfOpen) ||
    (channel === 'private' && (!room.isModerator || !recipientId));
  const sendDisabled = channelClosed || !text.trim();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (sendDisabled) return;
    onSend(channel, text.trim(), channel === 'private' ? recipientId : undefined);
    setText('');
  }

  return (
    <div className="panel">
      <div className="panel-header">
        <h2 className="section-heading">Activity log</h2>
        <span className="muted">Round {room.round}</span>
      </div>
      {(room.lastDeaths.length > 0 || room.lastExecutedId) && (
        <div className="action-row" style={{ marginBottom: 12 }}>
          <strong>Village chronicle</strong>
          {room.lastDeaths.length > 0 && (
            <span className="muted">
              Lost at night: {room.lastDeaths.map((id) => room.players.find((p) => p.id === id)?.nickname ?? id).join(', ')}
            </span>
          )}
          {room.lastExecutedId && (
            <span className="muted">
              Executed by vote: {room.players.find((p) => p.id === room.lastExecutedId)?.nickname ?? room.lastExecutedId}
            </span>
          )}
        </div>
      )}
      <div className="chat-tabs">
        <button className={channel === 'town' ? 'active small' : 'small'} onClick={() => setChannel('town')}>
          Town Square
        </button>
        {canSeeWolf && (
          <button className={channel === 'wolf' ? 'active small' : 'small'} onClick={() => setChannel('wolf')}>
            Wolf Den
          </button>
        )}
        <button className={channel === 'private' ? 'active small' : 'small'} onClick={() => setChannel('private')}>
          Private
        </button>
      </div>
      <div className="chat-log" ref={logRef}>
        {messages.length === 0 && <p className="muted">No messages here yet.</p>}
        {messages.map((m) => (
          <div key={m.id} className={`chat-msg${m.channel === 'private' ? ' private' : ''}`}>
            <span className="author">{m.authorName}:</span>
            {m.text}
          </div>
        ))}
      </div>
      {channel === 'private' && room.isModerator && (
        <div className="field">
          <label htmlFor="note-recipient">Send privately to</label>
          <select id="note-recipient" value={recipientId} onChange={(e) => setRecipientId(e.target.value)}>
            <option value="">Choose a player…</option>
            {recipients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nickname}
                {p.role ? ` (${ROLES[p.role].name})` : ''}
              </option>
            ))}
          </select>
        </div>
      )}
      <form onSubmit={submit} className="row">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            channel === 'town' && !townOpen
              ? 'Town Square is quiet at night'
              : channel === 'wolf' && !wolfOpen
                ? 'The Wolf Den opens at night'
                : channel === 'private' && !room.isModerator
                  ? 'Private messages from the moderator appear here'
                  : 'Write a message…'
          }
          maxLength={500}
          disabled={channelClosed}
        />
        <button className="primary" type="submit" disabled={sendDisabled}>
          Send
        </button>
      </form>
    </div>
  );
}
