/**
 * Database connection.
 *
 * - DATABASE_URL set  → real Postgres via postgres-js (Neon/Supabase/Docker).
 * - DATABASE_URL unset → embedded PGlite (Postgres compiled to WASM) persisted
 *   under ./.data/pglite. Zero-setup local-first dev; identical SQL dialect,
 *   identical Drizzle migrations.
 *
 * Migrations run automatically on first connect so a fresh clone works with
 * `pnpm dev` and nothing else.
 */
import { env } from '$env/dynamic/private';
import { drizzle as drizzlePg, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { drizzle as drizzlePglite, type PgliteDatabase } from 'drizzle-orm/pglite';
import { migrate as migratePg } from 'drizzle-orm/postgres-js/migrator';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import { PGlite } from '@electric-sql/pglite';
import postgres from 'postgres';
import { mkdirSync } from 'node:fs';
import * as schema from './schema';

export type Db = PostgresJsDatabase<typeof schema> | PgliteDatabase<typeof schema>;

const MIGRATIONS_FOLDER = 'drizzle';

let dbPromise: Promise<Db> | undefined;

async function connect(): Promise<Db> {
	if (env.DATABASE_URL) {
		const client = postgres(env.DATABASE_URL);
		const db = drizzlePg(client, { schema });
		await migratePg(db, { migrationsFolder: MIGRATIONS_FOLDER });
		return db;
	}
	const dataDir = env.PGLITE_DATA_DIR ?? './.data/pglite';
	mkdirSync(dataDir, { recursive: true });
	const client = new PGlite(dataDir);
	const db = drizzlePglite(client, { schema });
	await migratePglite(db, { migrationsFolder: MIGRATIONS_FOLDER });
	return db;
}

export function getDb(): Promise<Db> {
	if (!dbPromise) dbPromise = connect();
	return dbPromise;
}

export { schema };
