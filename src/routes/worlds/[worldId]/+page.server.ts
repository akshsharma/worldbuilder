import { desc, eq } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { getDb } from '$lib/server/db';
import * as s from '$lib/server/db/schema';
import { consistencyGaps, generationLogTail, fillPercent } from '$lib/server/services/dashboard';
import { CHAIN, type ChainKey } from '$lib/domain/entities';
import type { SidebarSpec } from '$lib/sidebar';

export const load: PageServerLoad = async ({ parent }) => {
	const { world, counts, states, maps } = await parent();
	const db = await getDb();
	const worldId = world.id;
	const [gaps, log, calendar, recentNpcs, recentEncounters, recentEras, recentTownMaps] =
		await Promise.all([
			consistencyGaps(db, worldId),
			generationLogTail(db, worldId, 6),
			db.select().from(s.calendars).where(eq(s.calendars.worldId, worldId)).limit(1),
			db
				.select({ id: s.npcs.id, name: s.npcs.name, role: s.npcs.role })
				.from(s.npcs)
				.where(eq(s.npcs.worldId, worldId))
				.orderBy(desc(s.npcs.id))
				.limit(1),
			db
				.select({
					id: s.encounters.id,
					name: s.encounters.name,
					difficulty: s.encounters.difficulty
				})
				.from(s.encounters)
				.where(eq(s.encounters.worldId, worldId))
				.orderBy(desc(s.encounters.id))
				.limit(1),
			db
				.select({ id: s.eras.id, name: s.eras.name })
				.from(s.eras)
				.where(eq(s.eras.worldId, worldId))
				.orderBy(desc(s.eras.id))
				.limit(1),
			db
				.select({ id: s.maps.id, townId: s.maps.townId })
				.from(s.maps)
				.where(eq(s.maps.worldId, worldId))
				.orderBy(desc(s.maps.updatedAt))
				.limit(1)
		]);

	// Suggested next step = first chain module that isn't complete.
	const next = CHAIN.find((c) => states[c.key] !== 'complete') ?? null;
	const upstream = next
		? CHAIN.slice(0, CHAIN.indexOf(next)).map((c) => ({ label: c.key, count: counts[c.key] }))
		: [];
	const fills = Object.fromEntries(
		CHAIN.map((c) => [c.key, fillPercent(c.key, counts[c.key])])
	) as Record<ChainKey, number>;

	const recents = [
		...recentNpcs.map((n) => ({
			title: n.name,
			sub: `NPC · ${n.role ?? 'no role'}`,
			href: `npcs/${n.id}`
		})),
		...recentEncounters.map((e) => ({
			title: e.name,
			sub: `Encounter · ${e.difficulty ?? 'unrated'}`,
			href: `encounters/${e.id}`
		})),
		...recentEras.map((e) => ({ title: e.name, sub: 'Era timeline', href: `history` })),
		...recentTownMaps.map((m) => ({
			title: m.townId ? `Town ${m.townId} map` : 'Latest map',
			sub: 'Map editor',
			href: m.townId ? `maps/town?map=${m.id}` : `maps/hex?map=${m.id}`
		}))
	];

	const sidebar: SidebarSpec = {
		title: 'World dashboard',
		sub: 'Chain state, consistency gaps, and the right next generation.',
		block: { kind: 'gaps', gaps }
	};
	return {
		sidebar,
		gaps,
		log,
		calendar: calendar[0] ?? null,
		next: next
			? { key: next.key, label: next.label, route: next.route, state: states[next.key] }
			: null,
		upstream,
		fills,
		recents,
		maps,
		populated: CHAIN.filter((c) => counts[c.key] > 0).length
	};
};
