# The Werewolf – Midnight Hunt

An online multiplayer social deduction game played in the browser with a human moderator, secret roles, and a midnight forest atmosphere. Supports 3–75 playing players plus a moderator.

## Running locally

```bash
npm install
npm run build
npm start -w @where-wolf/server
```

Open `http://localhost:3001`. For development with hot reload:

```bash
npm run dev
```

Then open `http://localhost:5173` (Vite proxies `/ws` to the server on port 3001).

## Deploying to Vercel

Import the repo as a **single project** with Root Directory `.` (do not split into Services or separate projects). `vercel.json` builds the web app into `packages/web/dist`, serves it statically, and routes `/ws` and `/health` to the `api/ws.ts` Node Function using Fluid compute WebSockets.

Room state is held in memory on the Function instance that accepted the connections. If Vercel scales to multiple instances, recycles an instance, or reaches the Function's maximum duration (300s on Hobby, up to 800s on Pro), connections close and the client reconnects via its resume token — but a reconnect landing on a different instance will not find the old room. Keep games short and on a single instance, or back room state with an external store for multi-instance reliability.

## Playing

1. One player creates a room and shares the room code or invite link.
2. Friends join with a nickname. The host picks the player count and role setup, then deals roles.
3. Each player sees only their own role on their device; the moderator sees the full roster and runs the phases.
4. At night the moderator records night actions in order, delivers private visions to the Seer, and announces deaths. Werewolves can talk in the Wolf Den.
5. During the day everyone talks in Town Square, then votes. Ballots stay secret until the moderator closes the vote.
6. Win conditions are evaluated automatically; the moderator can also declare a winner or start a new game in the same room.

## Architecture

- `packages/shared` — Zod message schemas, role catalog, setup generator, night action ordering, vote tallying, and win conditions.
- `packages/server` — authoritative WebSocket server. Holds room state in memory, projects a private view per player, enforces chat/vote/night authorization, and serves the built web app.
- `packages/web` — React + Vite responsive UI with a mobile tab layout and a moderator dashboard.

Guest identity is a token stored in `localStorage`; reconnecting restores the same player and private view. Your display name and avatar color are stored locally as a profile. Rooms expire after 30 minutes without connected players.

## Verification

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Roles

Villager, Werewolf, Seer, Witch, Hunter, Bodyguard, Apprentice Seer, Beholder, Lycan, Sorceress, and Mayor. Descriptions are original text and the setup is customizable in the lobby.
