import type { PageServerLoad } from './$types';
import { getDb } from '$lib/server/db';
import { contextSummary } from '$lib/server/services/context';
import { loadRefs } from '$lib/server/services/refs';
import type { SidebarSpec } from '$lib/sidebar';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { world } = await parent();
	const db = await getDb();
	const town = url.searchParams.get('town');
	const [ctx, refs] = await Promise.all([
		contextSummary(db, world.id, 'npc'),
		loadRefs(db, world.id)
	]);
	const sidebar: SidebarSpec = {
		title: 'New NPC',
		sub: 'Pulls the town, its faction presence, the faction, and the pantheon.',
		block: {
			kind: 'context',
			rows: ctx,
			entity: 'npc',
			generateHref: `/worlds/${world.id}/npcs/new`
		}
	};
	return {
		sidebar,
		refs,
		prefill: {
			townId: town ? Number(town) : null,
			factionId: url.searchParams.get('faction') ? Number(url.searchParams.get('faction')) : null
		}
	};
};
