/** SRD creature catalog: upsert (import) and search. Reference data, not world-scoped. */
import { and, asc, eq, ilike, or, sql, type SQL } from 'drizzle-orm';
import type { Db } from '../db/connect.ts';
import * as s from '../db/schema.ts';
import type { ParsedCreature } from '../../domain/srd/parse.ts';

export async function upsertSrdCreature(
	db: Db,
	c: ParsedCreature
): Promise<'inserted' | 'updated'> {
	const existing = (
		await db
			.select({ id: s.srdCreatures.id, statBlockId: s.srdCreatures.statBlockId })
			.from(s.srdCreatures)
			.where(and(eq(s.srdCreatures.name, c.name), eq(s.srdCreatures.source, c.source)))
			.limit(1)
	)[0];
	const sb = c.statBlock;
	const row = {
		name: c.name,
		source: c.source,
		page: c.page,
		srdVersion: c.srdVersion,
		size: c.size,
		creatureType: c.creatureType,
		typeTags: c.typeTags,
		alignment: c.alignment,
		challengeRating: c.cr,
		xp: c.xp,
		environment: c.environment,
		resist: c.resist,
		immune: c.immune,
		vulnerable: c.vulnerable,
		conditionImmune: c.conditionImmune,
		bonusActions: c.bonusActions,
		reactions: c.reactions,
		acNote: c.acNote,
		isNamedCreature: c.isNamedCreature
	};
	if (existing) {
		await db.update(s.statBlocks).set(sb).where(eq(s.statBlocks.id, existing.statBlockId));
		await db.update(s.srdCreatures).set(row).where(eq(s.srdCreatures.id, existing.id));
		return 'updated';
	}
	const [block] = await db.insert(s.statBlocks).values(sb).returning();
	await db.insert(s.srdCreatures).values({ ...row, statBlockId: block.id });
	return 'inserted';
}

export type SrdSearch = {
	q?: string;
	cr?: string;
	crMin?: number;
	crMax?: number;
	type?: string;
	version?: '5.1' | '5.2';
	limit?: number;
};

export function crToNumber(cr: string | null): number | null {
	if (cr == null) return null;
	if (cr.includes('/')) {
		const [a, b] = cr.split('/').map(Number);
		return a / b;
	}
	const n = Number(cr);
	return Number.isFinite(n) ? n : null;
}

export async function searchSrdCreatures(db: Db, opts: SrdSearch) {
	const where: SQL[] = [];
	if (opts.q?.trim())
		where.push(
			or(
				ilike(s.srdCreatures.name, `%${opts.q.trim()}%`),
				ilike(s.srdCreatures.creatureType, `%${opts.q.trim()}%`)
			)!
		);
	if (opts.cr) where.push(eq(s.srdCreatures.challengeRating, opts.cr));
	if (opts.type) where.push(eq(s.srdCreatures.creatureType, opts.type));
	if (opts.version) where.push(eq(s.srdCreatures.srdVersion, opts.version));
	const rows = await db
		.select({
			id: s.srdCreatures.id,
			name: s.srdCreatures.name,
			source: s.srdCreatures.source,
			srdVersion: s.srdCreatures.srdVersion,
			size: s.srdCreatures.size,
			creatureType: s.srdCreatures.creatureType,
			alignment: s.srdCreatures.alignment,
			challengeRating: s.srdCreatures.challengeRating,
			xp: s.srdCreatures.xp,
			statBlockId: s.srdCreatures.statBlockId,
			armorClass: s.statBlocks.armorClass,
			hitPoints: s.statBlocks.hitPoints
		})
		.from(s.srdCreatures)
		.innerJoin(s.statBlocks, eq(s.srdCreatures.statBlockId, s.statBlocks.id))
		.where(where.length ? and(...where) : undefined)
		.orderBy(asc(s.srdCreatures.name), asc(s.srdCreatures.source))
		.limit(Math.min(500, opts.limit ?? 60));
	// CR range filtering happens in memory: CR is text ("1/4") and the list is small.
	return rows.filter((r) => {
		const n = crToNumber(r.challengeRating);
		if (opts.crMin != null && (n == null || n < opts.crMin)) return false;
		if (opts.crMax != null && (n == null || n > opts.crMax)) return false;
		return true;
	});
}

export async function getSrdCreature(db: Db, id: number) {
	const row = (await db.select().from(s.srdCreatures).where(eq(s.srdCreatures.id, id)).limit(1))[0];
	if (!row) return null;
	const statBlock =
		(
			await db.select().from(s.statBlocks).where(eq(s.statBlocks.id, row.statBlockId)).limit(1)
		)[0] ?? null;
	return { ...row, statBlock };
}

export async function srdCatalogStats(db: Db) {
	const [total] = await db.select({ n: sql<number>`count(*)::int` }).from(s.srdCreatures);
	const types = await db
		.select({ type: s.srdCreatures.creatureType, n: sql<number>`count(*)::int` })
		.from(s.srdCreatures)
		.groupBy(s.srdCreatures.creatureType)
		.orderBy(asc(s.srdCreatures.creatureType));
	return { total: total.n, types: types.filter((t) => !t.type.startsWith('swarm')) };
}
