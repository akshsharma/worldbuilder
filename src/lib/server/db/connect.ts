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
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as schema from './schema.ts';

export type Db = PostgresJsDatabase<typeof schema> | PgliteDatabase<typeof schema>;

export async function connectDb(opts: {
	url?: string;
	pgliteDir?: string;
	migrationsFolder?: string;
}): Promise<{ db: Db; close: () => Promise<void> }> {
	const migrationsFolder = opts.migrationsFolder ?? 'drizzle';
	if (opts.url) {
		const client = postgres(opts.url, { prepare: false });
		const db = drizzlePg(client, { schema });
		// Serverless bundles don't ship the drizzle/ folder; there, migrations run at build time
		// (`pnpm db:migrate`) and the runtime skips this step.
		if (existsSync(migrationsFolder)) await migratePg(db, { migrationsFolder });
		return { db, close: () => client.end() };
	}
	if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
		throw new Error(
			'DATABASE_URL is not set. The embedded PGlite database only works on a persistent disk; on serverless hosting set DATABASE_URL to a Postgres (e.g. Neon or Vercel Postgres).'
		);
	}
	const dataDir = opts.pgliteDir ?? './.data/pglite';
	const inMemory = dataDir.startsWith('memory://');
	if (!inMemory) {
		mkdirSync(dataDir, { recursive: true });
		acquirePgliteLock(dataDir);
	}
	const client = new PGlite(dataDir);
	const db = drizzlePglite(client, { schema });
	await migratePglite(db, { migrationsFolder });
	return {
		db,
		close: async () => {
			await client.close();
			if (!inMemory) releasePgliteLock(dataDir);
		}
	};
}

/**
 * PGlite is strictly single-process: a second process opening the same data
 * directory corrupts it. Refuse loudly instead, unless the lock holder is dead.
 */
function acquirePgliteLock(dataDir: string) {
	const lockPath = join(dataDir, '.worldbuilder.lock');
	if (existsSync(lockPath)) {
		const pid = Number(readFileSync(lockPath, 'utf8').trim());
		if (pid && pid !== process.pid && isAlive(pid)) {
			throw new Error(
				`The embedded database at ${dataDir} is already open by process ${pid} (another dev server or import?). ` +
					'Stop that process first, or set DATABASE_URL to use a shared Postgres.'
			);
		}
	}
	writeFileSync(lockPath, String(process.pid));
	const release = () => releasePgliteLock(dataDir);
	process.once('exit', release);
	process.once('SIGINT', () => {
		release();
		process.exit(130);
	});
	process.once('SIGTERM', () => {
		release();
		process.exit(143);
	});
}

function releasePgliteLock(dataDir: string) {
	const lockPath = join(dataDir, '.worldbuilder.lock');
	try {
		if (existsSync(lockPath) && Number(readFileSync(lockPath, 'utf8').trim()) === process.pid)
			rmSync(lockPath);
	} catch {
		/* best effort */
	}
}

function isAlive(pid: number): boolean {
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
}
