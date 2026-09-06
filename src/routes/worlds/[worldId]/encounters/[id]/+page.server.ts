import { error } from '@sveltejs/kit';
import { and, eq, inArray } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { getDb } from '$lib/server/db';
import * as s from '$lib/server/db/schema';
import { getEntity } from '$lib/server/services/entities';
import { contextSummary } from '$lib/server/services/context';
import { loadRefs } from '$lib/server/services/refs';
import { listCreatures, recomputeEncounterXp } from '$lib/server/services/extras';
import type { SidebarSpec } from '$lib/sidebar';
import type { Encounter } from '$lib/server/db/schema';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { world } = await parent();
	const db = await getDb();
	const id = Number(params.id);
	const row = (await getEntity(db, 'encounter', world.id, id)) as Encounter | null;
	if (!row) error(404, 'Encounter not found');
	const [ctx, refs, creatures, xp] = await Promise.all([
		contextSummary(db, world.id, 'encounter'),
		loadRefs(db, world.id),
		listCreatures(db, id),
		recomputeEncounterXp(db, world.id, id)
	]);
	// NPCs with stat blocks (for "Add NPC as boss") and the hook NPC's secret.
	const npcsWithStats = await db
		.select({
			id: s.npcs.id,
			name: s.npcs.name,
			cr: s.statBlocks.challengeRating,
			statBlockId: s.npcs.statBlockId
		})
		.from(s.npcs)
		.innerJoin(s.statBlocks, eq(s.npcs.statBlockId, s.statBlocks.id))
		.where(eq(s.npcs.worldId, world.id));
	const hookNpc = row.npcId
		? ((
				await db
					.select({ id: s.npcs.id, name: s.npcs.name, secret: s.npcs.secret })
					.from(s.npcs)
					.where(and(eq(s.npcs.worldId, world.id), eq(s.npcs.id, row.npcId)))
					.limit(1)
			)[0] ?? null)
		: null;
	const buildings = row.townId
		? await db
				.select({ id: s.buildings.id, name: s.buildings.name })
				.from(s.buildings)
				.where(and(eq(s.buildings.worldId, world.id), eq(s.buildings.townId, row.townId)))
		: [];
	const sbIds = [
		...new Set(creatures.map((c) => c.statBlockId).filter((x): x is number => x != null))
	];
	const statBlocks = sbIds.length
		? await db.select().from(s.statBlocks).where(inArray(s.statBlocks.id, sbIds))
		: [];
	const sidebar: SidebarSpec = {
		title: row.name,
		sub: 'Encounter builder',
		block: {
			kind: 'context',
			rows: ctx,
			entity: 'encounter',
			generateHref: `/worlds/${world.id}/encounters/${id}?edit=1`
		}
	};
	return { sidebar, row, refs, creatures, xp, npcsWithStats, hookNpc, buildings, statBlocks };
};
