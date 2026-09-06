import type { PageServerLoad } from './$types';
import { getDb } from '$lib/server/db';
import { listEntities, generatedIds } from '$lib/server/services/entities';
import { contextSummary } from '$lib/server/services/context';
import { loadRefs } from '$lib/server/services/refs';
import type { SidebarSpec } from '$lib/sidebar';
import type { Encounter } from '$lib/server/db/schema';

export const load: PageServerLoad = async ({ parent }) => {
	const { world } = await parent();
	const db = await getDb();
	const [rows, ctx, refs] = await Promise.all([
		listEntities(db, 'encounter', world.id) as Promise<Encounter[]>,
		contextSummary(db, world.id, 'encounter'),
		loadRefs(db, world.id)
	]);
	const gen = await generatedIds(
		db,
		'encounter',
		rows.map((r) => r.id)
	);
	const sidebar: SidebarSpec = {
		title: 'Encounters',
		sub: 'XP budgets come from the DMG tables; only the hook and location are generated.',
		block: {
			kind: 'context',
			rows: ctx,
			entity: 'encounter',
			generateHref: `/worlds/${world.id}/encounters/new`
		}
	};
	return { sidebar, rows: rows.map((r) => ({ ...r, generated: gen.has(r.id) })), refs };
};
