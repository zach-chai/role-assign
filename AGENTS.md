# AGENTS.md — Avalon Game Helper

Instructions for agents (human or AI) working in this repository.

---

## Project Overview

A role-assignment helper for The Resistance: Avalon. Players join a room, the host starts the game, and each player privately views only the information their role permits. The app handles role distribution only — no quest/voting logic.

---

## Architecture

```
worker/          Hono API (Cloudflare Worker)
src/lib/         Shared TypeScript (imported by both worker and Svelte)
src/pages/       Svelte 5 SPA pages (4 routes, hash-based)
drizzle/         Committed SQL migrations (source of schema history)
```

### Data flow

- **Source of truth**: Cloudflare D1 (SQLite)
- **Cache**: Workers KV — never written directly; always populated from D1 and invalidated on writes
  - `room:{CODE}` → 5-second TTL (polling cache for lobby)
  - `role:{CODE}:{PLAYER_ID}` → 4-hour TTL (set once at game start; roles never change)
- **Frontend**: Static SPA served from `dist/`; polls `/api/rooms/:code` every 2s for lobby updates
- **No WebSockets, no sessions, no auth** — `playerId` (UUID in localStorage) acts as bearer credential

---

## Key Files

| File | Purpose |
|------|---------|
| [src/lib/schema.ts](src/lib/schema.ts) | Drizzle table definitions — single source of truth for DB shape |
| [src/lib/types.ts](src/lib/types.ts) | Domain types derived from schema (`Room`, `PlayerRoleView`, …) |
| [src/lib/game.ts](src/lib/game.ts) | Role definitions, `assignRoles` (Fisher-Yates), `getPlayerView` |
| [src/lib/db.ts](src/lib/db.ts) | Drizzle query helpers (always go through these, never raw SQL) |
| [src/lib/cache.ts](src/lib/cache.ts) | KV read/write helpers |
| [worker/routes/rooms.ts](worker/routes/rooms.ts) | All 6 API route handlers |
| [drizzle/0000_initial.sql](drizzle/0000_initial.sql) | Initial DB migration |
| [wrangler.toml](wrangler.toml) | Cloudflare bindings config — re-run `npm run types` after changes |
| [worker-configuration.d.ts](worker-configuration.d.ts) | `Env` interface for worker bindings — regenerate with `npm run types` |

---

## Development Commands

### Local Development

Requires Docker with the Compose plugin. No local Node.js installation needed.

```bash
docker compose up             # start worker (:8787) + frontend (:5173)
docker compose down           # stop containers (Miniflare state is preserved)
docker compose logs -f        # tail logs from both services
docker compose down -v        # stop + wipe the local D1/KV state volume
```

| Port | Service |
|------|---------|
| `5173` | Vite frontend — open in browser |
| `8787` | Wrangler worker — for direct API testing |

`VITE_WORKER_URL=http://worker:8787` is set in `docker-compose.yml` so the Vite proxy reaches the worker container. No manual config needed.

### Other Commands

```bash
npm run preview               # full Pages simulation (build + wrangler pages dev)
npm run deploy                # build + wrangler pages deploy

npx tsc --project tsconfig.worker.json --noEmit   # type-check worker
npx tsc --project tsconfig.json --noEmit          # type-check frontend
```

---

## Making Changes

### Adding or changing DB columns

1. Update `src/lib/schema.ts`
2. Run `npm run db:generate` to produce a new migration file in `drizzle/`
3. Apply locally: `npm run db:migrate:local`
4. Commit the new migration file — **never edit existing migrations**
5. Update `src/lib/types.ts` if the domain types change
6. Run `npm run types` if you touched `wrangler.toml`

### Adding a new API route

1. Add the handler in `worker/routes/rooms.ts`
2. Follow the KV→D1 read pattern for GET routes (check KV first, fall back to D1, populate KV)
3. Follow the D1-first write pattern for mutating routes (write D1, then invalidate KV)
4. All error responses must be `{ error: string }` with the appropriate HTTP status

### Adding a new role

1. Add the `RoleId` literal to the union in `src/lib/types.ts`
2. Add the full `Role` definition to `ROLES` in `src/lib/game.ts` — must include `sees` and `seesBlind`
3. Update `DEFAULT_ROLES` in `src/lib/game.ts` if the role should appear in any default config
4. Update the role table in `README.md`

### Frontend pages

- Router lives in `src/App.svelte` — add new hash routes there
- Use Svelte 5 runes (`$state`, `$derived`, `$effect`, `$props`)
- Do **not** use `{@const}` outside of control-flow blocks (`{#if}`, `{#each}`, etc.)
- All API calls go through `fetch('/api/rooms/…')` — Vite proxies to wrangler dev in dev mode

---

## Invariants to Maintain

- **KV is never the source of truth.** Always write D1 first, then invalidate or prime KV.
- **Role visibility is computed server-side** in `getPlayerView`. Never send raw `roleId` to the client before the game is revealed.
- **The `GET /api/rooms/:code` endpoint strips `roleId` from players** unless `status === 'revealed'`.
- **`hostId` in the rooms table equals the host's `id` in the players table** — this is how host auth works.
- **`src/lib/` is shared** between worker and frontend. `db.ts` and `cache.ts` import from `@cloudflare/workers-types` and are worker-only at runtime; the Svelte pages only import from `types.ts` and `game.ts`.

---

## TypeScript

Two separate tsconfig files:

| Config | Scope | Key settings |
|--------|-------|-------------|
| `tsconfig.json` | Frontend (`src/`) | `lib: ["ES2022", "DOM"]`, `skipLibCheck: true` |
| `tsconfig.worker.json` | Worker + lib (`worker/`, `src/lib/`) | `types: ["@cloudflare/workers-types"]`, `skipLibCheck: true` |

Both are strict. Run both type checks before committing.

---

## Environment Variables

Needed only for remote Drizzle Kit migrations (`npm run db:generate` against a live D1). Not required for local development.

| Variable | Purpose |
|----------|---------|
| `CLOUDFLARE_ACCOUNT_ID` | Your Cloudflare account ID |
| `CLOUDFLARE_DATABASE_ID` | D1 database ID (from wrangler.toml) |
| `CLOUDFLARE_D1_TOKEN` | API token with D1 edit permission |

Copy `.env.example` to `.env` and fill values. **Never commit `.env`.**
