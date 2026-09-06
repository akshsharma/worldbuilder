import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getDb } from '$lib/server/db';
import { getEntity } from '$lib/server/services/entities';
import { contextSummary } from '$lib/server/services/context';
import { loadRefs } from '$lib/server/services/refs';
import type { SidebarSpec } from '$lib/sidebar';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { world } = await parent();
	const db = await getDb();
	const row = await getEntity(db, 'event', world.id, Number(params.id));
	if (!row) error(404, 'Event not found');
	const [ctx, refs] = await Promise.all([
		contextSummary(db, world.id, 'event'),
		loadRefs(db, world.id)
	]);
	const sidebar: SidebarSpec = {
		title: row.name,
		sub: 'Historical event',
		block: {
			kind: 'context',
			rows: ctx,
			entity: 'event',
			generateHref: `/worlds/${world.id}/history/${row.id}?edit=1`
		}
	};
	return { sidebar, row, refs };
};
