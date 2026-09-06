import type { PageServerLoad } from './$types';
import { getDb } from '$lib/server/db';
import { contextSummary } from '$lib/server/services/context';
import { loadRefs } from '$lib/server/services/refs';
import type { SidebarSpec } from '$lib/sidebar';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { world } = await parent();
	const db = await getDb();
	const [ctx, refs] = await Promise.all([
		contextSummary(db, world.id, 'encounter'),
		loadRefs(db, world.id)
	]);
	const n = (k: string) => (url.searchParams.get(k) ? Number(url.searchParams.get(k)) : null);
	const sidebar: SidebarSpec = {
		title: 'New encounter',
		sub: 'Set the party and difficulty; the hook pulls the NPC, town and faction.',
		block: {
			kind: 'context',
			rows: ctx,
			entity: 'encounter',
			generateHref: `/worlds/${world.id}/encounters/new`
		}
	};
	return {
		sidebar,
		refs,
		prefill: {
			npcId: n('npc'),
			townId: n('town'),
			factionId: n('faction'),
			partyLevel: 5,
			partySize: 4,
			difficulty: 'medium'
		}
	};
};
