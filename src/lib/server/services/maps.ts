/**
 * Map builder persistence + generation dispatch. No LLM anywhere here.
 */
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../db';
import * as s from '../db/schema';
import {
	buildingParamsSchema,
	hexParamsSchema,
	isHexScale,
	mapDataSchemaByScale,
	townParamsSchema,
	type HexMapData
} from '$lib/domain/maps/schemas';
import { generateHexMap, makeParentSampler } from '$lib/domain/maps/hex';
import { generateTownMap } from '$lib/domain/maps/town';
import { generateBuildingMap } from '$lib/domain/maps/building';
import { randomSeed } from '$lib/domain/maps/rng';
import { MAP_SCALES, type MapScale } from '$lib/domain/types';

export const generateMapInputSchema = z.object({
	scale: z.enum(MAP_SCALES),
	seed: z.number().int().optional(),
	params: z.record(z.string(), z.unknown()).default({}),
	mapAreaId: z.number().int().nullable().optional(),
	townId: z.number().int().nullable().optional(),
	buildingId: z.number().int().nullable().optional(),
	/** Regenerate into an existing row instead of inserting. */
	mapId: z.number().int().optional()
});

export async function listMaps(db: Db, worldId: number, scale?: MapScale) {
	const where = scale
		? and(eq(s.maps.worldId, worldId), eq(s.maps.scale, scale))
		: eq(s.maps.worldId, worldId);
	return db
		.select({
			id: s.maps.id,
			scale: s.maps.scale,
			mapAreaId: s.maps.mapAreaId,
			townId: s.maps.townId,
			buildingId: s.maps.buildingId,
			seed: s.maps.seed,
			generationParams: s.maps.generationParams,
			updatedAt: s.maps.updatedAt
		})
		.from(s.maps)
		.where(where)
		.orderBy(desc(s.maps.updatedAt));
}

export async function getMap(db: Db, worldId: number, id: number) {
	return (
		(
			await db
				.select()
				.from(s.maps)
				.where(and(eq(s.maps.worldId, worldId), eq(s.maps.id, id)))
				.limit(1)
		)[0] ?? null
	);
}

export async function generateAndSaveMap(db: Db, worldId: number, input: unknown) {
	const req = generateMapInputSchema.parse(input);
	const seed = req.seed ?? randomSeed();
	let mapData: unknown;
	let params: Record<string, unknown>;

	if (isHexScale(req.scale)) {
		const p = hexParamsSchema.parse(req.params);
		params = p;
		let sampler;
		if (p.parent) {
			const parent = await getMap(db, worldId, p.parent.mapId);
			if (!parent || !isHexScale(parent.scale))
				throw new Error('Parent map not found or not a hex map');
			sampler = makeParentSampler(parent.mapData as HexMapData, p.parent);
		}
		// Settlement pins: towns of the world (world scale) or towns of the linked kingdom (region).
		let towns = await db
			.select({ id: s.towns.id, name: s.towns.name, kingdomId: s.towns.kingdomId })
			.from(s.towns)
			.where(eq(s.towns.worldId, worldId));
		if (req.scale === 'region' && req.mapAreaId) {
			const area = (
				await db
					.select()
					.from(s.mapAreas)
					.where(and(eq(s.mapAreas.worldId, worldId), eq(s.mapAreas.id, req.mapAreaId)))
					.limit(1)
			)[0];
			if (area?.kingdomId) towns = towns.filter((t) => t.kingdomId === area.kingdomId);
		}
		mapData = generateHexMap(
			seed,
			p,
			sampler,
			towns.slice(0, 12).map((t) => ({ townId: t.id, label: t.name }))
		);
	} else if (req.scale === 'town') {
		const p = townParamsSchema.parse(req.params);
		params = p;
		mapData = generateTownMap(seed, p);
	} else {
		const p = buildingParamsSchema.parse(req.params);
		params = p;
		mapData = generateBuildingMap(seed, p);
	}

	if (req.mapId) {
		const [row] = await db
			.update(s.maps)
			.set({ seed, generationParams: params, mapData, updatedAt: new Date() })
			.where(and(eq(s.maps.worldId, worldId), eq(s.maps.id, req.mapId)))
			.returning();
		return row ?? null;
	}
	const [row] = await db
		.insert(s.maps)
		.values({
			worldId,
			scale: req.scale,
			seed,
			generationParams: params,
			mapData,
			mapAreaId: req.mapAreaId ?? null,
			townId: req.townId ?? null,
			buildingId: req.buildingId ?? null
		})
		.returning();
	return row;
}

/** Save edited map_data. The edited structure *is* the map — no regeneration. */
export async function saveMapData(db: Db, worldId: number, id: number, mapData: unknown) {
	const existing = await getMap(db, worldId, id);
	if (!existing) return null;
	const schema = mapDataSchemaByScale[existing.scale];
	const parsed = schema.parse(mapData);
	const [row] = await db
		.update(s.maps)
		.set({ mapData: parsed, updatedAt: new Date() })
		.where(and(eq(s.maps.worldId, worldId), eq(s.maps.id, id)))
		.returning();
	return row;
}

export async function deleteMap(db: Db, worldId: number, id: number) {
	const rows = await db
		.delete(s.maps)
		.where(and(eq(s.maps.worldId, worldId), eq(s.maps.id, id)))
		.returning();
	return rows.length > 0;
}

export const mapAreaInputSchema = z.object({
	name: z.string().min(1),
	scale: z.enum(['continent', 'region']),
	parentAreaId: z.number().int().nullable().optional(),
	kingdomId: z.number().int().nullable().optional(),
	description: z.string().nullable().optional()
});

export async function listMapAreas(db: Db, worldId: number) {
	return db.select().from(s.mapAreas).where(eq(s.mapAreas.worldId, worldId)).orderBy(s.mapAreas.id);
}

export async function createMapArea(db: Db, worldId: number, input: unknown) {
	const data = mapAreaInputSchema.parse(input);
	const [row] = await db
		.insert(s.mapAreas)
		.values({ ...data, worldId })
		.returning();
	return row;
}

export async function updateMapArea(db: Db, worldId: number, id: number, input: unknown) {
	const data = mapAreaInputSchema.partial().parse(input);
	const [row] = await db
		.update(s.mapAreas)
		.set(data)
		.where(and(eq(s.mapAreas.worldId, worldId), eq(s.mapAreas.id, id)))
		.returning();
	return row ?? null;
}
