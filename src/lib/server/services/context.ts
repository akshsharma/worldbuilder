/**
 * Context assembly — walks FKs per the dependency chain so a generation call
 * for entity X sees everything to its left (spec §1, §3).
 *
 *   pantheon -> calendar -> history -> kingdoms -> factions -> towns -> npcs -> encounters
 */
import { and, eq, inArray } from 'drizzle-orm';
import type { Db } from '../db';
import * as s from '../db/schema';
import type { EntityType } from '$lib/domain/entities';

export type ContextRow = { module: string; detail: string; count: number };

export type ContextBundle = {
	world: { id: number; name: string; genreTags: string[]; toneNotes: string | null };
	pantheon?: Array<Pick<s.Deity, 'id' | 'name' | 'titles' | 'alignment' | 'domains' | 'tenets'>>;
	calendar?: {
		name: string;
		currentYear: number | null;
		months: s.CalendarMonth[];
		holyDays: Array<{ name: string; monthIndex: number; day: number; deityId: number | null }>;
	} | null;
	eras?: Array<Pick<s.Era, 'id' | 'name' | 'startYear' | 'endYear' | 'description'>>;
	events?: Array<
		Pick<
			s.HistoricalEvent,
			'id' | 'name' | 'year' | 'eraId' | 'deityId' | 'kingdomId' | 'factionId' | 'description'
		>
	>;
	kingdoms?: Array<
		Pick<
			s.Kingdom,
			| 'id'
			| 'name'
			| 'governmentType'
			| 'alignment'
			| 'patronDeityId'
			| 'foundingYear'
			| 'capitalTownId'
			| 'description'
		>
	>;
	factions?: Array<
		Pick<
			s.Faction,
			| 'id'
			| 'name'
			| 'factionType'
			| 'alignment'
			| 'goals'
			| 'methods'
			| 'patronDeityId'
			| 'headquartersTownId'
			| 'description'
		> & { stances?: Array<{ kingdomId: number; stance: string }> }
	>;
	towns?: Array<
		Pick<
			s.Town,
			| 'id'
			| 'name'
			| 'kingdomId'
			| 'size'
			| 'population'
			| 'government'
			| 'notableLocations'
			| 'description'
		> & { factionPresence?: Array<{ factionId: number; presenceLevel: string }> }
	>;
	npcs?: Array<
		Pick<
			s.Npc,
			| 'id'
			| 'name'
			| 'race'
			| 'role'
			| 'townId'
			| 'factionId'
			| 'alignment'
			| 'personalityTraits'
			| 'secret'
			| 'description'
		>
	>;
	/** Human-readable summary rows for the sidebar's "Context this pulls" panel. */
	summary: ContextRow[];
};

const CHAIN_DEPTH: Record<EntityType, number> = {
	deity: 0,
	era: 2,
	event: 2,
	kingdom: 3,
	faction: 4,
	town: 5,
	npc: 6,
	encounter: 7,
	building: 5
};

/**
 * Build the context for generating `type` in `worldId`. `current` is the
 * partial entity being generated; its FK values (townId, factionId…) narrow
 * the downstream context to the linked rows plus their neighbors.
 */
export async function assembleContext(
	db: Db,
	worldId: number,
	type: EntityType,
	current: Record<string, unknown> = {}
): Promise<ContextBundle> {
	const world = await db.query.worlds.findFirst({ where: eq(s.worlds.id, worldId) });
	if (!world) throw new Error(`World ${worldId} not found`);
	const depth = CHAIN_DEPTH[type];
	const bundle: ContextBundle = {
		world: {
			id: world.id,
			name: world.name,
			genreTags: world.genreTags ?? [],
			toneNotes: world.toneNotes
		},
		summary: []
	};

	// Pantheon (everything after it pulls it; deities themselves see siblings for consistency)
	const deities = await db.select().from(s.deities).where(eq(s.deities.worldId, worldId));
	bundle.pantheon = deities.map((d) => ({
		id: d.id,
		name: d.name,
		titles: d.titles,
		alignment: d.alignment,
		domains: d.domains,
		tenets: d.tenets
	}));
	bundle.summary.push({
		module: 'Pantheon',
		detail: `${deities.length} deities`,
		count: deities.length
	});
	if (depth < 1) return bundle;

	// Calendar
	const calendar = await db.query.calendars.findFirst({ where: eq(s.calendars.worldId, worldId) });
	if (calendar) {
		const hd = await db.select().from(s.holyDays).where(eq(s.holyDays.calendarId, calendar.id));
		bundle.calendar = {
			name: calendar.name,
			currentYear: calendar.currentYear,
			months: calendar.months,
			holyDays: hd.map((h) => ({
				name: h.name,
				monthIndex: h.monthIndex,
				day: h.day,
				deityId: h.deityId
			}))
		};
		bundle.summary.push({
			module: 'Calendar',
			detail: `${calendar.months.length} months · year ${calendar.currentYear ?? 1}`,
			count: 1
		});
	} else {
		bundle.calendar = null;
		bundle.summary.push({ module: 'Calendar', detail: 'not set', count: 0 });
	}
	if (depth < 2) return bundle;

	// History
	const eras = await db
		.select()
		.from(s.eras)
		.where(eq(s.eras.worldId, worldId))
		.orderBy(s.eras.orderIndex);
	const events = await db
		.select()
		.from(s.historicalEvents)
		.where(eq(s.historicalEvents.worldId, worldId))
		.orderBy(s.historicalEvents.year);
	bundle.eras = eras.map((e) => ({
		id: e.id,
		name: e.name,
		startYear: e.startYear,
		endYear: e.endYear,
		description: e.description
	}));
	bundle.events = events.map((e) => ({
		id: e.id,
		name: e.name,
		year: e.year,
		eraId: e.eraId,
		deityId: e.deityId,
		kingdomId: e.kingdomId,
		factionId: e.factionId,
		description: e.description
	}));
	bundle.summary.push({
		module: 'History',
		detail: `${eras.length} eras · ${events.length} events`,
		count: events.length
	});
	if (depth < 3) return bundle;

	// Kingdoms
	const kingdoms = await db.select().from(s.kingdoms).where(eq(s.kingdoms.worldId, worldId));
	bundle.kingdoms = kingdoms.map((k) => ({
		id: k.id,
		name: k.name,
		governmentType: k.governmentType,
		alignment: k.alignment,
		patronDeityId: k.patronDeityId,
		foundingYear: k.foundingYear,
		capitalTownId: k.capitalTownId,
		description: k.description
	}));
	bundle.summary.push({
		module: 'Kingdoms',
		detail: `${kingdoms.length} rows`,
		count: kingdoms.length
	});
	if (depth < 4) return bundle;

	// Factions (+ stances)
	const factions = await db.select().from(s.factions).where(eq(s.factions.worldId, worldId));
	const stances = factions.length
		? await db
				.select()
				.from(s.kingdomFactionRelations)
				.where(
					inArray(
						s.kingdomFactionRelations.factionId,
						factions.map((f) => f.id)
					)
				)
		: [];
	bundle.factions = factions.map((f) => ({
		id: f.id,
		name: f.name,
		factionType: f.factionType,
		alignment: f.alignment,
		goals: f.goals,
		methods: f.methods,
		patronDeityId: f.patronDeityId,
		headquartersTownId: f.headquartersTownId,
		description: f.description,
		stances: stances
			.filter((st) => st.factionId === f.id)
			.map((st) => ({ kingdomId: st.kingdomId, stance: st.stance }))
	}));
	bundle.summary.push({
		module: 'Factions',
		detail: `${factions.length} rows`,
		count: factions.length
	});
	if (depth < 5) return bundle;

	// Towns — all towns as a roster; the linked town (if any) gets faction presence detail
	const towns = await db.select().from(s.towns).where(eq(s.towns.worldId, worldId));
	const linkedTownId = typeof current.townId === 'number' ? current.townId : null;
	const presence = towns.length
		? await db
				.select()
				.from(s.townFactionPresence)
				.where(
					inArray(
						s.townFactionPresence.townId,
						towns.map((t) => t.id)
					)
				)
		: [];
	bundle.towns = towns.map((t) => ({
		id: t.id,
		name: t.name,
		kingdomId: t.kingdomId,
		size: t.size,
		population: t.population,
		government: t.government,
		notableLocations: t.notableLocations,
		description: t.description,
		factionPresence: presence
			.filter((p) => p.townId === t.id)
			.map((p) => ({ factionId: p.factionId, presenceLevel: p.presenceLevel }))
	}));
	bundle.summary.push({
		module: 'Towns',
		detail: linkedTownId ? `linked town + ${towns.length - 1} others` : `${towns.length} rows`,
		count: towns.length
	});
	if (depth < 6) return bundle;

	// NPCs — same town / same faction as the current entity, or the linked NPC for encounters.
	const npcFilters = [eq(s.npcs.worldId, worldId)];
	const linkedFactionId = typeof current.factionId === 'number' ? current.factionId : null;
	const linkedNpcId = typeof current.npcId === 'number' ? current.npcId : null;
	let npcRows = await db
		.select()
		.from(s.npcs)
		.where(and(...npcFilters));
	if (type === 'npc') {
		npcRows = npcRows.filter(
			(n) =>
				(linkedTownId && n.townId === linkedTownId) ||
				(linkedFactionId && n.factionId === linkedFactionId)
		);
		npcRows = npcRows.filter((n) => n.id !== current.id);
	} else if (type === 'encounter') {
		npcRows = npcRows.filter(
			(n) => n.id === linkedNpcId || (linkedTownId && n.townId === linkedTownId)
		);
	}
	bundle.npcs = npcRows.slice(0, 25).map((n) => ({
		id: n.id,
		name: n.name,
		race: n.race,
		role: n.role,
		townId: n.townId,
		factionId: n.factionId,
		alignment: n.alignment,
		personalityTraits: n.personalityTraits,
		// secrets only flow into encounters (that's the hook) — never into other NPCs
		secret: type === 'encounter' && n.id === linkedNpcId ? n.secret : null,
		description: n.description
	}));
	bundle.summary.push({
		module: 'NPCs',
		detail: `${npcRows.length} related`,
		count: npcRows.length
	});
	return bundle;
}

/** Cheap version for the sidebar: counts only, no row payloads. */
export async function contextSummary(
	db: Db,
	worldId: number,
	type: EntityType
): Promise<ContextRow[]> {
	const bundle = await assembleContext(db, worldId, type, {});
	return bundle.summary;
}
