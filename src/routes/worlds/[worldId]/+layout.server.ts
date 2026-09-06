import { error } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';
import { getDb } from '$lib/server/db';
import { getWorld } from '$lib/server/services/worlds';
import { moduleCounts, moduleState, mapCounts } from '$lib/server/services/dashboard';
import { CHAIN, type ChainKey } from '$lib/domain/entities';
import type { ModuleState } from '$lib/server/services/dashboard';

export const load: LayoutServerLoad = async ({ params }) => {
	const worldId = Number(params.worldId);
	if (!Number.isInteger(worldId)) error(404, 'World not found');
	const db = await getDb();
	const world = await getWorld(db, worldId);
	if (!world) error(404, 'World not found');
	const counts = await moduleCounts(db, worldId);
	const states = Object.fromEntries(
		CHAIN.map((c) => [c.key, moduleState(c.key, counts[c.key])])
	) as Record<ChainKey, ModuleState>;
	return { world, counts, states, maps: await mapCounts(db, worldId) };
};
