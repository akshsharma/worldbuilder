/** Option lists for every ref field, world-scoped. */
import { eq } from 'drizzle-orm';
import type { Db } from '../db';
import * as s from '../db/schema';
import type { RefTarget } from '$lib/domain/entities';

export type RefOption = { id: number; name: string };
export type Refs = Record<RefTarget, RefOption[]>;

export async function loadRefs(db: Db, worldId: number): Promise<Refs> {
	const [deity, era, kingdom, faction, town, npc, building] = await Promise.all([
		db
			.select({ id: s.deities.id, name: s.deities.name })
			.from(s.deities)
			.where(eq(s.deities.worldId, worldId))
			.orderBy(s.deities.name),
		db
			.select({ id: s.eras.id, name: s.eras.name })
			.from(s.eras)
			.where(eq(s.eras.worldId, worldId))
			.orderBy(s.eras.orderIndex),
		db
			.select({ id: s.kingdoms.id, name: s.kingdoms.name })
			.from(s.kingdoms)
			.where(eq(s.kingdoms.worldId, worldId))
			.orderBy(s.kingdoms.name),
		db
			.select({ id: s.factions.id, name: s.factions.name })
			.from(s.factions)
			.where(eq(s.factions.worldId, worldId))
			.orderBy(s.factions.name),
		db
			.select({ id: s.towns.id, name: s.towns.name })
			.from(s.towns)
			.where(eq(s.towns.worldId, worldId))
			.orderBy(s.towns.name),
		db
			.select({ id: s.npcs.id, name: s.npcs.name })
			.from(s.npcs)
			.where(eq(s.npcs.worldId, worldId))
			.orderBy(s.npcs.name),
		db
			.select({ id: s.buildings.id, name: s.buildings.name })
			.from(s.buildings)
			.where(eq(s.buildings.worldId, worldId))
			.orderBy(s.buildings.name)
	]);
	return { deity, era, kingdom, faction, town, npc, building };
}

export function refName(
	refs: Refs,
	target: RefTarget,
	id: number | null | undefined
): string | null {
	if (id == null) return null;
	return refs[target].find((r) => r.id === id)?.name ?? null;
}
