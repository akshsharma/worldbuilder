/**
 * Import SRD creatures from a local 5etools data checkout into the app database.
 *
 *   pnpm srd:import [path/to/5etools-src/data]
 *
 * Keeps only entries flagged `srd` (SRD 5.1) or `srd52` (SRD 5.2). Idempotent:
 * re-running updates existing rows (matched by name + source).
 * Uses DATABASE_URL if set, else the embedded PGlite database.
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { connectDb } from '../src/lib/server/db/connect.ts';
import { filterSrd, parseMonster, type RawMonster } from '../src/lib/domain/srd/parse.ts';
import { upsertSrdCreature } from '../src/lib/server/services/srd.ts';

const dataDir = resolve(process.argv[2] ?? process.env.FIVETOOLS_DATA ?? '../5etools-src/data');
const bestiaryDir = existsSync(join(dataDir, 'bestiary')) ? join(dataDir, 'bestiary') : dataDir;
if (!existsSync(bestiaryDir)) {
	console.error(
		`No bestiary directory at ${bestiaryDir}. Pass the 5etools data path as the first argument.`
	);
	process.exit(1);
}

const files = readdirSync(bestiaryDir).filter((f) => /^bestiary-.*\.json$/.test(f));
const raw: RawMonster[] = [];
for (const f of files) {
	const doc = JSON.parse(readFileSync(join(bestiaryDir, f), 'utf8')) as { monster?: RawMonster[] };
	for (const m of doc.monster ?? []) raw.push(m);
}
const srd = filterSrd(raw);
console.log(
	`Scanned ${raw.length} creatures in ${files.length} files → ${srd.length} SRD entries.`
);

const { db, close } = await connectDb({
	url: process.env.DATABASE_URL,
	pgliteDir: process.env.PGLITE_DATA_DIR
});
let inserted = 0;
let updated = 0;
let failed = 0;
for (const m of srd) {
	try {
		const r = await upsertSrdCreature(db, parseMonster(m));
		if (r === 'inserted') inserted++;
		else updated++;
	} catch (e) {
		failed++;
		console.error(`  ✗ ${m.name} (${m.source}): ${e instanceof Error ? e.message : e}`);
	}
}
console.log(`Done. inserted ${inserted}, updated ${updated}, failed ${failed}.`);
await close();
