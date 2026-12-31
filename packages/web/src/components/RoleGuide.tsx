import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ALIGNMENT_LABELS,
  NIGHT_ACTION_LABELS,
  NIGHT_ACTION_ORDER,
  ROLES,
  ROLE_IDS,
  type Alignment,
  type RoleDefinition,
  type RoleId
} from '@where-wolf/shared';
import { RolePortrait } from './RolePortrait';

interface Props {
  mode: 'moderator' | 'player';
  ownRoleId?: RoleId | null;
  initialRoleId?: RoleId | null;
  onClose: () => void;
}

const ALIGNMENTS: Array<Alignment | 'all'> = ['all', 'village', 'werewolf'];

export function RoleGuide({ mode, ownRoleId = null, initialRoleId = null, onClose }: Props) {
  const [alignment, setAlignment] = useState<Alignment | 'all'>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<RoleId | null>(initialRoleId);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ROLE_IDS.filter((id) => {
      const role = ROLES[id];
      if (alignment !== 'all' && role.alignment !== alignment) return false;
      if (!q) return true;
      return (
        role.name.toLowerCase().includes(q) ||
        role.tagline.toLowerCase().includes(q) ||
        role.description.toLowerCase().includes(q) ||
        role.nightActionLabel.toLowerCase().includes(q)
      );
    });
  }, [alignment, query]);

  const detail: RoleDefinition | null =
    mode === 'player' ? (ownRoleId ? ROLES[ownRoleId] : null) : selected ? ROLES[selected] : null;

  return (
    <div className="guide-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="guide-dialog" role="dialog" aria-modal="true" aria-labelledby="role-guide-title">
        <div className="guide-header">
          <div>
            <div className="eyebrow">{mode === 'moderator' ? 'Moderator reference' : 'Your role'}</div>
            <h2 id="role-guide-title">{mode === 'moderator' ? 'Role guide' : detail ? detail.name : 'Role details'}</h2>
          </div>
          <button ref={closeRef} className="small ghost" onClick={onClose} aria-label="Close role guide">
            Close
          </button>
        </div>

        {mode === 'moderator' && !detail && (
          <div className="guide-controls">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search roles…"
              aria-label="Search roles"
            />
            <div className="guide-filters" role="group" aria-label="Filter by alignment">
              {ALIGNMENTS.map((value) => (
                <button
                  key={value}
                  className={`small${alignment === value ? ' active' : ' ghost'}`}
                  onClick={() => setAlignment(value)}
                >
                  {value === 'all' ? 'All' : ALIGNMENT_LABELS[value]}
                </button>
              ))}
            </div>
          </div>
        )}

        {detail ? (
          <div className="guide-detail" data-alignment={detail.alignment}>
            {mode === 'moderator' && (
              <button className="small ghost guide-back" onClick={() => setSelected(null)}>
                ← All roles
              </button>
            )}
            <div className="guide-detail-head">
              <RolePortrait roleId={detail.id} size="lg" />
              <div>
                <div className="row" style={{ gap: 8, marginBottom: 6 }}>
                  <span className={`tag ${detail.alignment}`}>{ALIGNMENT_LABELS[detail.alignment]}</span>
                  <span className="tag">{NIGHT_ACTION_LABELS[detail.nightAction]}</span>
                </div>
                <h3>{detail.name}</h3>
                <p className="muted" style={{ margin: 0 }}>{detail.tagline}</p>
              </div>
            </div>
            <div className="guide-detail-body">
              <section>
                <h4>Who you are</h4>
                <p>{detail.description}</p>
              </section>
              <section>
                <h4>Team goal</h4>
                <p>{detail.teamGoal}</p>
              </section>
              <section>
                <h4>Night action</h4>
                <p><strong>{detail.nightActionLabel}</strong> — {detail.nightInstructions}</p>
              </section>
              <section>
                <h4>How it works</h4>
                <ul>
                  {detail.mechanics.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
              {mode === 'moderator' && (
                <section className="guide-tip">
                  <h4>Moderator tip</h4>
                  <p>{detail.moderatorTip}</p>
                </section>
              )}
              <div className="muted guide-order">
                Resolution order: {NIGHT_ACTION_ORDER[detail.nightAction]}
                {detail.uses != null && ` · Uses: ${detail.uses}`}
                {detail.partingShot && ' · Has a final shot'}
                {detail.voteWeight && detail.voteWeight > 1 && ` · Vote weight: ${detail.voteWeight}`}
              </div>
            </div>
          </div>
        ) : (
          <div className="guide-grid">
            {filtered.map((id) => {
              const role = ROLES[id];
              return (
                <button key={id} className="guide-card" data-alignment={role.alignment} onClick={() => setSelected(id)}>
                  <RolePortrait roleId={id} size="md" />
                  <div className="guide-card-body">
                    <strong>{role.name}</strong>
                    <span className={`tag ${role.alignment}`}>{ALIGNMENT_LABELS[role.alignment]}</span>
                    <span className="muted">{role.tagline}</span>
                  </div>
                </button>
              );
            })}
            {filtered.length === 0 && <p className="muted">No roles match that search.</p>}
          </div>
        )}
      </div>
    </div>
  );
}
