import { useState } from 'react';
import { ROLES, type RoleId } from '@where-wolf/shared';
import { roleArt } from '../roleArt';

interface Props {
  roleId: RoleId;
  instructions: string | null;
  onContinue: () => void;
}

export function RoleReveal({ roleId, instructions, onContinue }: Props) {
  const [flipped, setFlipped] = useState(false);
  const [failed, setFailed] = useState(false);
  const role = ROLES[roleId];

  return (
    <div className="reveal-backdrop" role="dialog" aria-modal="true" aria-label="Your secret role">
      <div className="reveal-stage">
        <div className="eyebrow">Your secret role · Keep it hidden</div>
        <p className="reveal-prompt">
          {flipped ? 'Memorize your role before entering the village.' : 'Tap the card to reveal your role.'}
        </p>
        <div className="reveal-card-space">
          <div
            className={`reveal-card${flipped ? ' flipped' : ''}`}
            onClick={() => setFlipped(true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFlipped(true);
              }
            }}
            role="button"
            tabIndex={0}
            aria-label={flipped ? role.name : 'Reveal your role'}
          >
            <div className="reveal-face front">
              <div className="reveal-seal" aria-hidden="true">W</div>
              <h2 style={{ textTransform: 'uppercase', letterSpacing: '0.14em' }}>The Werewolf</h2>
              <p className="muted" style={{ marginTop: 12, fontSize: 13 }}>Only you may see this card</p>
            </div>
            <div className="reveal-face back" data-alignment={role.alignment}>
              <div className="reveal-portrait">
                {failed ? (
                  <span className={`seal ${role.alignment}`} aria-hidden="true">
                    {role.alignment === 'werewolf' ? 'W' : role.alignment === 'village' ? 'V' : 'F'}
                  </span>
                ) : (
                  <img src={roleArt(roleId)} alt={`${role.name} portrait`} onError={() => setFailed(true)} />
                )}
              </div>
              <div className="reveal-role-body">
                <span className={`tag ${role.alignment}`}>{role.alignment}</span>
                <h2>{role.name}</h2>
                <p className="role-tagline">{role.tagline}</p>
                <p>{role.description}</p>
                {instructions && <p><strong>Tonight:</strong> {instructions}</p>}
              </div>
            </div>
          </div>
        </div>
        {flipped && (
          <button className="primary" onClick={onContinue}>
            Enter the Village
          </button>
        )}
      </div>
    </div>
  );
}
