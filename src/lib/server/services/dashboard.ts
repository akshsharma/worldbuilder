/**
 * Dashboard queries: per-module counts, consistency gaps, generation log tail.
 * Gaps are real queries, not hardcoded (handoff README → State).
 */
import { and, count, desc, eq, isNull, notInArray, sql } from 'drizzle-orm';
import type { Db } from '../db';
import * as s from '../db/schema';
import type { ChainKey } from '$lib/domain/entities';

export type ModuleCounts = Record<ChainKey, number>;

export async function moduleCounts(db: Db, worldId: number): Promise<ModuleCounts> {
	const [d, cal, ev, k, f, t, n, e] = await Promise.all([
		db.select({ n: count() }).from(s.deities).where(eq(s.deities.worldId, worldId)),
		db.select({ n: count() }).from(s.calendars).where(eq(s.calendars.worldId, worldId)),
		db
			.select({ n: count() })
			.from(s.historicalEvents)
			.where(eq(s.historicalEvents.worldId, worldId)),
		db.select({ n: count() }).from(s.kingdoms).where(eq(s.kingdoms.worldId, worldId)),
		db.select({ n: count() }).from(s.factions).where(eq(s.factions.worldId, worldId)),
		db.select({ n: count() }).from(s.towns).where(eq(s.towns.worldId, worldId)),
		db.select({ n: count() }).from(s.npcs).where(eq(s.npcs.worldId, worldId)),
		db.select({ n: count() }).from(s.encounters).where(eq(s.encounters.worldId, worldId))
	]);
	return {
		pantheon: d[0].n,
		calendar: cal[0].n,
		history: ev[0].n,
		kingdoms: k[0].n,
		factions: f[0].n,
		towns: t[0].n,
		npcs: n[0].n,
		encounters: e[0].n
	};
}

/** Rough "fill" per module: what counts as complete for the chain bar. */
export const COMPLETE_AT: Record<ChainKey, number> = {
	pantheon: 5,
	calendar: 1,
	history: 6,
	kingdoms: 3,
	factions: 3,
	towns: 5,
	npcs: 10,
	encounters: 4
};

export type ModuleState = 'empty' | 'partial' | 'complete';
export function moduleState(key: ChainKey, n: number): ModuleState {
	if (n === 0) return 'empty';
	return n >= COMPLETE_AT[key] ? 'complete' : 'partial';
}
export function fillPercent(key: ChainKey, n: number): number {
	return Math.min(100, Math.round((n / COMPLETE_AT[key]) * 100));
}

export type Gap = { title: string; rows: string[]; href: string };

export async function consistencyGaps(db: Db, worldId: number): Promise<Gap[]> {
	const gaps: Gap[] = [];
	const townsWithNpcs = db
		.select({ id: s.npcs.townId })
		.from(s.npcs)
		.where(and(eq(s.npcs.worldId, worldId), sql`${s.npcs.townId} is not null`));
	const emptyTowns = await db
		.select({ name: s.towns.name })
		.from(s.towns)
		.where(and(eq(s.towns.worldId, worldId), notInArray(s.towns.id, townsWithNpcs)));
	if (emptyTowns.length)
		gaps.push({
			title: `${emptyTowns.length} town${emptyTowns.length > 1 ? 's have' : ' has'} no NPCs`,
			rows: emptyTowns.map((t) => t.name),
			href: 'npcs'
		});

	const godless = await db
		.select({ name: s.factions.name })
		.from(s.factions)
		.where(and(eq(s.factions.worldId, worldId), isNull(s.factions.patronDeityId)));
	if (godless.length)
		gaps.push({
			title: `${godless.length} faction${godless.length > 1 ? 's lack' : ' lacks'} a patron deity`,
			rows: godless.map((f) => f.name),
			href: 'factions'
		});

	const unlinkedRegions = await db
		.select({ name: s.mapAreas.name })
		.from(s.mapAreas)
		.where(
			and(
				eq(s.mapAreas.worldId, worldId),
				eq(s.mapAreas.scale, 'region'),
				isNull(s.mapAreas.kingdomId)
			)
		);
	if (unlinkedRegions.length)
		gaps.push({
			title: `Region map${unlinkedRegions.length > 1 ? 's have' : ' has'} no linked kingdom`,
			rows: unlinkedRegions.map((r) => r.name),
			href: 'maps/hex'
		});

	const capitalless = await db
		.select({ name: s.kingdoms.name })
		.from(s.kingdoms)
		.where(and(eq(s.kingdoms.worldId, worldId), isNull(s.kingdoms.capitalTownId)));
	if (capitalless.length)
		gaps.push({
			title: `${capitalless.length} kingdom${capitalless.length > 1 ? 's have' : ' has'} no capital`,
			rows: capitalless.map((k) => k.name),
			href: 'kingdoms'
		});

	const cal = await db
		.select({ currentYear: s.calendars.currentYear })
		.from(s.calendars)
		.where(eq(s.calendars.worldId, worldId))
		.limit(1);
	if (cal[0]?.currentYear != null) {
		const future = await db
			.select({ name: s.historicalEvents.name })
			.from(s.historicalEvents)
			.where(
				and(
					eq(s.historicalEvents.worldId, worldId),
					sql`${s.historicalEvents.year} > ${cal[0].currentYear}`
				)
			);
		if (future.length)
			gaps.push({
				title: `${future.length} event${future.length > 1 ? 's are' : ' is'} dated after the current year`,
				rows: future.map((e) => e.name),
				href: 'history'
			});
	}
	return gaps;
}

export type LogEntry = {
	id: number;
	entityType: string;
	entityId: number;
	name: string;
	userEdited: boolean;
	generatedAt: string;
	href: string;
};

const ROUTE_BY_LOG_TYPE: Record<string, string> = {
	deity: 'pantheon',
	historical_event: 'history',
	kingdom: 'kingdoms',
	faction: 'factions',
	town: 'towns',
	npc: 'npcs',
	encounter: 'encounters'
};

/** generation_log has no world_id; scope by joining against each world-scoped table's ids. */
export async function generationLogTail(db: Db, worldId: number, limit = 6): Promise<LogEntry[]> {
	const rows = await db
		.select()
		.from(s.generationLog)
		.orderBy(desc(s.generationLog.generatedAt))
		.limit(200);
	const out: LogEntry[] = [];
	const nameCache = new Map<string, string | null>();
	for (const r of rows) {
		if (out.length >= limit) break;
		const key = `${r.entityType}:${r.entityId}`;
		if (!nameCache.has(key))
			nameCache.set(key, await entityName(db, worldId, r.entityType, r.entityId));
		const nm = nameCache.get(key);
		if (!nm) continue; // belongs to another world (or was deleted)
		const route = ROUTE_BY_LOG_TYPE[r.entityType] ?? r.entityType;
		out.push({
			id: r.id,
			entityType: r.entityType,
			entityId: r.entityId,
			name: nm,
			userEdited: r.userEdited ?? false,
			generatedAt: r.generatedAt?.toISOString() ?? '',
			href: `${route}/${r.entityId}`
		});
	}
	return out;
}

async function entityName(
	db: Db,
	worldId: number,
	entityType: string,
	id: number
): Promise<string | null> {
	const pick = async (
		t:
			| typeof s.deities
			| typeof s.historicalEvents
			| typeof s.kingdoms
			| typeof s.factions
			| typeof s.towns
			| typeof s.npcs
			| typeof s.encounters
	) =>
		(
			await db
				.select({ name: t.name })
				.from(t)
				.where(and(eq(t.id, id), eq(t.worldId, worldId)))
				.limit(1)
		)[0]?.name ?? null;
	switch (entityType) {
		case 'deity':
			return pick(s.deities);
		case 'historical_event':
			return pick(s.historicalEvents);
		case 'kingdom':
			return pick(s.kingdoms);
		case 'faction':
			return pick(s.factions);
		case 'town':
			return pick(s.towns);
		case 'npc':
			return pick(s.npcs);
		case 'encounter':
			return pick(s.encounters);
		default:
			return null;
	}
}

export async function mapCounts(db: Db, worldId: number) {
	const rows = await db
		.select({ scale: s.maps.scale, n: count() })
		.from(s.maps)
		.where(eq(s.maps.worldId, worldId))
		.groupBy(s.maps.scale);
	const by: Record<string, number> = {};
	for (const r of rows) by[r.scale] = r.n;
	const buildings = await db
		.select({ n: count() })
		.from(s.buildings)
		.where(eq(s.buildings.worldId, worldId));
	return {
		world: by.world ?? 0,
		continent: by.continent ?? 0,
		region: by.region ?? 0,
		town: by.town ?? 0,
		building: by.building ?? 0,
		buildingsTotal: buildings[0].n
	};
}
