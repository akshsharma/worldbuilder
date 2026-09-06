import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getDb } from '$lib/server/db';
import { entityByRoute } from '$lib/domain/entities';
import { generatedIds, listEntities } from '$lib/server/services/entities';
import { contextSummary } from '$lib/server/services/context';
import { loadRefs } from '$lib/server/services/refs';
import type { SidebarSpec } from '$lib/sidebar';

export const load: PageServerLoad = async ({ params, parent }) => {
	const def = entityByRoute(params.module);
	if (!def) error(404);
	const { world } = await parent();
	const db = await getDb();
	const [rows, ctx, refs] = await Promise.all([
		listEntities(db, def.type, world.id),
		contextSummary(db, world.id, def.type),
		loadRefs(db, world.id)
	]);
	const gen = await generatedIds(
		db,
		def.type,
		rows.map((r) => r.id)
	);
	const sidebar: SidebarSpec = {
		title: def.plural,
		sub: def.pullsFrom,
		block: {
			kind: 'context',
			rows: ctx,
			entity: def.type,
			generateHref: `/worlds/${world.id}/${def.route}/new`
		}
	};
	return { sidebar, def, rows: rows.map((r) => ({ ...r, generated: gen.has(r.id) })), refs };
};
