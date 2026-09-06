import type { PageServerLoad } from './$types';
import { getDb } from '$lib/server/db';
import { getCalendar } from '$lib/server/services/calendar';
import { loadRefs } from '$lib/server/services/refs';
import { contextSummary } from '$lib/server/services/context';
import type { SidebarSpec } from '$lib/sidebar';

export const load: PageServerLoad = async ({ parent }) => {
	const { world } = await parent();
	const db = await getDb();
	const [calendar, refs, ctx] = await Promise.all([
		getCalendar(db, world.id),
		loadRefs(db, world.id),
		contextSummary(db, world.id, 'era')
	]);
	const sidebar: SidebarSpec = {
		title: 'Calendar',
		sub: 'Months, week days and holy days. History years and holy days are validated against this.',
		block: {
			kind: 'context',
			rows: ctx.slice(0, 1),
			entity: 'era',
			generateHref: `/worlds/${world.id}/history`
		}
	};
	return { sidebar, calendar, deities: refs.deity };
};
