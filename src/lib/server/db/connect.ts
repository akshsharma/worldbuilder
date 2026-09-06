/**
 * Framework-free connection factory shared by the SvelteKit server and CLI scripts.
 * Real Postgres when a URL is given; embedded PGlite otherwise. Migrations always run.
 */
import { drizzle as drizzlePg, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { drizzle as drizzlePglite, type PgliteDatabase } from 'drizzle-orm/pglite';
import { migrate as migratePg } from 'drizzle-orm/postgres-js/migrator';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import { PGlite } from '@electric-sql/pglite';
import postgres from 'postgres';
import { mkdirSync } from 'node:fs';
import * as schema from './schema.ts';

export type Db = PostgresJsDatabase<typeof schema> | PgliteDatabase<typeof schema>;

export async function connectDb(opts: {
	url?: string;
	pgliteDir?: string;
	migrationsFolder?: string;
}): Promise<{ db: Db; close: () => Promise<void> }> {
	const migrationsFolder = opts.migrationsFolder ?? 'drizzle';
	if (opts.url) {
		const client = postgres(opts.url);
		const db = drizzlePg(client, { schema });
		await migratePg(db, { migrationsFolder });
		return { db, close: () => client.end() };
	}
	const dataDir = opts.pgliteDir ?? './.data/pglite';
	mkdirSync(dataDir, { recursive: true });
	const client = new PGlite(dataDir);
	const db = drizzlePglite(client, { schema });
	await migratePglite(db, { migrationsFolder });
	return { db, close: () => client.close() };
}
