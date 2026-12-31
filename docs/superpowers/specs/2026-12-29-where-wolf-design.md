# Where Wolf — Design Spec

Date: 2026-12-29
Status: Approved

## Goal

An online multiplayer web adaptation of Ultimate Werewolf with a human moderator, built as an end-to-end playable prototype.

## Decisions

- Online multiplayer, responsive web app (mobile and desktop browsers).
- Human moderator drives phases and outcomes; server is authoritative for hidden state.
- Built-in text chat (town square, wolf den, private moderator notes); voice handled externally.
- Core roster of ~14 original-text roles on a data-driven catalog.
- Guest nickname + short room code / share link; no accounts.
- First milestone: playable end-to-end prototype.
- Stack chosen by implementer: TypeScript + React/Vite + Node `ws`, npm workspaces.

## Architecture

### `shared/`
- Discriminated-union message types and Zod schemas for client→server and server→client messages.
- Data-driven role catalog: id, name, alignment, night order, ability description, team visibility.
- Setup generator: given player count and optional role config, produce a balanced assignment.
- Phase state machine and win-condition evaluator, including Hunter's parting shot.

### `server/`
- Single Node process with `ws`, in-memory `Map<RoomCode, GameState>` and TTL cleanup.
- Session tokens map to stable `PlayerId` for reconnect.
- Projects a personalized private view per recipient; hidden fields (other players' roles, ballots before reveal, unrevealed night results) never leave the server.
- Enforces channel access by phase and role.
- Moderator actions drive transitions; server validates and applies them.

### `web/`
- React + Vite + TypeScript SPA, mobile-first dark campfire-at-night theme.
- Lobby: create room, configure role count, join by code/link with nickname.
- Player view: role card, team/night instructions, phase banner, chat channels, night action and vote UI.
- Moderator dashboard: full assignment grid, player status, phase controls, night action entry, death announcements, vote reveal, win confirmation.

## Game Flow

1. Lobby: host creates room, shares code/link, players join with nicknames.
2. Deal: server assigns roles; players see only their own; moderator sees all.
3. Night: wolf team channel opens; moderator calls night roles in order and submits targets/outcomes; server applies effects and privately notifies affected players.
4. Day: moderator announces deaths and opens town-square chat (timed or freeform).
5. Vote: players submit ballots; server tallies secretly; moderator opens the result. Ties produce no execution; moderator may call a runoff.
6. Resolution: win conditions evaluated and suggested to moderator; moderator confirms and may start a new game in the same room.

## Chat Channels

- Town Square: all players, day phase (or when moderator opens it).
- Wolf Den: werewolves only, night phase.
- Private note: moderator to a single player.

## Error Handling

- Reconnect restores identity and current private view via session token; idle rooms expire.
- Absent players abstain; moderator disconnect pauses phase progression until return.
- All messages validated with Zod and authorized for room, phase, and role; typed errors never leak hidden state; no secrets logged.

## Testing

- Unit tests for setup generator, night order, phase transitions, win conditions.
- WS integration tests for private-view isolation, chat channel isolation, moderator flow, vote tally, reconnect.
- Manual multi-tab smoke test of a complete game.
- Typecheck, lint, and test run before completion.
