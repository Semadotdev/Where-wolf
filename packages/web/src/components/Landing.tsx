import { useState, type FormEvent } from 'react';
import { avatarInitial, avatarStyle, hueForName, loadProfile, saveProfile, type LocalProfile } from '../profile';

interface Props {
  initialCode: string;
  onStart: (nickname: string, code: string | null, roomName?: string) => void;
  resuming: boolean;
}

type Panel = 'create' | 'join' | null;
type Info = 'how' | 'about' | 'profile' | null;

export function Landing({ initialCode, onStart, resuming }: Props) {
  const [profile, setProfile] = useState<LocalProfile>(() => loadProfile());
  const [mode, setMode] = useState<Panel>(initialCode ? 'join' : 'create');
  const [info, setInfo] = useState<Info>(null);
  const [code, setCode] = useState(initialCode);
  const [roomName, setRoomName] = useState('');

  function updateNickname(nickname: string) {
    const next = { ...profile, nickname };
    setProfile(next);
    saveProfile(next);
  }

  function create(event: FormEvent) {
    event.preventDefault();
    if (!profile.nickname.trim()) return;
    saveProfile(profile);
    onStart(profile.nickname.trim(), null, roomName.trim() || undefined);
  }

  function join(event: FormEvent) {
    event.preventDefault();
    if (!profile.nickname.trim() || !code.trim()) return;
    saveProfile(profile);
    onStart(profile.nickname.trim(), code.trim().toUpperCase());
  }

  return (
    <div className="landing">
      <nav className="site-nav">
        <span className="brand">
          <span className="brand-sigil" aria-hidden="true">W</span>
          The Werewolf
        </span>
        <div className="nav-links">
          <button className="nav-link" onClick={() => setInfo('how')}>How to Play</button>
          <button className="nav-link" onClick={() => setInfo('about')}>About</button>
          <button className="profile-chip" onClick={() => setInfo('profile')}>
            <span className="avatar" style={avatarStyle(profile.avatarHue)}>
              {avatarInitial(profile.nickname)}
            </span>
            {profile.nickname.trim() || 'Profile'}
          </button>
        </div>
      </nav>

      <main className="hero">
        <section>
          <div className="eyebrow">A game of secrets &amp; survival</div>
          <h1 className="hero-title">THE WEREWOLF</h1>
          <p className="hero-sub">Trust no one. Survive the night.</p>
          <p className="hero-copy">
            The village sleeps. Hidden among you are werewolves who hunt by moonlight. Take a secret role, read the lies, and decide who can be trusted before dawn.
          </p>
          <div className="hero-actions">
            <button className="primary" onClick={() => { setMode('create'); setInfo(null); }}>
              Create Game
            </button>
            <button onClick={() => { setMode('join'); setInfo(null); }}>
              Join Game
            </button>
          </div>
          <div className="hero-meta">
            <div><strong>3–75</strong><span>Players</span></div>
            <div><strong>11</strong><span>Secret roles</span></div>
            <div><strong>1</strong><span>Human moderator</span></div>
          </div>
        </section>

        <section className="panel hero-card" aria-label={mode === 'join' ? 'Join a game' : 'Create a game'}>
          <div className="eyebrow">{mode === 'join' ? 'Enter the village' : 'Gather the village'}</div>
          <h2>{mode === 'join' ? 'Join Game' : 'Create Game'}</h2>
          <p className="hero-card-sub">
            {mode === 'join' ? 'Enter the room code shared by your moderator.' : 'Choose a name and name your room. You can configure roles once inside.'}
          </p>
          {resuming && <p className="muted">Reconnecting to your last room…</p>}

          <div className="row" style={{ marginBottom: 18 }}>
            <button
              className={mode === 'create' ? 'small active' : 'small'}
              onClick={() => setMode('create')}
              type="button"
            >
              Create Game
            </button>
            <button
              className={mode === 'join' ? 'small active' : 'small'}
              onClick={() => setMode('join')}
              type="button"
            >
              Join Game
            </button>
          </div>

          <div className="field">
            <label htmlFor="nickname">Your name</label>
            <input
              id="nickname"
              value={profile.nickname}
              onChange={(e) => updateNickname(e.target.value)}
              placeholder="e.g. Rowan"
              maxLength={24}
              required
            />
          </div>

          {mode === 'create' ? (
            <form onSubmit={create} className="stack">
              <div className="field">
                <label htmlFor="room-name">Room name (optional)</label>
                <input
                  id="room-name"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="Midnight Hunt"
                  maxLength={40}
                />
              </div>
              <button className="primary" type="submit" disabled={!profile.nickname.trim()}>
                Create Game
              </button>
            </form>
          ) : (
            <form onSubmit={join} className="stack">
              <div className="field">
                <label htmlFor="code">Room code</label>
                <input
                  id="code"
                  className="mono"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="ABCDE"
                  maxLength={8}
                  required
                />
              </div>
              <button className="primary" type="submit" disabled={!profile.nickname.trim() || !code.trim()}>
                Join Game
              </button>
            </form>
          )}
        </section>
      </main>

      {info && (
        <div className="modal-backdrop" onClick={() => setInfo(null)}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="modal-header">
              <div>
                <div className="eyebrow">The Werewolf</div>
                <h2>{info === 'how' ? 'How to Play' : info === 'about' ? 'About' : 'Your Profile'}</h2>
              </div>
              <button className="small ghost" onClick={() => setInfo(null)}>Close</button>
            </div>

            {info === 'how' && (
              <div className="stack">
                <p className="muted">
                  One player acts as the human moderator and secretly deals a role to everyone else. The village and the werewolves play through alternating nights and days.
                </p>
                <div className="panel">
                  <h3>1. Night</h3>
                  <p className="muted">The village sleeps. The moderator privately resolves secret role actions — the werewolves choose a victim, the Seer peeks, the Bodyguard protects, and more.</p>
                </div>
                <div className="panel">
                  <h3>2. Dawn &amp; Discussion</h3>
                  <p className="muted">The deaths are announced. Everyone debates, shares clues, and watches for contradictions. The moderator can set a countdown timer.</p>
                </div>
                <div className="panel">
                  <h3>3. Vote</h3>
                  <p className="muted">Each player casts a secret ballot. The top vote getter is executed — unless the village is outnumbered, or a special role intervenes.</p>
                </div>
                <p className="muted">
                  The village wins when all werewolves are dead. The werewolves win when they reach parity with the remaining villagers.
                </p>
              </div>
            )}

            {info === 'about' && (
              <div className="stack">
                <p className="muted">
                  The Werewolf – Midnight Hunt is an online adaptation of classic social deduction play, built for friends gathering around a screen.
                </p>
                <p className="muted">
                  Roles are dealt privately by a human moderator, chat is separated into Town Square, Wolf Den, and private notes, and all votes stay secret until the moderator closes the ballot.
                </p>
                <p className="muted">
                  Role descriptions are original text. Role portraits are supplied locally for this game.
                </p>
              </div>
            )}

            {info === 'profile' && (
              <div className="stack">
                <p className="muted">Your name and avatar are stored on this device. No account or sign-in is required.</p>
                <div className="row">
                  <span className="avatar" style={avatarStyle(profile.avatarHue)}>
                    {avatarInitial(profile.nickname)}
                  </span>
                  <div>
                    <strong>{profile.nickname.trim() || 'Unnamed'}</strong>
                    <div className="muted" style={{ fontSize: 12 }}>Local profile</div>
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="profile-name">Display name</label>
                  <input
                    id="profile-name"
                    value={profile.nickname}
                    onChange={(e) => updateNickname(e.target.value)}
                    placeholder="e.g. Rowan"
                    maxLength={24}
                  />
                </div>
                <div className="field">
                  <label htmlFor="profile-hue">Avatar color</label>
                  <input
                    id="profile-hue"
                    type="range"
                    min={0}
                    max={359}
                    value={profile.avatarHue}
                    onChange={(e) => {
                      const next = { ...profile, avatarHue: Number(e.target.value) };
                      setProfile(next);
                      saveProfile(next);
                    }}
                  />
                </div>
                <button
                  className="small"
                  onClick={() => {
                    const next = { ...profile, avatarHue: hueForName(profile.nickname || 'Rowan') };
                    setProfile(next);
                    saveProfile(next);
                  }}
                >
                  Randomize color
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
