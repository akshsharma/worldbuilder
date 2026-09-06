import { error } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { getDb } from '$lib/server/db';
import * as s from '$lib/server/db/schema';
import { entityByRoute } from '$lib/domain/entities';
import { getEntity } from '$lib/server/services/entities';
import { contextSummary } from '$lib/server/services/context';
import { loadRefs } from '$lib/server/services/refs';
import { listPresence, listPresenceForFaction, listStances } from '$lib/server/services/extras';
import type { SidebarSpec } from '$lib/sidebar';

export const load: PageServerLoad = async ({ params, parent }) => {
	const def = entityByRoute(params.module);
	if (!def) error(404);
	const { world } = await parent();
	const db = await getDb();
	const id = Number(params.id);
	const row = await getEntity(db, def.type, world.id, id);
	if (!row) error(404, `${def.label} not found`);
	const [ctx, refs] = await Promise.all([
		contextSummary(db, world.id, def.type),
		loadRefs(db, world.id)
	]);

	// Module-specific side data (all world-scoped through the parent row).
	const extras: Record<string, unknown> = {};
	if (def.type === 'faction') {
		extras.stances = await listStances(db, id);
		extras.presence = await listPresenceForFaction(db, id);
		extras.members = await db
			.select({ id: s.npcs.id, name: s.npcs.name, role: s.npcs.role })
			.from(s.npcs)
			.where(and(eq(s.npcs.worldId, world.id), eq(s.npcs.factionId, id)));
	} else if (def.type === 'town') {
		extras.presence = await listPresence(db, id);
		extras.npcs = await db
			.select({ id: s.npcs.id, name: s.npcs.name, role: s.npcs.role })
			.from(s.npcs)
			.where(and(eq(s.npcs.worldId, world.id), eq(s.npcs.townId, id)));
		extras.buildings = await db
			.select()
			.from(s.buildings)
			.where(and(eq(s.buildings.worldId, world.id), eq(s.buildings.townId, id)));
		extras.maps = await db
			.select({ id: s.maps.id, updatedAt: s.maps.updatedAt })
			.from(s.maps)
			.where(and(eq(s.maps.worldId, world.id), eq(s.maps.townId, id)));
	} else if (def.type === 'kingdom') {
		extras.towns = await db
			.select({ id: s.towns.id, name: s.towns.name, size: s.towns.size })
			.from(s.towns)
			.where(and(eq(s.towns.worldId, world.id), eq(s.towns.kingdomId, id)));
		extras.stances = await db
			.select()
			.from(s.kingdomFactionRelations)
			.where(eq(s.kingdomFactionRelations.kingdomId, id));
		extras.events = await db
			.select({
				id: s.historicalEvents.id,
				name: s.historicalEvents.name,
				year: s.historicalEvents.year
			})
			.from(s.historicalEvents)
			.where(and(eq(s.historicalEvents.worldId, world.id), eq(s.historicalEvents.kingdomId, id)));
	} else if (def.type === 'deity') {
		extras.kingdoms = await db
			.select({ id: s.kingdoms.id, name: s.kingdoms.name })
			.from(s.kingdoms)
			.where(and(eq(s.kingdoms.worldId, world.id), eq(s.kingdoms.patronDeityId, id)));
		extras.factions = await db
			.select({ id: s.factions.id, name: s.factions.name })
			.from(s.factions)
			.where(and(eq(s.factions.worldId, world.id), eq(s.factions.patronDeityId, id)));
		const cal = (
			await db
				.select({ id: s.calendars.id, months: s.calendars.months })
				.from(s.calendars)
				.where(eq(s.calendars.worldId, world.id))
				.limit(1)
		)[0];
		extras.holyDays = cal
			? (
					await db
						.select()
						.from(s.holyDays)
						.where(and(eq(s.holyDays.calendarId, cal.id), eq(s.holyDays.deityId, id)))
				).map((h) => ({
					...h,
					month: cal.months[h.monthIndex]?.name ?? `month ${h.monthIndex + 1}`
				}))
			: [];
		extras.events = await db
			.select({
				id: s.historicalEvents.id,
				name: s.historicalEvents.name,
				year: s.historicalEvents.year
			})
			.from(s.historicalEvents)
			.where(and(eq(s.historicalEvents.worldId, world.id), eq(s.historicalEvents.deityId, id)));
	}

	const sidebar: SidebarSpec = {
		title: row.name,
		sub: def.pullsFrom,
		block: {
			kind: 'context',
			rows: ctx,
			entity: def.type,
			generateHref: `/worlds/${world.id}/${def.route}/${id}?edit=1`
		}
	};
	return { sidebar, def, row, refs, extras };
};
