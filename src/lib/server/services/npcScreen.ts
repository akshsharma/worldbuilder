/** Loader shared by /npcs and /npcs/[id]: filtered list + selected detail + sidebar filters. */
import { and, eq, isNotNull, isNull, count } from 'drizzle-orm';
import type { Db } from '../db';
import * as s from '../db/schema';
import { getStatBlock, listRelationships } from './extras';
import { loadRefs } from './refs';
import type { SidebarSpec } from '$lib/sidebar';

export async function loadNpcScreen(db: Db, worldId: number, url: URL, selectedId: number | null) {
	const townId = url.searchParams.get('town');
	const factionId = url.searchParams.get('faction');
	const stat = url.searchParams.get('stat');
	const filters = [eq(s.npcs.worldId, worldId)];
	if (townId) filters.push(eq(s.npcs.townId, Number(townId)));
	if (factionId) filters.push(eq(s.npcs.factionId, Number(factionId)));
	if (stat === 'yes') filters.push(isNotNull(s.npcs.statBlockId));
	if (stat === 'no') filters.push(isNull(s.npcs.statBlockId));

	const [rows, refs, townCounts, factionCounts] = await Promise.all([
		db
			.select({
				id: s.npcs.id,
				name: s.npcs.name,
				role: s.npcs.role,
				race: s.npcs.race,
				townId: s.npcs.townId,
				factionId: s.npcs.factionId,
				statBlockId: s.npcs.statBlockId,
				cr: s.statBlocks.challengeRating
			})
			.from(s.npcs)
			.leftJoin(s.statBlocks, eq(s.npcs.statBlockId, s.statBlocks.id))
			.where(and(...filters))
			.orderBy(s.npcs.role, s.npcs.name),
		loadRefs(db, worldId),
		db
			.select({ id: s.npcs.townId, n: count() })
			.from(s.npcs)
			.where(eq(s.npcs.worldId, worldId))
			.groupBy(s.npcs.townId),
		db
			.select({ id: s.npcs.factionId, n: count() })
			.from(s.npcs)
			.where(eq(s.npcs.worldId, worldId))
			.groupBy(s.npcs.factionId)
	]);

	const id = selectedId ?? rows[0]?.id ?? null;
	let selected:
		| (s.Npc & {
				statBlock: s.StatBlock | null;
				relationships: Awaited<ReturnType<typeof listRelationships>>;
		  })
		| null = null;
	if (id) {
		const npc = (
			await db
				.select()
				.from(s.npcs)
				.where(and(eq(s.npcs.worldId, worldId), eq(s.npcs.id, id)))
				.limit(1)
		)[0];
		if (npc)
			selected = {
				...npc,
				statBlock: await getStatBlock(db, npc.statBlockId),
				relationships: await listRelationships(db, worldId, npc.id)
			};
	}

	const sidebar: SidebarSpec = {
		title: 'NPCs',
		sub: 'Each NPC pulls its town (with faction presence), its faction and the pantheon.',
		block: {
			kind: 'filters',
			towns: refs.town
				.map((t) => ({ ...t, count: townCounts.find((c) => c.id === t.id)?.n ?? 0 }))
				.filter((t) => t.count > 0),
			factions: refs.faction
				.map((f) => ({ ...f, count: factionCounts.find((c) => c.id === f.id)?.n ?? 0 }))
				.filter((f) => f.count > 0)
		}
	};
	return {
		sidebar,
		rows,
		selected,
		refs,
		filterLabel:
			[
				townId ? refs.town.find((t) => t.id === Number(townId))?.name : null,
				factionId ? refs.faction.find((f) => f.id === Number(factionId))?.name : null
			]
				.filter(Boolean)
				.join(' · ') || 'all'
	};
}
