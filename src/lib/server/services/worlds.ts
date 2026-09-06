import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../db';
import * as s from '../db/schema';

export const worldInputSchema = z.object({
	name: z.string().min(1).max(120),
	genreTags: z.array(z.string()).default([]),
	toneNotes: z.string().nullable().optional()
});

export async function listWorlds(db: Db) {
	return db.select().from(s.worlds).orderBy(desc(s.worlds.createdAt));
}

export async function getWorld(db: Db, id: number) {
	return (await db.select().from(s.worlds).where(eq(s.worlds.id, id)).limit(1))[0] ?? null;
}

export async function createWorld(db: Db, input: unknown) {
	const data = worldInputSchema.parse(input);
	const [row] = await db.insert(s.worlds).values(data).returning();
	return row;
}

export async function updateWorld(db: Db, id: number, input: unknown) {
	const data = worldInputSchema.partial().parse(input);
	const [row] = await db.update(s.worlds).set(data).where(eq(s.worlds.id, id)).returning();
	return row ?? null;
}

export async function deleteWorld(db: Db, id: number) {
	const rows = await db.delete(s.worlds).where(eq(s.worlds.id, id)).returning();
	return rows.length > 0;
}
