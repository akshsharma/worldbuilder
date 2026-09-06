/**
 * Database connection for the SvelteKit server.
 *
 * - DATABASE_URL set  → real Postgres via postgres-js (Neon/Supabase/Docker).
 * - DATABASE_URL unset → embedded PGlite (Postgres compiled to WASM) persisted
 *   under ./.data/pglite. Zero-setup local-first dev; identical SQL dialect,
 *   identical Drizzle migrations.
 *
 * Migrations run automatically on first connect so a fresh clone works with
 * `pnpm dev` and nothing else. CLI scripts use ./connect.ts directly.
 */
import { env } from '$env/dynamic/private';
import { connectDb, type Db } from './connect';
import * as schema from './schema';

export type { Db };

let dbPromise: Promise<Db> | undefined;

export function getDb(): Promise<Db> {
	dbPromise ??= connectDb({ url: env.DATABASE_URL, pgliteDir: env.PGLITE_DATA_DIR }).then(
		(c) => c.db
	);
	return dbPromise;
}

export { schema };
