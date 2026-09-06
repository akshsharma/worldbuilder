/** Loaders for the three map editor pages. */
import { and, eq, inArray } from 'drizzle-orm';
import type { Db } from '../db';
import * as s from '../db/schema';
import { getMap, listMapAreas, listMaps } from './maps';
import { isHexScale, type HexParams } from '$lib/domain/maps/schemas';
import type { SidebarSpec } from '$lib/sidebar';

export type MapSummary = {
	id: number;
	scale: string;
	label: string;
	seed: number | null;
	parentMapId: number | null;
	mapAreaId: number | null;
	townId: number | null;
	buildingId: number | null;
};

export async function loadHexScreen(db: Db, worldId: number, url: URL) {
	const [all, areas, kingdoms] = await Promise.all([
		listMaps(db, worldId),
		listMapAreas(db, worldId),
		db
			.select({ id: s.kingdoms.id, name: s.kingdoms.name })
			.from(s.kingdoms)
			.where(eq(s.kingdoms.worldId, worldId))
	]);
	const hex = all.filter((m) => isHexScale(m.scale));
	const summaries: MapSummary[] = hex.map((m) => ({
		id: m.id,
		scale: m.scale,
		label:
			m.scale === 'world'
				? `World map · ${m.id}`
				: (areas.find((a) => a.id === m.mapAreaId)?.name ?? `${m.scale} ${m.id}`),
		seed: m.seed,
		parentMapId:
			((m.generationParams as HexParams | null)?.parent?.mapId as number | undefined) ?? null,
		mapAreaId: m.mapAreaId,
		townId: null,
		buildingId: null
	}));
	const wanted = Number(url.searchParams.get('map'));
	const id =
		summaries.find((m) => m.id === wanted)?.id ??
		summaries.find((m) => m.scale === 'world')?.id ??
		summaries[0]?.id ??
		null;
	const map = id ? await getMap(db, worldId, id) : null;
	// Breadcrumb: walk up the parent chain.
	const crumbs: MapSummary[] = [];
	let cur = summaries.find((m) => m.id === id) ?? null;
	while (cur) {
		crumbs.unshift(cur);
		cur = cur.parentMapId ? (summaries.find((m) => m.id === cur!.parentMapId) ?? null) : null;
	}
	const sidebar: SidebarSpec = {
		title: 'World / region map',
		sub: 'Hex grid + layered noise. Drill in to reuse the parent coastline at finer resolution.',
		block: { kind: 'tools', scale: 'hex' }
	};
	return { sidebar, maps: summaries, map, crumbs, areas, kingdoms };
}

export async function loadTownScreen(db: Db, worldId: number, url: URL) {
	const [all, towns] = await Promise.all([
		listMaps(db, worldId, 'town'),
		db
			.select({ id: s.towns.id, name: s.towns.name, government: s.towns.government })
			.from(s.towns)
			.where(eq(s.towns.worldId, worldId))
	]);
	const summaries: MapSummary[] = all.map((m) => ({
		id: m.id,
		scale: 'town',
		label: towns.find((t) => t.id === m.townId)?.name ?? `Town map ${m.id}`,
		seed: m.seed,
		parentMapId: null,
		mapAreaId: null,
		townId: m.townId,
		buildingId: null
	}));
	const wantedMap = Number(url.searchParams.get('map'));
	const wantedTown = Number(url.searchParams.get('town'));
	const id =
		summaries.find((m) => m.id === wantedMap)?.id ??
		summaries.find((m) => m.townId === wantedTown)?.id ??
		(wantedTown ? null : (summaries[0]?.id ?? null));
	const map = id ? await getMap(db, worldId, id) : null;
	const townId = map?.townId ?? (wantedTown || null);
	const buildings = townId
		? await db
				.select()
				.from(s.buildings)
				.where(and(eq(s.buildings.worldId, worldId), eq(s.buildings.townId, townId)))
		: [];
	const sidebar: SidebarSpec = {
		title: 'Town map',
		sub: 'Plot + road graph. Organic = Poisson-disc + Delaunay; grid = recursive subdivision.',
		block: { kind: 'tools', scale: 'town' }
	};
	return { sidebar, maps: summaries, map, towns, townId, buildings };
}

export async function loadBuildingScreen(db: Db, worldId: number, url: URL) {
	const [all, buildings, towns] = await Promise.all([
		listMaps(db, worldId, 'building'),
		db.select().from(s.buildings).where(eq(s.buildings.worldId, worldId)),
		db
			.select({ id: s.towns.id, name: s.towns.name })
			.from(s.towns)
			.where(eq(s.towns.worldId, worldId))
	]);
	const summaries: MapSummary[] = all.map((m) => ({
		id: m.id,
		scale: 'building',
		label: buildings.find((b) => b.id === m.buildingId)?.name ?? `Building map ${m.id}`,
		seed: m.seed,
		parentMapId: null,
		mapAreaId: null,
		townId: null,
		buildingId: m.buildingId
	}));
	const wantedMap = Number(url.searchParams.get('map'));
	const wantedBuilding = Number(url.searchParams.get('building'));
	const id =
		summaries.find((m) => m.id === wantedMap)?.id ??
		summaries.find((m) => m.buildingId === wantedBuilding)?.id ??
		(wantedBuilding ? null : (summaries[0]?.id ?? null));
	const map = id ? await getMap(db, worldId, id) : null;
	const buildingId = map?.buildingId ?? (wantedBuilding || null);
	const building = buildings.find((b) => b.id === buildingId) ?? null;
	// Reverse cross-links: NPCs and encounters in the building's town.
	const occupants = building?.townId
		? {
				npcs: await db
					.select({ id: s.npcs.id, name: s.npcs.name, role: s.npcs.role })
					.from(s.npcs)
					.where(and(eq(s.npcs.worldId, worldId), eq(s.npcs.townId, building.townId)))
					.limit(8),
				encounters: await db
					.select({ id: s.encounters.id, name: s.encounters.name })
					.from(s.encounters)
					.where(and(eq(s.encounters.worldId, worldId), eq(s.encounters.townId, building.townId)))
					.limit(8)
			}
		: { npcs: [], encounters: [] };
	// Town map plot that points at this building (for the breadcrumb).
	let plotRef: { mapId: number; plotId: string } | null = null;
	if (building?.townId) {
		const tm = (
			await db
				.select()
				.from(s.maps)
				.where(
					and(
						eq(s.maps.worldId, worldId),
						eq(s.maps.townId, building.townId),
						eq(s.maps.scale, 'town')
					)
				)
				.limit(1)
		)[0];
		const plot = (
			tm?.mapData as { plots?: { id: string; buildingId?: number | null }[] } | undefined
		)?.plots?.find((p) => p.buildingId === building.id);
		if (tm && plot) plotRef = { mapId: tm.id, plotId: plot.id };
	}
	const sidebar: SidebarSpec = {
		title: 'Building map',
		sub: 'BSP room subdivision with doors carved on shared walls.',
		block: { kind: 'tools', scale: 'building' }
	};
	return { sidebar, maps: summaries, map, buildings, towns, building, occupants, plotRef };
}

export async function townNames(db: Db, worldId: number, ids: number[]) {
	if (!ids.length) return [];
	return db
		.select({ id: s.towns.id, name: s.towns.name })
		.from(s.towns)
		.where(and(eq(s.towns.worldId, worldId), inArray(s.towns.id, ids)));
}
