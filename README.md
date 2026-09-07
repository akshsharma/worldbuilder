# Hollowmark

_(AI world builder)_

A 5e D&D world-building assistant whose whole point is **internal consistency**: every generated
thing (deity, event, kingdom, faction, town, NPC, encounter) is prompted with the modules to its left
in the dependency chain, so an NPC knows its town's dominant faction and a kingdom's founding year
lands inside a real era.

```
pantheon -> calendar -> history -> kingdoms -> factions -> towns -> npcs -> encounters
```

A parallel **map builder** (world / continent / region / town / building) is fully procedural — no
model calls — and produces editable data, not pixels.

Generation is an accelerant, never a gate: every entity is a plain form first. You can build an
entire world by hand without an API key.

## Run it

```bash
pnpm install
pnpm dev
```

That's it. With no `DATABASE_URL` set, the app uses an embedded Postgres (PGlite) stored in
`.data/pglite` and applies the Drizzle migrations on first start.

PGlite is strictly single-process: run **one** dev server (or import) at a time against it. The
connector holds a lock file and refuses a second opener with a clear error rather than letting two
processes corrupt the directory. If you need several processes, point them at a real Postgres.

To use real Postgres instead:

```bash
pnpm db:start                      # docker compose postgres on :5432
# then in .env:
# DATABASE_URL="postgres://root:mysecretpassword@localhost:5432/local"
```

Migrations run automatically on connect in both modes. To generate a new migration after a schema
change: `pnpm db:generate` (never hand-edit the database).

To enable LLM generation, add to `.env`:

```
ANTHROPIC_API_KEY="sk-ant-..."
# ANTHROPIC_MODEL="claude-opus-5"   # default
```

## Accounts & sign-in

Every world belongs to the account that created it; nobody else can list, open, edit, or delete it
(other users get a 404, not a 403, so ids don't leak). Sign in with email + password (scrypt-hashed, unique email, throttled attempts) or OAuth. Enable
an OAuth provider by setting its env vars; the callback URL is
`{origin}/auth/{provider}/callback`:

```
GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET     # GitHub OAuth app
GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET     # Google OAuth client (web)
AUTH_DEV_LOGIN=true                          # local-only "dev" account; ignored (and fatal) in production builds
```

Sessions are database-backed (`sessions` table holds a sha256 of the cookie token, 30-day expiry,
renewed in the last 15 days). Ownership is enforced in exactly two places — the shared API handler
in `src/lib/server/api.ts` and the world layout — because every other table is `world_id`-scoped.
Worlds created before accounts existed are adopted by the first account that signs in.

### Branches and the dev account

- `main` deploys. It has no dev account: the flag isn't set anywhere in the repo, and even if it
  were set in a deployment environment, a production build refuses to start the login page rather
  than expose a passwordless account (the provider is compiled out of anything but `vite dev`).
- `dev` is for local work. It commits a `.env.development` with `AUTH_DEV_LOGIN=true`, which Vite
  loads only under `pnpm dev`, so a checkout of `dev` gets the "Local dev account" button with no
  setup. Merging `dev` into `main` is safe for the same reason: `.env.development` is never read by
  `vite build`.

## Deploying

**Vercel.** The build auto-selects `@sveltejs/adapter-vercel` when `VERCEL` is set, and the
`vercel-build` script runs the Drizzle migrations against `DATABASE_URL` before building (the
serverless bundle can't run them at request time). Set these environment variables in the project:

```
DATABASE_URL          required — Neon / Vercel Postgres / any Postgres (PGlite needs a persistent disk)
ANTHROPIC_API_KEY     optional — enables generation
GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET, GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET   optional
```

Never set `AUTH_DEV_LOGIN` there. Register the OAuth callback as `https://<your-domain>/auth/<provider>/callback`.

**Self-hosting.** `pnpm build` without `VERCEL` produces a Node server in `build/`
(`node build/index.js`, honouring `PORT` and `ORIGIN`). Migrations run automatically on first
connect in that mode, and the embedded PGlite works there if you don't want to run Postgres.

## Stack

SvelteKit · Tailwind CSS v4 (CSS-first `@theme`, three `data-theme`s) · Postgres via Drizzle ·
zod · `@anthropic-ai/sdk` (server only) · `simplex-noise` + `d3-delaunay` for maps · vitest.

## Layout

```
src/lib/domain/         framework-agnostic, unit-tested logic
  entities.ts           entity registry: fields → forms, zod input schemas, LLM output schemas
  xp.ts                 DMG XP thresholds, CR→XP, encounter multiplier
  maps/                 hex (noise + rivers + drill-in), town (Poisson/Delaunay + grid), building (BSP)
src/lib/server/
  db/                   Drizzle schema + connection (PGlite fallback)
  services/             context assembly, generic world-scoped CRUD + edit tracking, generation, maps…
  llm/                  Anthropic client wrapper (structured output, zod-validated) + prompt templates
src/lib/components/     shell (rails, sidebar), ui (AiField, EntityForm, CandidateReview…), maps (SVG editors)
src/routes/api/         thin JSON handlers
src/routes/worlds/[id]/ screens
```

## Generation & editing model (spec §5)

- `POST /api/worlds/:w/:entity/generate` — takes the entity's current partial state, locked fields
  and steering notes; returns 2–3 zod-validated candidates for the **open** fields. Never writes.
- `POST /api/worlds/:w/:entity` / `PATCH …/:id` — create / manual edit. PATCH records changed keys
  in `user_edited_fields`; regeneration refuses to touch those unless `force: true`.
- `POST …/:id/regenerate-field` — one field, same rules.
- Accepting a candidate on save attaches `_generation` meta, which writes a `generation_log` row.

## Maps (spec §7)

- `POST /api/worlds/:w/maps` `{ scale, seed?, params?, townId?|buildingId?|mapAreaId?, mapId? }`
  generates deterministically and persists. Passing `params.parent = { mapId, q0, r0, width, height }`
  on a continent/region reuses the parent's elevation & coastline as the base (drill-in).
- `PUT /api/worlds/:w/maps/:id` `{ mapData }` saves edits (validated per scale).

## SRD creature catalog

The encounter builder can pull creatures from the System Reference Document (5.1 / 2014 and
5.2 / 2024). The catalog is imported from a local checkout of the 5etools data — it is not committed
to this repo:

```bash
pnpm srd:import /path/to/5etools-src/data
```

Only entries flagged `srd` or `srd52` are kept (658 creatures). The importer is idempotent, resolves
5etools markup into plain text, and stores each creature as a `srd_creatures` row that owns a
`stat_blocks` row, so `encounter_creatures.stat_block_id` links straight to it. Search with
`GET /api/srd/creatures?q=&cr=&crMin=&crMax=&type=&version=`.

## Tests

```bash
pnpm test
```
