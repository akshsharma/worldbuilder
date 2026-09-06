import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getDb } from '$lib/server/db';
import { entityByRoute } from '$lib/domain/entities';
import { contextSummary } from '$lib/server/services/context';
import { loadRefs } from '$lib/server/services/refs';
import type { SidebarSpec } from '$lib/sidebar';

export const load: PageServerLoad = async ({ params, parent, url }) => {
	const def = entityByRoute(params.module);
	if (!def) error(404);
	const { world } = await parent();
	const db = await getDb();
	const [ctx, refs] = await Promise.all([
		contextSummary(db, world.id, def.type),
		loadRefs(db, world.id)
	]);
	const sidebar: SidebarSpec = {
		title: `New ${def.label.toLowerCase()}`,
		sub: def.pullsFrom,
		block: {
			kind: 'context',
			rows: ctx,
			entity: def.type,
			generateHref: `/worlds/${world.id}/${def.route}/new`
		}
	};
	return { sidebar, def, refs, manual: url.searchParams.get('manual') === '1' };
};
