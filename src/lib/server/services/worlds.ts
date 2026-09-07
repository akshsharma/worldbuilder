/**
 * World boundary — the one place ownership is filtered (spec §3, §9).
 * Every other table reaches a world through world_id, so scoping here scopes everything.
 */
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../db';
import * as s from '../db/schema';

export const worldInputSchema = z.object({
	name: z.string().min(1).max(120),
	genreTags: z.array(z.string()).default([]),
	toneNotes: z.string().nullable().optional()
});

export async function listWorlds(db: Db, ownerId: number) {
	return db
		.select()
		.from(s.worlds)
		.where(eq(s.worlds.ownerId, ownerId))
		.orderBy(desc(s.worlds.createdAt));
}

/** Returns the world only if `ownerId` owns it. Callers treat null as 404, never 403, so ids don't leak. */
export async function getOwnedWorld(db: Db, id: number, ownerId: number) {
	return (
		(
			await db
				.select()
				.from(s.worlds)
				.where(and(eq(s.worlds.id, id), eq(s.worlds.ownerId, ownerId)))
				.limit(1)
		)[0] ?? null
	);
}

export async function createWorld(db: Db, input: unknown, ownerId: number) {
	const data = worldInputSchema.parse(input);
	const [row] = await db
		.insert(s.worlds)
		.values({ ...data, ownerId })
		.returning();
	return row;
}

export async function updateWorld(db: Db, id: number, ownerId: number, input: unknown) {
	const data = worldInputSchema.partial().parse(input);
	const [row] = await db
		.update(s.worlds)
		.set(data)
		.where(and(eq(s.worlds.id, id), eq(s.worlds.ownerId, ownerId)))
		.returning();
	return row ?? null;
}

export async function deleteWorld(db: Db, id: number, ownerId: number) {
	const rows = await db
		.delete(s.worlds)
		.where(and(eq(s.worlds.id, id), eq(s.worlds.ownerId, ownerId)))
		.returning();
	return rows.length > 0;
}
