/**
 * Drizzle schema — mirrors the spec's SQL (Section 4) one-to-one.
 * Every table has a direct world_id FK or reaches one transitively.
 */
import { sql } from 'drizzle-orm';
import {
	pgTable,
	serial,
	text,
	integer,
	jsonb,
	timestamp,
	numeric,
	boolean,
	primaryKey,
	index,
	uniqueIndex,
	check,
	type AnyPgColumn
} from 'drizzle-orm/pg-core';

const jsonArray = <T>(name: string) =>
	jsonb(name)
		.$type<T[]>()
		.default(sql`'[]'::jsonb`);
const jsonObject = <T extends object>(name: string) =>
	jsonb(name)
		.$type<T>()
		.default(sql`'{}'::jsonb`);
const userEditedFields = () => jsonArray<string>('user_edited_fields').notNull();

// ---------- USERS & SESSIONS ----------
export const users = pgTable(
	'users',
	{
		id: serial('id').primaryKey(),
		email: text('email'),
		name: text('name').notNull(),
		avatarUrl: text('avatar_url'),
		/** scrypt hash; null for OAuth-only accounts. */
		passwordHash: text('password_hash'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow()
	},
	(t) => [uniqueIndex('idx_users_email_lower').on(sql`lower(${t.email})`)]
);

export const oauthAccounts = pgTable(
	'oauth_accounts',
	{
		provider: text('provider').notNull(),
		providerUserId: text('provider_user_id').notNull(),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' })
	},
	(t) => [
		primaryKey({ columns: [t.provider, t.providerUserId] }),
		index('idx_oauth_accounts_user').on(t.userId)
	]
);

export const sessions = pgTable(
	'sessions',
	{
		/** sha256 of the cookie token — the raw token never touches the database. */
		id: text('id').primaryKey(),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull()
	},
	(t) => [index('idx_sessions_user').on(t.userId)]
);

// ---------- ROOT ----------
export const worlds = pgTable(
	'worlds',
	{
		id: serial('id').primaryKey(),
		/** Nullable only for rows created before accounts existed; claimed by the first user. */
		ownerId: integer('owner_id').references(() => users.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		genreTags: jsonArray<string>('genre_tags'),
		toneNotes: text('tone_notes'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow()
	},
	(t) => [index('idx_worlds_owner').on(t.ownerId)]
);

// ---------- PANTHEON ----------
export const deities = pgTable('deities', {
	id: serial('id').primaryKey(),
	worldId: integer('world_id')
		.notNull()
		.references(() => worlds.id, { onDelete: 'cascade' }),
	name: text('name').notNull(),
	titles: jsonArray<string>('titles'),
	alignment: text('alignment'),
	domains: jsonArray<string>('domains'),
	symbol: text('symbol'),
	tenets: text('tenets'),
	description: text('description'),
	userEditedFields: userEditedFields()
});

// ---------- CALENDAR ----------
export type CalendarMonth = { name: string; days: number; season?: string };

export const calendars = pgTable('calendars', {
	id: serial('id').primaryKey(),
	worldId: integer('world_id')
		.notNull()
		.references(() => worlds.id, { onDelete: 'cascade' }),
	name: text('name').notNull(),
	daysPerWeek: integer('days_per_week').default(7),
	weekDayNames: jsonArray<string>('week_day_names'),
	months: jsonb('months').$type<CalendarMonth[]>().notNull(),
	currentYear: integer('current_year').default(1),
	notes: text('notes')
});

export const holyDays = pgTable('holy_days', {
	id: serial('id').primaryKey(),
	calendarId: integer('calendar_id')
		.notNull()
		.references(() => calendars.id, { onDelete: 'cascade' }),
	deityId: integer('deity_id').references(() => deities.id, { onDelete: 'set null' }),
	name: text('name').notNull(),
	monthIndex: integer('month_index').notNull(),
	day: integer('day').notNull(),
	description: text('description')
});

// ---------- HISTORY ----------
export const eras = pgTable('eras', {
	id: serial('id').primaryKey(),
	worldId: integer('world_id')
		.notNull()
		.references(() => worlds.id, { onDelete: 'cascade' }),
	name: text('name').notNull(),
	startYear: integer('start_year'),
	endYear: integer('end_year'),
	orderIndex: integer('order_index').notNull(),
	description: text('description')
});

export const historicalEvents = pgTable(
	'historical_events',
	{
		id: serial('id').primaryKey(),
		worldId: integer('world_id')
			.notNull()
			.references(() => worlds.id, { onDelete: 'cascade' }),
		eraId: integer('era_id').references(() => eras.id, { onDelete: 'set null' }),
		year: integer('year'),
		name: text('name').notNull(),
		description: text('description'),
		deityId: integer('deity_id').references(() => deities.id, { onDelete: 'set null' }),
		kingdomId: integer('kingdom_id').references((): AnyPgColumn => kingdoms.id, {
			onDelete: 'set null'
		}),
		factionId: integer('faction_id').references((): AnyPgColumn => factions.id, {
			onDelete: 'set null'
		}),
		tags: jsonArray<string>('tags'),
		userEditedFields: userEditedFields()
	},
	(t) => [index('idx_events_year').on(t.year)]
);

// ---------- KINGDOMS ----------
export const kingdoms = pgTable('kingdoms', {
	id: serial('id').primaryKey(),
	worldId: integer('world_id')
		.notNull()
		.references(() => worlds.id, { onDelete: 'cascade' }),
	name: text('name').notNull(),
	governmentType: text('government_type'),
	alignment: text('alignment'),
	patronDeityId: integer('patron_deity_id').references(() => deities.id, {
		onDelete: 'set null'
	}),
	foundingYear: integer('founding_year'),
	capitalTownId: integer('capital_town_id').references((): AnyPgColumn => towns.id, {
		onDelete: 'set null'
	}),
	description: text('description'),
	userEditedFields: userEditedFields()
});

// ---------- FACTIONS ----------
export const factions = pgTable('factions', {
	id: serial('id').primaryKey(),
	worldId: integer('world_id')
		.notNull()
		.references(() => worlds.id, { onDelete: 'cascade' }),
	name: text('name').notNull(),
	factionType: text('faction_type'),
	alignment: text('alignment'),
	goals: text('goals'),
	methods: text('methods'),
	patronDeityId: integer('patron_deity_id').references(() => deities.id, {
		onDelete: 'set null'
	}),
	headquartersTownId: integer('headquarters_town_id').references((): AnyPgColumn => towns.id, {
		onDelete: 'set null'
	}),
	description: text('description'),
	userEditedFields: userEditedFields()
});

export const STANCES = [
	'allied',
	'opposed',
	'neutral',
	'outlawed',
	'infiltrating',
	'vassal'
] as const;
export type Stance = (typeof STANCES)[number];

export const kingdomFactionRelations = pgTable(
	'kingdom_faction_relations',
	{
		kingdomId: integer('kingdom_id')
			.notNull()
			.references(() => kingdoms.id, { onDelete: 'cascade' }),
		factionId: integer('faction_id')
			.notNull()
			.references(() => factions.id, { onDelete: 'cascade' }),
		stance: text('stance').$type<Stance>().notNull(),
		notes: text('notes')
	},
	(t) => [
		primaryKey({ columns: [t.kingdomId, t.factionId] }),
		check(
			'kingdom_faction_relations_stance_check',
			sql`${t.stance} IN ('allied','opposed','neutral','outlawed','infiltrating','vassal')`
		)
	]
);

// ---------- TOWNS ----------
export const TOWN_SIZES = ['thorp', 'hamlet', 'village', 'town', 'city', 'metropolis'] as const;
export type TownSize = (typeof TOWN_SIZES)[number];
export type NotableLocation = { name: string; type: string };

export const towns = pgTable(
	'towns',
	{
		id: serial('id').primaryKey(),
		worldId: integer('world_id')
			.notNull()
			.references(() => worlds.id, { onDelete: 'cascade' }),
		kingdomId: integer('kingdom_id').references((): AnyPgColumn => kingdoms.id, {
			onDelete: 'set null'
		}),
		name: text('name').notNull(),
		size: text('size').$type<TownSize>(),
		population: integer('population'),
		government: text('government'),
		notableLocations: jsonArray<NotableLocation>('notable_locations'),
		description: text('description'),
		userEditedFields: userEditedFields()
	},
	(t) => [
		index('idx_towns_kingdom').on(t.kingdomId),
		check(
			'towns_size_check',
			sql`${t.size} IN ('thorp','hamlet','village','town','city','metropolis')`
		)
	]
);

export const PRESENCE_LEVELS = ['dominant', 'notable', 'minor', 'secret'] as const;
export type PresenceLevel = (typeof PRESENCE_LEVELS)[number];

export const townFactionPresence = pgTable(
	'town_faction_presence',
	{
		townId: integer('town_id')
			.notNull()
			.references(() => towns.id, { onDelete: 'cascade' }),
		factionId: integer('faction_id')
			.notNull()
			.references(() => factions.id, { onDelete: 'cascade' }),
		presenceLevel: text('presence_level').$type<PresenceLevel>().notNull(),
		notes: text('notes')
	},
	(t) => [
		primaryKey({ columns: [t.townId, t.factionId] }),
		check(
			'town_faction_presence_level_check',
			sql`${t.presenceLevel} IN ('dominant','notable','minor','secret')`
		)
	]
);

// ---------- BUILDINGS ----------
export const buildings = pgTable('buildings', {
	id: serial('id').primaryKey(),
	worldId: integer('world_id')
		.notNull()
		.references(() => worlds.id, { onDelete: 'cascade' }),
	townId: integer('town_id').references(() => towns.id, { onDelete: 'cascade' }),
	name: text('name').notNull(),
	buildingType: text('building_type'),
	description: text('description')
});

// ---------- STAT BLOCKS ----------
export type AbilityScores = {
	str: number;
	dex: number;
	con: number;
	int: number;
	wis: number;
	cha: number;
};
export type StatAction = { name: string; description: string };

export const statBlocks = pgTable('stat_blocks', {
	id: serial('id').primaryKey(),
	challengeRating: numeric('challenge_rating'),
	armorClass: integer('armor_class'),
	hitPoints: integer('hit_points'),
	hitDice: text('hit_dice'),
	speed: jsonb('speed').$type<Record<string, number>>(),
	abilityScores: jsonb('ability_scores').$type<AbilityScores>().notNull(),
	savingThrows: jsonObject<Record<string, number>>('saving_throws'),
	skills: jsonObject<Record<string, number>>('skills'),
	senses: text('senses'),
	languages: text('languages'),
	traits: jsonArray<StatAction>('traits'),
	actions: jsonArray<StatAction>('actions'),
	legendaryActions: jsonArray<StatAction>('legendary_actions')
});

// ---------- SRD CREATURE CATALOG (reference data, not world-scoped) ----------
// Imported from the 5etools bestiary, SRD 5.1 (2014) + SRD 5.2 (2024) entries only.
// Each row owns a stat_blocks row so encounter_creatures / npcs can link to it.
export const srdCreatures = pgTable(
	'srd_creatures',
	{
		id: serial('id').primaryKey(),
		name: text('name').notNull(),
		source: text('source').notNull(),
		page: integer('page'),
		srdVersion: text('srd_version').notNull(),
		size: text('size').notNull(),
		creatureType: text('creature_type').notNull(),
		typeTags: jsonArray<string>('type_tags'),
		alignment: text('alignment'),
		challengeRating: text('challenge_rating'),
		xp: integer('xp').notNull().default(0),
		environment: jsonArray<string>('environment'),
		resist: jsonArray<string>('resist'),
		immune: jsonArray<string>('immune'),
		vulnerable: jsonArray<string>('vulnerable'),
		conditionImmune: jsonArray<string>('condition_immune'),
		bonusActions: jsonArray<StatAction>('bonus_actions'),
		reactions: jsonArray<StatAction>('reactions'),
		acNote: text('ac_note'),
		isNamedCreature: boolean('is_named_creature').default(false),
		statBlockId: integer('stat_block_id')
			.notNull()
			.references(() => statBlocks.id, { onDelete: 'cascade' })
	},
	(t) => [
		uniqueIndex('idx_srd_creatures_name_source').on(t.name, t.source),
		index('idx_srd_creatures_cr').on(t.challengeRating),
		index('idx_srd_creatures_type').on(t.creatureType)
	]
);

// ---------- NPCs ----------
export const npcs = pgTable(
	'npcs',
	{
		id: serial('id').primaryKey(),
		worldId: integer('world_id')
			.notNull()
			.references(() => worlds.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		race: text('race'),
		npcClass: text('npc_class'),
		level: integer('level'),
		alignment: text('alignment'),
		role: text('role'),
		townId: integer('town_id').references(() => towns.id, { onDelete: 'set null' }),
		factionId: integer('faction_id').references(() => factions.id, { onDelete: 'set null' }),
		statBlockId: integer('stat_block_id').references(() => statBlocks.id, {
			onDelete: 'set null'
		}),
		personalityTraits: text('personality_traits'),
		ideals: text('ideals'),
		bonds: text('bonds'),
		flaws: text('flaws'),
		appearance: text('appearance'),
		voiceNotes: text('voice_notes'),
		secret: text('secret'),
		description: text('description'),
		userEditedFields: userEditedFields()
	},
	(t) => [index('idx_npcs_town').on(t.townId), index('idx_npcs_faction').on(t.factionId)]
);

export const npcRelationships = pgTable(
	'npc_relationships',
	{
		npcId: integer('npc_id')
			.notNull()
			.references(() => npcs.id, { onDelete: 'cascade' }),
		relatedNpcId: integer('related_npc_id')
			.notNull()
			.references(() => npcs.id, { onDelete: 'cascade' }),
		relationshipType: text('relationship_type'),
		notes: text('notes')
	},
	(t) => [primaryKey({ columns: [t.npcId, t.relatedNpcId] })]
);

// ---------- ENCOUNTERS ----------
export const DIFFICULTIES = ['easy', 'medium', 'hard', 'deadly'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const CREATURE_ROLES = ['boss', 'minion', 'hazard', 'ally'] as const;
export type CreatureRole = (typeof CREATURE_ROLES)[number];

export const encounters = pgTable(
	'encounters',
	{
		id: serial('id').primaryKey(),
		worldId: integer('world_id')
			.notNull()
			.references(() => worlds.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		townId: integer('town_id').references(() => towns.id, { onDelete: 'set null' }),
		factionId: integer('faction_id').references(() => factions.id, { onDelete: 'set null' }),
		npcId: integer('npc_id').references(() => npcs.id, { onDelete: 'set null' }),
		partyLevel: integer('party_level').notNull(),
		partySize: integer('party_size').notNull(),
		difficulty: text('difficulty').$type<Difficulty>(),
		xpBudget: integer('xp_budget'),
		xpActual: integer('xp_actual'),
		locationDescription: text('location_description'),
		narrativeHook: text('narrative_hook'),
		userEditedFields: userEditedFields()
	},
	(t) => [
		index('idx_encounters_town').on(t.townId),
		check('encounters_difficulty_check', sql`${t.difficulty} IN ('easy','medium','hard','deadly')`)
	]
);

export const encounterCreatures = pgTable(
	'encounter_creatures',
	{
		id: serial('id').primaryKey(),
		encounterId: integer('encounter_id')
			.notNull()
			.references(() => encounters.id, { onDelete: 'cascade' }),
		statBlockId: integer('stat_block_id').references(() => statBlocks.id, {
			onDelete: 'set null'
		}),
		name: text('name').notNull(),
		quantity: integer('quantity').default(1),
		role: text('role').$type<CreatureRole>(),
		// Not in the spec SQL, but needed so XP math works for creatures without a stat block.
		challengeRating: numeric('challenge_rating')
	},
	(t) => [
		check('encounter_creatures_role_check', sql`${t.role} IN ('boss','minion','hazard','ally')`)
	]
);

// ---------- MAP AREAS ----------
export const AREA_SCALES = ['continent', 'region'] as const;
export type AreaScale = (typeof AREA_SCALES)[number];

export const mapAreas = pgTable(
	'map_areas',
	{
		id: serial('id').primaryKey(),
		worldId: integer('world_id')
			.notNull()
			.references(() => worlds.id, { onDelete: 'cascade' }),
		parentAreaId: integer('parent_area_id').references((): AnyPgColumn => mapAreas.id, {
			onDelete: 'cascade'
		}),
		scale: text('scale').$type<AreaScale>().notNull(),
		name: text('name').notNull(),
		kingdomId: integer('kingdom_id').references(() => kingdoms.id, { onDelete: 'set null' }),
		description: text('description')
	},
	(t) => [
		index('idx_map_areas_parent').on(t.parentAreaId),
		check('map_areas_scale_check', sql`${t.scale} IN ('continent','region')`)
	]
);

// ---------- MAPS ----------
export const MAP_SCALES = ['world', 'continent', 'region', 'town', 'building'] as const;
export type MapScale = (typeof MAP_SCALES)[number];

export const maps = pgTable(
	'maps',
	{
		id: serial('id').primaryKey(),
		worldId: integer('world_id')
			.notNull()
			.references(() => worlds.id, { onDelete: 'cascade' }),
		scale: text('scale').$type<MapScale>().notNull(),
		mapAreaId: integer('map_area_id').references(() => mapAreas.id, { onDelete: 'cascade' }),
		townId: integer('town_id').references(() => towns.id, { onDelete: 'cascade' }),
		buildingId: integer('building_id').references(() => buildings.id, { onDelete: 'cascade' }),
		seed: integer('seed'),
		generationParams: jsonObject<Record<string, unknown>>('generation_params'),
		mapData: jsonb('map_data').$type<unknown>().notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow()
	},
	(t) => [
		index('idx_maps_world').on(t.worldId),
		index('idx_maps_scale').on(t.scale),
		check('maps_scale_check', sql`${t.scale} IN ('world','continent','region','town','building')`)
	]
);

// ---------- GENERATION LOG ----------
export const generationLog = pgTable('generation_log', {
	id: serial('id').primaryKey(),
	entityType: text('entity_type').notNull(),
	entityId: integer('entity_id').notNull(),
	promptContext: jsonb('prompt_context').$type<unknown>(),
	modelUsed: text('model_used'),
	generatedAt: timestamp('generated_at', { withTimezone: true }).defaultNow(),
	userEdited: boolean('user_edited').default(false)
});

export type World = typeof worlds.$inferSelect;
export type User = typeof users.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type Deity = typeof deities.$inferSelect;
export type Calendar = typeof calendars.$inferSelect;
export type HolyDay = typeof holyDays.$inferSelect;
export type Era = typeof eras.$inferSelect;
export type HistoricalEvent = typeof historicalEvents.$inferSelect;
export type Kingdom = typeof kingdoms.$inferSelect;
export type Faction = typeof factions.$inferSelect;
export type Town = typeof towns.$inferSelect;
export type Building = typeof buildings.$inferSelect;
export type StatBlock = typeof statBlocks.$inferSelect;
export type Npc = typeof npcs.$inferSelect;
export type Encounter = typeof encounters.$inferSelect;
export type EncounterCreature = typeof encounterCreatures.$inferSelect;
export type MapArea = typeof mapAreas.$inferSelect;
export type MapRow = typeof maps.$inferSelect;
export type SrdCreature = typeof srdCreatures.$inferSelect;
export type GenerationLogRow = typeof generationLog.$inferSelect;
