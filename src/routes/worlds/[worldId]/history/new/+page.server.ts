import type { PageServerLoad } from './$types';
import { getDb } from '$lib/server/db';
import { contextSummary } from '$lib/server/services/context';
import { loadRefs } from '$lib/server/services/refs';
import type { SidebarSpec } from '$lib/sidebar';

export const load: PageServerLoad = async ({ parent }) => {
	const { world } = await parent();
	const db = await getDb();
	const [ctx, refs] = await Promise.all([
		contextSummary(db, world.id, 'event'),
		loadRefs(db, world.id)
	]);
	const sidebar: SidebarSpec = {
		title: 'New event',
		sub: 'Pulls pantheon + calendar + eras; years must land before the current year.',
		block: {
			kind: 'context',
			rows: ctx,
			entity: 'event',
			generateHref: `/worlds/${world.id}/history/new`
		}
	};
	return { sidebar, refs };
};
