import type { PageServerLoad } from './$types';
import { getDb } from '$lib/server/db';
import { listEntities, generatedIds } from '$lib/server/services/entities';
import { contextSummary } from '$lib/server/services/context';
import { loadRefs } from '$lib/server/services/refs';
import { getCalendar } from '$lib/server/services/calendar';
import type { SidebarSpec } from '$lib/sidebar';
import type { Era, HistoricalEvent } from '$lib/server/db/schema';

export const load: PageServerLoad = async ({ parent }) => {
	const { world } = await parent();
	const db = await getDb();
	const [eras, events, ctx, refs, calendar] = await Promise.all([
		listEntities(db, 'era', world.id) as Promise<Era[]>,
		listEntities(db, 'event', world.id) as Promise<HistoricalEvent[]>,
		contextSummary(db, world.id, 'event'),
		loadRefs(db, world.id),
		getCalendar(db, world.id)
	]);
	const gen = await generatedIds(
		db,
		'event',
		events.map((e) => e.id)
	);
	const sidebar: SidebarSpec = {
		title: 'History',
		sub: 'Eras partition the timeline; events are dated against the calendar and link back to deities, kingdoms and factions.',
		block: {
			kind: 'context',
			rows: ctx,
			entity: 'event',
			generateHref: `/worlds/${world.id}/history/new`
		}
	};
	return {
		sidebar,
		eras,
		events: events.map((e) => ({ ...e, generated: gen.has(e.id) })),
		refs,
		currentYear: calendar?.currentYear ?? null
	};
};
