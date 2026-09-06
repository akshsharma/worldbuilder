/**
 * Generic, world-scoped CRUD for every content entity.
 * Every query is explicitly scoped by world_id (spec §3).
 * PATCH automatically records changed fields in user_edited_fields (spec §5.3).
 */
import { and, asc, eq, inArray, type SQL } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import type { Db } from '../db';
import * as s from '../db/schema';
import { ENTITIES, entityInputSchema, type EntityType } from '$lib/domain/entities';

export type EntityRow = {
	id: number;
	worldId: number;
	name: string;
	userEditedFields?: string[];
} & Record<string, unknown>;

type EntityTable = PgTable & {
	id: PgColumn;
	worldId: PgColumn;
	name: PgColumn;
};

const TABLES: Record<EntityType, EntityTable> = {
	deity: s.deities,
	era: s.eras,
	event: s.historicalEvents,
	kingdom: s.kingdoms,
	faction: s.factions,
	town: s.towns,
	npc: s.npcs,
	encounter: s.encounters,
	building: s.buildings
};

const TRACKS_EDITS: Record<EntityType, boolean> = {
	deity: true,
	era: false,
	event: true,
	kingdom: true,
	faction: true,
	town: true,
	npc: true,
	encounter: true,
	building: false
};

/** DB table name for generation_log.entity_type. */
export const LOG_ENTITY_TYPE: Record<EntityType, string> = {
	deity: 'deity',
	era: 'era',
	event: 'historical_event',
	kingdom: 'kingdom',
	faction: 'faction',
	town: 'town',
	npc: 'npc',
	encounter: 'encounter',
	building: 'building'
};

function orderFor(type: EntityType): SQL | PgColumn {
	if (type === 'era') return asc(s.eras.orderIndex);
	if (type === 'event') return asc(s.historicalEvents.year);
	return asc(TABLES[type].id);
}

export async function listEntities(
	db: Db,
	type: EntityType,
	worldId: number
): Promise<EntityRow[]> {
	const t = TABLES[type];
	const rows = await db.select().from(t).where(eq(t.worldId, worldId)).orderBy(orderFor(type));
	return rows as EntityRow[];
}

export async function getEntity(
	db: Db,
	type: EntityType,
	worldId: number,
	id: number
): Promise<EntityRow | null> {
	const t = TABLES[type];
	const rows = await db
		.select()
		.from(t)
		.where(and(eq(t.worldId, worldId), eq(t.id, id)))
		.limit(1);
	return (rows[0] as EntityRow | undefined) ?? null;
}

export async function getEntitiesByIds(
	db: Db,
	type: EntityType,
	worldId: number,
	ids: number[]
): Promise<EntityRow[]> {
	if (ids.length === 0) return [];
	const t = TABLES[type];
	const rows = await db
		.select()
		.from(t)
		.where(and(eq(t.worldId, worldId), inArray(t.id, ids)));
	return rows as EntityRow[];
}

export type GenerationMeta = { model: string; promptContext: unknown };

function stripUndefined(obj: Record<string, unknown>): Record<string, unknown> {
	return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}

/**
 * Create. `userEditedFields` = every field the user supplied when no
 * generation meta is attached (a fully manual entry); when created from an
 * accepted candidate, only fields in `manualFields` are marked.
 */
export async function createEntity(
	db: Db,
	type: EntityType,
	worldId: number,
	input: Record<string, unknown>,
	opts: { generation?: GenerationMeta; manualFields?: string[] } = {}
): Promise<EntityRow> {
	const data = entityInputSchema(type, 'create').parse(input);
	const values: Record<string, unknown> = { ...stripUndefined(data), worldId };
	if (TRACKS_EDITS[type]) {
		values.userEditedFields = opts.generation
			? (opts.manualFields ?? [])
			: Object.keys(data).filter((k) => data[k] !== null && data[k] !== undefined);
	}
	const t = TABLES[type];
	const [row] = (await db.insert(t).values(values).returning()) as EntityRow[];
	if (opts.generation) await logGeneration(db, type, row.id, opts.generation, false);
	return row;
}

/**
 * Manual edit: every changed field is appended to user_edited_fields.
 * Pass `fromGeneration` when the change is an accepted regenerate-field
 * candidate — then the field is *removed* from the locked list (it is now
 * model output again) and a generation_log row is written.
 */
export async function updateEntity(
	db: Db,
	type: EntityType,
	worldId: number,
	id: number,
	input: Record<string, unknown>,
	opts: { fromGeneration?: GenerationMeta; unlock?: string[]; lock?: string[] } = {}
): Promise<EntityRow | null> {
	const existing = await getEntity(db, type, worldId, id);
	if (!existing) return null;
	const patch = stripUndefined(entityInputSchema(type, 'patch').parse(input));
	const changed = Object.keys(patch).filter(
		(k) => JSON.stringify(patch[k]) !== JSON.stringify(existing[k])
	);
	const values: Record<string, unknown> = { ...patch };
	if (TRACKS_EDITS[type]) {
		let locked = new Set(existing.userEditedFields ?? []);
		if (opts.fromGeneration) changed.forEach((k) => locked.delete(k));
		else changed.forEach((k) => locked.add(k));
		opts.lock?.forEach((k) => locked.add(k));
		opts.unlock?.forEach((k) => locked.delete(k));
		locked = new Set([...locked].filter((k) => ENTITIES[type].fields.some((f) => f.key === k)));
		values.userEditedFields = [...locked];
	}
	const t = TABLES[type];
	const [row] = (await db
		.update(t)
		.set(values)
		.where(and(eq(t.worldId, worldId), eq(t.id, id)))
		.returning()) as EntityRow[];
	if (opts.fromGeneration) await logGeneration(db, type, id, opts.fromGeneration, false);
	else if (changed.length > 0) await markLogEdited(db, type, id);
	return row;
}

export async function deleteEntity(
	db: Db,
	type: EntityType,
	worldId: number,
	id: number
): Promise<boolean> {
	const t = TABLES[type];
	const rows = await db
		.delete(t)
		.where(and(eq(t.worldId, worldId), eq(t.id, id)))
		.returning();
	return rows.length > 0;
}

export async function logGeneration(
	db: Db,
	type: EntityType,
	entityId: number,
	meta: GenerationMeta,
	userEdited: boolean
) {
	await db.insert(s.generationLog).values({
		entityType: LOG_ENTITY_TYPE[type],
		entityId,
		promptContext: meta.promptContext,
		modelUsed: meta.model,
		userEdited
	});
}

async function markLogEdited(db: Db, type: EntityType, entityId: number) {
	await db
		.update(s.generationLog)
		.set({ userEdited: true })
		.where(
			and(
				eq(s.generationLog.entityType, LOG_ENTITY_TYPE[type]),
				eq(s.generationLog.entityId, entityId)
			)
		);
}

/** ids of entities of this type that have at least one generation_log row (drives the `ctx ✓` chip). */
export async function generatedIds(db: Db, type: EntityType, ids: number[]): Promise<Set<number>> {
	if (ids.length === 0) return new Set();
	const rows = await db
		.select({ id: s.generationLog.entityId })
		.from(s.generationLog)
		.where(
			and(
				eq(s.generationLog.entityType, LOG_ENTITY_TYPE[type]),
				inArray(s.generationLog.entityId, ids)
			)
		);
	return new Set(rows.map((r) => r.id));
}
