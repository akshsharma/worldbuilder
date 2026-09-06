/**
 * zod schemas for `maps.map_data`, one per scale (spec §7.2).
 * The DB column is untyped JSONB; these are the contract.
 */
import { z } from 'zod';

export const BIOMES = [
	'ocean',
	'shallow',
	'plains',
	'forest',
	'mountain',
	'desert',
	'tundra',
	'swamp'
] as const;
export type Biome = (typeof BIOMES)[number];

export const hexTileSchema = z.object({
	q: z.number().int(),
	r: z.number().int(),
	elevation: z.number().min(0).max(1),
	moisture: z.number().min(0).max(1),
	biome: z.enum(BIOMES),
	hasRiver: z.boolean()
});
export type HexTile = z.infer<typeof hexTileSchema>;

export const settlementPinSchema = z.object({
	q: z.number().int(),
	r: z.number().int(),
	townId: z.number().int().nullable().optional(),
	label: z.string()
});
export type SettlementPin = z.infer<typeof settlementPinSchema>;

export const hexMapDataSchema = z.object({
	gridType: z.literal('hex'),
	width: z.number().int().positive(),
	height: z.number().int().positive(),
	tiles: z.array(hexTileSchema),
	/** Ordered downhill paths (lists of [q,r]) so rivers render as polylines. */
	rivers: z.array(z.array(z.tuple([z.number().int(), z.number().int()]))).default([]),
	settlements: z.array(settlementPinSchema).default([])
});
export type HexMapData = z.infer<typeof hexMapDataSchema>;

export const hexParamsSchema = z.object({
	width: z.number().int().min(6).max(120).default(40),
	height: z.number().int().min(6).max(90).default(30),
	seaLevel: z.number().min(0).max(1).default(0.34),
	mountainRatio: z.number().min(0).max(1).default(0.18),
	riverCount: z.number().int().min(0).max(40).default(8),
	/** When drilling in: the parent map + the axial window of it this map refines. */
	parent: z
		.object({
			mapId: z.number().int(),
			q0: z.number().int(),
			r0: z.number().int(),
			width: z.number().int().positive(),
			height: z.number().int().positive()
		})
		.optional()
});
export type HexParams = z.infer<typeof hexParamsSchema>;

export const PLOT_TYPES = [
	'residence',
	'shop',
	'temple',
	'tavern',
	'keep',
	'market',
	'guild'
] as const;
export type PlotType = (typeof PLOT_TYPES)[number];

export const townPlotSchema = z.object({
	id: z.string(),
	x: z.number(),
	y: z.number(),
	buildingType: z.enum(PLOT_TYPES),
	buildingId: z.number().int().nullable().optional()
});
export type TownPlot = z.infer<typeof townPlotSchema>;

export const townRoadSchema = z.object({
	id: z.string(),
	from: z.string(),
	to: z.string(),
	roadType: z.enum(['main', 'street', 'lane'])
});
export type TownRoad = z.infer<typeof townRoadSchema>;

export const townMapDataSchema = z.object({
	layoutStyle: z.enum(['organic', 'grid']),
	width: z.number().positive().default(640),
	height: z.number().positive().default(440),
	plots: z.array(townPlotSchema),
	roads: z.array(townRoadSchema),
	/** Optional decorative river polyline through town. */
	river: z.array(z.tuple([z.number(), z.number()])).default([])
});
export type TownMapData = z.infer<typeof townMapDataSchema>;

export const townParamsSchema = z.object({
	layoutStyle: z.enum(['organic', 'grid']).default('organic'),
	plotCount: z.number().int().min(4).max(200).default(34),
	width: z.number().positive().default(640),
	height: z.number().positive().default(440),
	hasRiver: z.boolean().default(true)
});
export type TownParams = z.infer<typeof townParamsSchema>;

export const ROOM_TYPES = [
	'hall',
	'kitchen',
	'store',
	'cellar',
	'bedroom',
	'shrine',
	'workshop',
	'vault'
] as const;
export type RoomType = (typeof ROOM_TYPES)[number];

export const roomSchema = z.object({
	id: z.string(),
	x: z.number().int(),
	y: z.number().int(),
	w: z.number().int().positive(),
	h: z.number().int().positive(),
	roomType: z.enum(ROOM_TYPES)
});
export type Room = z.infer<typeof roomSchema>;

export const doorSchema = z.object({
	id: z.string(),
	roomA: z.string(),
	roomB: z.string(),
	x: z.number(),
	y: z.number(),
	orientation: z.enum(['vertical', 'horizontal'])
});
export type Door = z.infer<typeof doorSchema>;

export const buildingMapDataSchema = z.object({
	width: z.number().int().positive(),
	height: z.number().int().positive(),
	rooms: z.array(roomSchema),
	doors: z.array(doorSchema)
});
export type BuildingMapData = z.infer<typeof buildingMapDataSchema>;

export const buildingParamsSchema = z.object({
	width: z.number().int().min(6).max(80).default(30),
	height: z.number().int().min(6).max(80).default(20),
	minRoomSize: z.number().int().min(3).max(20).default(5),
	maxDepth: z.number().int().min(1).max(8).default(4)
});
export type BuildingParams = z.infer<typeof buildingParamsSchema>;

export const mapDataSchemaByScale = {
	world: hexMapDataSchema,
	continent: hexMapDataSchema,
	region: hexMapDataSchema,
	town: townMapDataSchema,
	building: buildingMapDataSchema
} as const;

export type AnyMapData = HexMapData | TownMapData | BuildingMapData;

export function isHexScale(scale: string): scale is 'world' | 'continent' | 'region' {
	return scale === 'world' || scale === 'continent' || scale === 'region';
}
