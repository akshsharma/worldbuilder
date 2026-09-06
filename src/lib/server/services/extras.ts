/**
 * Side tables that hang off the main entities: stat blocks, NPC relationships,
 * encounter creatures (+ XP recompute), kingdom↔faction stances, town faction presence.
 */
import { and, eq, inArray, or } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../db';
import * as s from '../db/schema';
import { computeEncounterXp } from '$lib/domain/xp';
import { CREATURE_ROLES, DIFFICULTIES, PRESENCE_LEVELS, STANCES } from '$lib/domain/types';

// ---------- Stat blocks ----------
const action = z.object({ name: z.string(), description: z.string() });
export const statBlockInputSchema = z.object({
	challengeRating: z.union([z.number(), z.string()]).nullable().optional(),
	armorClass: z.number().int().nullable().optional(),
	hitPoints: z.number().int().nullable().optional(),
	hitDice: z.string().nullable().optional(),
	speed: z.record(z.string(), z.number()).nullable().optional(),
	abilityScores: z.object({
		str: z.number().int(),
		dex: z.number().int(),
		con: z.number().int(),
		int: z.number().int(),
		wis: z.number().int(),
		cha: z.number().int()
	}),
	savingThrows: z.record(z.string(), z.number()).optional(),
	skills: z.record(z.string(), z.number()).optional(),
	senses: z.string().nullable().optional(),
	languages: z.string().nullable().optional(),
	traits: z.array(action).optional(),
	actions: z.array(action).optional(),
	legendaryActions: z.array(action).optional()
});

export async function upsertNpcStatBlock(db: Db, worldId: number, npcId: number, input: unknown) {
	const data = statBlockInputSchema.parse(input);
	const npc = (
		await db
			.select()
			.from(s.npcs)
			.where(and(eq(s.npcs.worldId, worldId), eq(s.npcs.id, npcId)))
			.limit(1)
	)[0];
	if (!npc) return null;
	const values = {
		...data,
		challengeRating: data.challengeRating == null ? null : String(data.challengeRating)
	};
	if (npc.statBlockId) {
		const [row] = await db
			.update(s.statBlocks)
			.set(values)
			.where(eq(s.statBlocks.id, npc.statBlockId))
			.returning();
		return row;
	}
	const [row] = await db.insert(s.statBlocks).values(values).returning();
	await db.update(s.npcs).set({ statBlockId: row.id }).where(eq(s.npcs.id, npcId));
	return row;
}

export async function getStatBlock(db: Db, id: number | null) {
	if (!id) return null;
	return (await db.select().from(s.statBlocks).where(eq(s.statBlocks.id, id)).limit(1))[0] ?? null;
}

// ---------- NPC relationships ----------
export const relationshipInputSchema = z.object({
	relatedNpcId: z.number().int(),
	relationshipType: z.string().nullable().optional(),
	notes: z.string().nullable().optional()
});

export async function listRelationships(db: Db, worldId: number, npcId: number) {
	const rows = await db
		.select({
			npcId: s.npcRelationships.npcId,
			relatedNpcId: s.npcRelationships.relatedNpcId,
			relationshipType: s.npcRelationships.relationshipType,
			notes: s.npcRelationships.notes
		})
		.from(s.npcRelationships)
		.where(or(eq(s.npcRelationships.npcId, npcId), eq(s.npcRelationships.relatedNpcId, npcId)));
	const otherIds = [...new Set(rows.map((r) => (r.npcId === npcId ? r.relatedNpcId : r.npcId)))];
	const others = otherIds.length
		? await db
				.select({ id: s.npcs.id, name: s.npcs.name, role: s.npcs.role })
				.from(s.npcs)
				.where(and(eq(s.npcs.worldId, worldId), inArray(s.npcs.id, otherIds)))
		: [];
	return rows.map((r) => {
		const otherId = r.npcId === npcId ? r.relatedNpcId : r.npcId;
		const other = others.find((o) => o.id === otherId);
		return {
			otherId,
			otherName: other?.name ?? `NPC ${otherId}`,
			otherRole: other?.role ?? null,
			relationshipType: r.relationshipType,
			notes: r.notes,
			outgoing: r.npcId === npcId
		};
	});
}

export async function setRelationship(db: Db, worldId: number, npcId: number, input: unknown) {
	const data = relationshipInputSchema.parse(input);
	const both = await db
		.select({ id: s.npcs.id })
		.from(s.npcs)
		.where(and(eq(s.npcs.worldId, worldId), inArray(s.npcs.id, [npcId, data.relatedNpcId])));
	if (both.length !== 2) throw new Error('Both NPCs must exist in this world');
	await db
		.insert(s.npcRelationships)
		.values({
			npcId,
			relatedNpcId: data.relatedNpcId,
			relationshipType: data.relationshipType ?? null,
			notes: data.notes ?? null
		})
		.onConflictDoUpdate({
			target: [s.npcRelationships.npcId, s.npcRelationships.relatedNpcId],
			set: { relationshipType: data.relationshipType ?? null, notes: data.notes ?? null }
		});
}

export async function deleteRelationship(db: Db, npcId: number, relatedNpcId: number) {
	await db
		.delete(s.npcRelationships)
		.where(
			or(
				and(eq(s.npcRelationships.npcId, npcId), eq(s.npcRelationships.relatedNpcId, relatedNpcId)),
				and(eq(s.npcRelationships.npcId, relatedNpcId), eq(s.npcRelationships.relatedNpcId, npcId))
			)
		);
}

// ---------- Encounter creatures + XP ----------
export const creatureInputSchema = z.object({
	name: z.string().min(1),
	quantity: z.number().int().min(1).default(1),
	role: z.enum(CREATURE_ROLES).nullable().optional(),
	challengeRating: z.union([z.number(), z.string()]).nullable().optional(),
	statBlockId: z.number().int().nullable().optional()
});

export async function listCreatures(db: Db, encounterId: number) {
	return db
		.select()
		.from(s.encounterCreatures)
		.where(eq(s.encounterCreatures.encounterId, encounterId))
		.orderBy(s.encounterCreatures.id);
}

async function ownedEncounter(db: Db, worldId: number, encounterId: number) {
	return (
		(
			await db
				.select()
				.from(s.encounters)
				.where(and(eq(s.encounters.worldId, worldId), eq(s.encounters.id, encounterId)))
				.limit(1)
		)[0] ?? null
	);
}

export async function addCreature(db: Db, worldId: number, encounterId: number, input: unknown) {
	const enc = await ownedEncounter(db, worldId, encounterId);
	if (!enc) return null;
	const data = creatureInputSchema.parse(input);
	let cr = data.challengeRating == null ? null : String(data.challengeRating);
	if (cr == null && data.statBlockId)
		cr = (await getStatBlock(db, data.statBlockId))?.challengeRating ?? null;
	const [row] = await db
		.insert(s.encounterCreatures)
		.values({ ...data, encounterId, challengeRating: cr })
		.returning();
	await recomputeEncounterXp(db, worldId, encounterId);
	return row;
}

export async function updateCreature(
	db: Db,
	worldId: number,
	encounterId: number,
	creatureId: number,
	input: unknown
) {
	const enc = await ownedEncounter(db, worldId, encounterId);
	if (!enc) return null;
	const data = creatureInputSchema.partial().parse(input);
	const values: Record<string, unknown> = { ...data };
	if ('challengeRating' in data)
		values.challengeRating = data.challengeRating == null ? null : String(data.challengeRating);
	const [row] = await db
		.update(s.encounterCreatures)
		.set(values)
		.where(
			and(
				eq(s.encounterCreatures.id, creatureId),
				eq(s.encounterCreatures.encounterId, encounterId)
			)
		)
		.returning();
	await recomputeEncounterXp(db, worldId, encounterId);
	return row ?? null;
}

export async function deleteCreature(
	db: Db,
	worldId: number,
	encounterId: number,
	creatureId: number
) {
	const enc = await ownedEncounter(db, worldId, encounterId);
	if (!enc) return false;
	const rows = await db
		.delete(s.encounterCreatures)
		.where(
			and(
				eq(s.encounterCreatures.id, creatureId),
				eq(s.encounterCreatures.encounterId, encounterId)
			)
		)
		.returning();
	await recomputeEncounterXp(db, worldId, encounterId);
	return rows.length > 0;
}

/** Deterministic DMG math → xp_budget / xp_actual columns. */
export async function recomputeEncounterXp(db: Db, worldId: number, encounterId: number) {
	const enc = await ownedEncounter(db, worldId, encounterId);
	if (!enc) return null;
	const creatures = await listCreatures(db, encounterId);
	const difficulty = enc.difficulty ?? 'medium';
	const xp = computeEncounterXp(
		creatures.map((c) => ({
			challengeRating: c.challengeRating,
			quantity: c.quantity ?? 1,
			role: c.role
		})),
		enc.partyLevel,
		enc.partySize,
		difficulty
	);
	await db
		.update(s.encounters)
		.set({ xpBudget: xp.budget, xpActual: xp.adjustedXp })
		.where(eq(s.encounters.id, encounterId));
	return xp;
}

export const difficultySchema = z.enum(DIFFICULTIES);

// ---------- Kingdom ↔ faction stances ----------
export const stanceInputSchema = z.object({
	kingdomId: z.number().int(),
	stance: z.enum(STANCES),
	notes: z.string().nullable().optional()
});

export async function listStances(db: Db, factionId: number) {
	return db
		.select()
		.from(s.kingdomFactionRelations)
		.where(eq(s.kingdomFactionRelations.factionId, factionId));
}
export async function setStance(db: Db, worldId: number, factionId: number, input: unknown) {
	const data = stanceInputSchema.parse(input);
	const k = (
		await db
			.select({ id: s.kingdoms.id })
			.from(s.kingdoms)
			.where(and(eq(s.kingdoms.worldId, worldId), eq(s.kingdoms.id, data.kingdomId)))
			.limit(1)
	)[0];
	if (!k) throw new Error('Kingdom not in this world');
	await db
		.insert(s.kingdomFactionRelations)
		.values({
			factionId,
			kingdomId: data.kingdomId,
			stance: data.stance,
			notes: data.notes ?? null
		})
		.onConflictDoUpdate({
			target: [s.kingdomFactionRelations.kingdomId, s.kingdomFactionRelations.factionId],
			set: { stance: data.stance, notes: data.notes ?? null }
		});
}
export async function deleteStance(db: Db, factionId: number, kingdomId: number) {
	await db
		.delete(s.kingdomFactionRelations)
		.where(
			and(
				eq(s.kingdomFactionRelations.factionId, factionId),
				eq(s.kingdomFactionRelations.kingdomId, kingdomId)
			)
		);
}

// ---------- Town faction presence ----------
export const presenceInputSchema = z.object({
	factionId: z.number().int(),
	presenceLevel: z.enum(PRESENCE_LEVELS),
	notes: z.string().nullable().optional()
});

export async function listPresence(db: Db, townId: number) {
	return db.select().from(s.townFactionPresence).where(eq(s.townFactionPresence.townId, townId));
}
export async function listPresenceForFaction(db: Db, factionId: number) {
	return db
		.select()
		.from(s.townFactionPresence)
		.where(eq(s.townFactionPresence.factionId, factionId));
}
export async function setPresence(db: Db, worldId: number, townId: number, input: unknown) {
	const data = presenceInputSchema.parse(input);
	const f = (
		await db
			.select({ id: s.factions.id })
			.from(s.factions)
			.where(and(eq(s.factions.worldId, worldId), eq(s.factions.id, data.factionId)))
			.limit(1)
	)[0];
	if (!f) throw new Error('Faction not in this world');
	await db
		.insert(s.townFactionPresence)
		.values({
			townId,
			factionId: data.factionId,
			presenceLevel: data.presenceLevel,
			notes: data.notes ?? null
		})
		.onConflictDoUpdate({
			target: [s.townFactionPresence.townId, s.townFactionPresence.factionId],
			set: { presenceLevel: data.presenceLevel, notes: data.notes ?? null }
		});
}
export async function deletePresence(db: Db, townId: number, factionId: number) {
	await db
		.delete(s.townFactionPresence)
		.where(
			and(eq(s.townFactionPresence.townId, townId), eq(s.townFactionPresence.factionId, factionId))
		);
}
