# Avalon Game Helper

A web application for assigning roles in **The Resistance: Avalon** board game. Players join a shared room, the host starts the game, and each person sees only the information their role allows — in a private, hidden view on their own device.

> **Note:** This is a helper app for role assignment only. You still need the physical board game to play!

---

## Tech Stack

| Layer | Choice |
|---|---|
| API Framework | Hono (runs on Cloudflare Workers) |
| Database | Cloudflare D1 (SQLite at the edge) |
| ORM | Drizzle ORM |
| Cache | Workers KV (polling cache + role cache) |
| Frontend | Svelte 5 + Vite (static SPA) |
| Language | TypeScript (strict) |
| Hosting | Cloudflare Pages |
| Dev/Deploy CLI | Wrangler |

No WebSockets — polling every 2 seconds works fine for 5–10 players.

---

## Features

- **Room-based gameplay** — Create or join rooms with 6-character codes
- **Automatic role assignment** — Roles randomly assigned per player count (5–10)
- **Custom role selection** — Host can override the default role set
- **Rule-compliant visibility** — Each player sees exactly what their role permits
- **Secure role viewing** — Role is hidden by default; player taps to reveal on their own screen
- **End-game reveal** — Host reveals all roles at the end of the session
- **Mobile-friendly** — Works on any device with a browser

---

## Supported Roles

### Good
| Role | What they know |
|---|---|
| **Merlin** | Knows all evil players except Mordred |
| **Percival** | Knows Merlin and Morgana, but not which is which |
| **Loyal Servant of Arthur** | No special information |

### Evil
| Role | What they know |
|---|---|
| **Assassin** | Knows other evil players (not Oberon); can assassinate Merlin |
| **Morgana** | Appears as Merlin to Percival; knows other evil players (not Oberon) |
| **Mordred** | Hidden from Merlin; knows other evil players (not Oberon) |
| **Oberon** | Isolated — doesn't know other evil players and they don't know him |
| **Minion of Mordred** | Knows other evil players (not Oberon) |

---

## Default Role Configurations

| Players | Roles |
|---------|-------|
| 5 | Merlin, 2× Loyal Servant, Assassin, Minion |
| 6 | Merlin, 3× Loyal Servant, Assassin, Minion |
| 7 | Merlin, Percival, 2× Loyal Servant, Assassin, Morgana, Minion |
| 8 | Merlin, Percival, 3× Loyal Servant, Assassin, Morgana, Minion |
| 9 | Merlin, Percival, 3× Loyal Servant, Assassin, Morgana, Mordred, Minion |
| 10 | Merlin, Percival, 3× Loyal Servant, Assassin, Morgana, Mordred, Oberon, Minion |

---

## Project Structure

```
avalon/
├── worker/
│   ├── index.ts              # Hono app entry + bindings type
│   └── routes/
│       └── rooms.ts          # All /api/rooms/* routes
├── src/
│   ├── main.ts               # SPA entry point (Svelte mount)
│   ├── App.svelte            # Hash-based router (4 routes)
│   ├── pages/
│   │   ├── Home.svelte       # Create / join room
│   │   ├── Lobby.svelte      # Waiting room + player list
│   │   ├── Role.svelte       # Private role reveal
│   │   └── AllRoles.svelte   # Post-game summary
│   └── lib/
│       ├── types.ts          # Domain types (Room, PlayerRoleView, …)
│       ├── schema.ts         # Drizzle table definitions (source of truth)
│       ├── game.ts           # Role definitions, assignment, visibility
│       ├── db.ts             # Drizzle query helpers
│       └── cache.ts          # KV read/write helpers
├── drizzle/
│   └── 0000_initial.sql      # Initial DB migration (committed)
├── public/
│   └── favicon.svg
├── index.html
├── worker-configuration.d.ts # Env interface (re-generate with `npm run types`)
├── drizzle.config.ts
├── wrangler.toml
├── vite.config.ts
├── tsconfig.json
├── tsconfig.worker.json
├── package.json
├── .env.example
└── .gitignore
```

---

## Getting Started

Requires Docker with the Compose plugin. No local Node.js installation needed.

### First-time setup

```bash
# 1. Install dependencies into each service's named volume
docker compose run --rm worker npm install
docker compose run --rm frontend npm install

# 2. Apply the DB migration
docker compose run --rm worker npx wrangler d1 execute DB --local --file drizzle/0000_initial.sql

# 3. Start the app
docker compose up -d

# 4. Open the app
open http://localhost:5173
```

> After `docker compose down -v` (which wipes volumes), repeat all steps.

### Startup

```bash
docker compose up          # foreground — logs stream to terminal
docker compose up -d       # background — use `docker compose logs -f` to tail
```

Worker runs on `:8787`, frontend on `:5173`. Hot reload works for both services.

### Tear down

```bash
docker compose down        # stop containers, keep D1/KV data
docker compose down -v     # stop containers + wipe all local data (clean slate)
```

### Preview (full Pages simulation)

```bash
npm run preview
# Builds frontend + worker, then runs wrangler pages dev
```

### Deploy to Cloudflare Pages

```bash
npm run deploy
```

Or connect the GitHub repo to a Cloudflare Pages project for automatic deployment on every push to `main`.

---

## Environment Variables

Copy `.env.example` to `.env` and fill in values when using Drizzle Kit for migration generation:

```
CLOUDFLARE_ACCOUNT_ID=
CLOUDFLARE_DATABASE_ID=
CLOUDFLARE_D1_TOKEN=
```

These are only needed for `npm run db:generate` (remote migration generation). Local development works without them via Miniflare.

---

## API Reference

All routes return JSON. Errors: `{ error: string }` with an appropriate HTTP status.

| Method | Path | Body | Response |
|--------|------|------|----------|
| `POST` | `/api/rooms` | `{ name }` | `{ code, playerId }` |
| `GET` | `/api/rooms/:code` | — | Room + player list (roles hidden until revealed) |
| `POST` | `/api/rooms/:code/join` | `{ name }` | `{ playerId }` |
| `POST` | `/api/rooms/:code/start` | `{ hostId, roleIds? }` | `{ success }` |
| `POST` | `/api/rooms/:code/reveal` | `{ hostId }` | `{ success }` |
| `GET` | `/api/rooms/:code/role/:playerId` | — | `PlayerRoleView` |

No sessions or JWTs. The `playerId` UUID acts as a bearer credential, stored in `localStorage`. Appropriate for the threat model: friends playing a board game on a trusted network.

---

## KV Cache Strategy

| Key | Value | TTL | Notes |
|-----|-------|-----|-------|
| `room:{CODE}` | `Room` JSON | 60 s | Minimum TTL allowed by KV; mutating routes invalidate immediately |
| `role:{CODE}:{PLAYER_ID}` | `PlayerRoleView` JSON | 4 h | Set once at game start; roles never change |

KV is **never** the source of truth — always populated from D1 and invalidated on writes.

---

## How to Play

### Host
1. Go to the homepage, enter your name, click **Create Room**
2. Share the 6-character code with all players
3. Wait for everyone to join (need 5–10 players)
4. Optionally click **Customize Roles** to pick a custom role set
5. Click **Start Game**
6. View your role, then play the physical game
7. When the game ends, click **Reveal All Roles**

### Players
1. Get the room code from the host
2. Enter your name and the code, click **Join Room**
3. Wait for the host to start
4. Click **Reveal My Role** to see your assignment (privately, on your device)

---

## What's Out of Scope

- Room expiry / cleanup (D1 has no TTL — add a Cron Trigger later if needed)
- User accounts or authentication
- Actual Avalon gameplay (quests, voting) — this app handles role distribution only
- Rate limiting (can add Cloudflare WAF rules if needed)

---

## Disclaimer

Fan-made helper tool, not affiliated with or endorsed by the creators of The Resistance: Avalon. You must own the physical board game to play.
