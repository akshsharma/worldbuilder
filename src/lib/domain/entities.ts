/**
 * Entity registry — the single description of every content module's fields.
 * Drives: manual forms (AiField per field), zod input validation, the LLM
 * output schema (only generatable + unlocked fields), and user_edited_fields.
 * No server imports so the client can use it.
 */
import { z } from 'zod';
import { ALIGNMENTS, DIFFICULTIES, TOWN_SIZES } from './types';

export const ENTITY_TYPES = [
	'deity',
	'era',
	'event',
	'kingdom',
	'faction',
	'town',
	'npc',
	'encounter',
	'building'
] as const;
export type EntityType = (typeof ENTITY_TYPES)[number];

/** Entity types that can reference other entities in a `ref` field. */
export type RefTarget = 'deity' | 'era' | 'kingdom' | 'faction' | 'town' | 'npc' | 'building';

export type FieldKind = 'text' | 'textarea' | 'number' | 'select' | 'tags' | 'ref' | 'locations';

export type FieldDef = {
	key: string;
	label: string;
	kind: FieldKind;
	/** Can the LLM fill this field? Structural/FK fields are usually manual. */
	generatable: boolean;
	required?: boolean;
	options?: readonly string[];
	ref?: RefTarget;
	placeholder?: string;
	/** Short hint shown to the model about this field. */
	hint?: string;
	/** Show in the card grid / list row summary. */
	summary?: boolean;
	dmOnly?: boolean;
};

export type EntityDef = {
	type: EntityType;
	label: string;
	plural: string;
	/** URL segment under /worlds/[id]/ */
	route: string;
	/** Position in the dependency chain (0-based). Buildings sit outside the chain. */
	chainIndex: number | null;
	generatable: boolean;
	pullsFrom: string;
	fields: FieldDef[];
};

const name = (placeholder: string): FieldDef => ({
	key: 'name',
	label: 'Name',
	kind: 'text',
	generatable: true,
	required: true,
	placeholder,
	summary: true
});
const description = (hint?: string): FieldDef => ({
	key: 'description',
	label: 'Description',
	kind: 'textarea',
	generatable: true,
	hint: hint ?? 'Two to four sentences of evocative, specific prose.',
	summary: true
});
const alignment: FieldDef = {
	key: 'alignment',
	label: 'Alignment',
	kind: 'select',
	generatable: true,
	options: ALIGNMENTS,
	summary: true
};

export const ENTITIES: Record<EntityType, EntityDef> = {
	deity: {
		type: 'deity',
		label: 'Deity',
		plural: 'Pantheon',
		route: 'pantheon',
		chainIndex: 0,
		generatable: true,
		pullsFrom: 'Pulls the world’s genre tags and tone; the root of the chain',
		fields: [
			name('e.g. Vhalmir, the Ashen Mother'),
			{ key: 'titles', label: 'Titles', kind: 'tags', generatable: true, hint: '1–3 epithets' },
			alignment,
			{
				key: 'domains',
				label: 'Domains',
				kind: 'tags',
				generatable: true,
				hint: '5e cleric domains, e.g. War, Death, Life, Trickery',
				summary: true
			},
			{ key: 'symbol', label: 'Holy symbol', kind: 'text', generatable: true },
			{
				key: 'tenets',
				label: 'Tenets',
				kind: 'textarea',
				generatable: true,
				hint: 'Three short commandments'
			},
			description()
		]
	},
	era: {
		type: 'era',
		label: 'Era',
		plural: 'Eras',
		route: 'history',
		chainIndex: 2,
		generatable: true,
		pullsFrom: 'Pulls the calendar; eras partition the timeline',
		fields: [
			name('e.g. The Sundering'),
			{ key: 'startYear', label: 'Start year', kind: 'number', generatable: true },
			{
				key: 'endYear',
				label: 'End year',
				kind: 'number',
				generatable: true,
				hint: 'null if ongoing'
			},
			{ key: 'orderIndex', label: 'Order', kind: 'number', generatable: false, required: true },
			description('One or two sentences on what defined this age.')
		]
	},
	event: {
		type: 'event',
		label: 'Event',
		plural: 'History',
		route: 'history',
		chainIndex: 2,
		generatable: true,
		pullsFrom: 'Pulls pantheon + calendar; every year is validated against the calendar',
		fields: [
			name('e.g. The Fall of Old Vessin'),
			{ key: 'year', label: 'Year', kind: 'number', generatable: true, summary: true },
			{ key: 'eraId', label: 'Era', kind: 'ref', ref: 'era', generatable: true },
			{ key: 'deityId', label: 'Deity involved', kind: 'ref', ref: 'deity', generatable: true },
			{ key: 'kingdomId', label: 'Kingdom', kind: 'ref', ref: 'kingdom', generatable: true },
			{ key: 'factionId', label: 'Faction', kind: 'ref', ref: 'faction', generatable: true },
			{ key: 'tags', label: 'Tags', kind: 'tags', generatable: true },
			description()
		]
	},
	kingdom: {
		type: 'kingdom',
		label: 'Kingdom',
		plural: 'Kingdoms',
		route: 'kingdoms',
		chainIndex: 3,
		generatable: true,
		pullsFrom: 'Pulls pantheon + calendar + history; founding years land inside real eras',
		fields: [
			name('e.g. The Marches of Corvel'),
			{
				key: 'governmentType',
				label: 'Government',
				kind: 'text',
				generatable: true,
				hint: 'monarchy, oligarchy, theocracy, republic…',
				summary: true
			},
			alignment,
			{ key: 'patronDeityId', label: 'Patron deity', kind: 'ref', ref: 'deity', generatable: true },
			{ key: 'foundingYear', label: 'Founding year', kind: 'number', generatable: true },
			{ key: 'capitalTownId', label: 'Capital', kind: 'ref', ref: 'town', generatable: false },
			description()
		]
	},
	faction: {
		type: 'faction',
		label: 'Faction',
		plural: 'Factions',
		route: 'factions',
		chainIndex: 4,
		generatable: true,
		pullsFrom: 'Pulls kingdoms + pantheon; stances per kingdom are set here',
		fields: [
			name('e.g. The Guttered Candle'),
			{
				key: 'factionType',
				label: 'Type',
				kind: 'text',
				generatable: true,
				hint: 'guild, cult, criminal, military, political…',
				summary: true
			},
			alignment,
			{ key: 'goals', label: 'Goals', kind: 'textarea', generatable: true },
			{ key: 'methods', label: 'Methods', kind: 'textarea', generatable: true },
			{ key: 'patronDeityId', label: 'Patron deity', kind: 'ref', ref: 'deity', generatable: true },
			{
				key: 'headquartersTownId',
				label: 'Headquarters',
				kind: 'ref',
				ref: 'town',
				generatable: false
			},
			description()
		]
	},
	town: {
		type: 'town',
		label: 'Town',
		plural: 'Towns',
		route: 'towns',
		chainIndex: 5,
		generatable: true,
		pullsFrom: 'Pulls kingdoms + factions; faction presence per town is set here',
		fields: [
			name('e.g. Harrowgate'),
			{ key: 'kingdomId', label: 'Kingdom', kind: 'ref', ref: 'kingdom', generatable: true },
			{
				key: 'size',
				label: 'Size',
				kind: 'select',
				options: TOWN_SIZES,
				generatable: true,
				summary: true
			},
			{ key: 'population', label: 'Population', kind: 'number', generatable: true, summary: true },
			{ key: 'government', label: 'Government', kind: 'text', generatable: true },
			{
				key: 'notableLocations',
				label: 'Notable locations',
				kind: 'locations',
				generatable: true,
				hint: '3–6 named places with a type (tavern, temple, shop, keep…)'
			},
			description()
		]
	},
	npc: {
		type: 'npc',
		label: 'NPC',
		plural: 'NPCs',
		route: 'npcs',
		chainIndex: 6,
		generatable: true,
		pullsFrom: 'Pulls the town (with its factions), the faction, and the pantheon',
		fields: [
			name('e.g. Captain Ilse Varrow'),
			{ key: 'race', label: 'Race', kind: 'text', generatable: true, summary: true },
			{
				key: 'npcClass',
				label: 'Class',
				kind: 'text',
				generatable: true,
				hint: 'nullable — not every NPC has a class'
			},
			{ key: 'level', label: 'Level', kind: 'number', generatable: true },
			alignment,
			{
				key: 'role',
				label: 'Role',
				kind: 'text',
				generatable: true,
				hint: 'commoner, merchant, quest_giver, villain, ruler…',
				summary: true
			},
			{ key: 'townId', label: 'Town', kind: 'ref', ref: 'town', generatable: true },
			{ key: 'factionId', label: 'Faction', kind: 'ref', ref: 'faction', generatable: true },
			{ key: 'personalityTraits', label: 'Personality', kind: 'textarea', generatable: true },
			{ key: 'ideals', label: 'Ideals', kind: 'text', generatable: true },
			{ key: 'bonds', label: 'Bonds', kind: 'text', generatable: true },
			{ key: 'flaws', label: 'Flaws', kind: 'text', generatable: true },
			{ key: 'appearance', label: 'Appearance', kind: 'textarea', generatable: true },
			{
				key: 'voiceNotes',
				label: 'Voice notes',
				kind: 'textarea',
				generatable: true,
				hint: 'How to play them at the table'
			},
			{
				key: 'secret',
				label: 'Secret · DM only',
				kind: 'textarea',
				generatable: true,
				dmOnly: true,
				hint: 'A hidden plot hook'
			},
			description()
		]
	},
	encounter: {
		type: 'encounter',
		label: 'Encounter',
		plural: 'Encounters',
		route: 'encounters',
		chainIndex: 7,
		generatable: true,
		pullsFrom:
			'Pulls the town, faction, and NPC (including their secret); XP is computed, not generated',
		fields: [
			name('e.g. Ambush at the Salt Stair'),
			{ key: 'townId', label: 'Town', kind: 'ref', ref: 'town', generatable: false },
			{ key: 'factionId', label: 'Faction', kind: 'ref', ref: 'faction', generatable: false },
			{ key: 'npcId', label: 'Hook NPC', kind: 'ref', ref: 'npc', generatable: false },
			{
				key: 'partyLevel',
				label: 'Party level',
				kind: 'number',
				generatable: false,
				required: true
			},
			{ key: 'partySize', label: 'Party size', kind: 'number', generatable: false, required: true },
			{
				key: 'difficulty',
				label: 'Difficulty',
				kind: 'select',
				options: DIFFICULTIES,
				generatable: false
			},
			{ key: 'locationDescription', label: 'Location', kind: 'textarea', generatable: true },
			{
				key: 'narrativeHook',
				label: 'Narrative hook',
				kind: 'textarea',
				generatable: true,
				summary: true
			}
		]
	},
	building: {
		type: 'building',
		label: 'Building',
		plural: 'Buildings',
		route: 'buildings',
		chainIndex: null,
		generatable: false,
		pullsFrom: 'Anchors a building-scale map to a town plot',
		fields: [
			name('e.g. The Guttered Candle'),
			{ key: 'townId', label: 'Town', kind: 'ref', ref: 'town', generatable: false },
			{ key: 'buildingType', label: 'Type', kind: 'text', generatable: false, summary: true },
			description()
		]
	}
};

/** Chain order for the rail and dashboard. Calendar is a module, not an entity type. */
export const CHAIN = [
	{ key: 'pantheon', label: 'Pantheon', route: 'pantheon', entity: 'deity' as EntityType | null },
	{ key: 'calendar', label: 'Calendar', route: 'calendar', entity: null },
	{ key: 'history', label: 'History', route: 'history', entity: 'event' as EntityType | null },
	{ key: 'kingdoms', label: 'Kingdoms', route: 'kingdoms', entity: 'kingdom' as EntityType | null },
	{ key: 'factions', label: 'Factions', route: 'factions', entity: 'faction' as EntityType | null },
	{ key: 'towns', label: 'Towns', route: 'towns', entity: 'town' as EntityType | null },
	{ key: 'npcs', label: 'NPCs', route: 'npcs', entity: 'npc' as EntityType | null },
	{
		key: 'encounters',
		label: 'Encounters',
		route: 'encounters',
		entity: 'encounter' as EntityType | null
	}
] as const;
export type ChainKey = (typeof CHAIN)[number]['key'];

export const locationSchema = z.object({ name: z.string(), type: z.string() });

function fieldValueSchema(f: FieldDef): z.ZodTypeAny {
	switch (f.kind) {
		case 'text':
		case 'textarea':
			return z.string();
		case 'number':
			return z.number().int();
		case 'select':
			return z.enum(f.options as [string, ...string[]]);
		case 'tags':
			return z.array(z.string());
		case 'ref':
			return z.number().int();
		case 'locations':
			return z.array(locationSchema);
	}
}

/** Input schema for create/patch: every field optional + nullable, name required on create. */
export function entityInputSchema(type: EntityType, mode: 'create' | 'patch') {
	const shape: Record<string, z.ZodTypeAny> = {};
	for (const f of ENTITIES[type].fields) {
		const base = fieldValueSchema(f);
		shape[f.key] = f.required && mode === 'create' ? base : base.nullable().optional();
	}
	return z.object(shape).strict();
}

/**
 * Output schema the LLM must satisfy: exactly the open (unlocked, generatable)
 * fields, all required. Refs are nullable because "none" is a valid answer.
 */
export function generationOutputSchema(type: EntityType, openFields: string[]) {
	const shape: Record<string, z.ZodTypeAny> = {};
	for (const f of ENTITIES[type].fields) {
		if (!f.generatable || !openFields.includes(f.key)) continue;
		const base = fieldValueSchema(f);
		shape[f.key] =
			f.kind === 'ref' || f.key === 'endYear' || f.key === 'npcClass' ? base.nullable() : base;
	}
	return z.object(shape);
}

export function generatableFields(type: EntityType): FieldDef[] {
	return ENTITIES[type].fields.filter((f) => f.generatable);
}

/** Field keys the generator may write: generatable, not locked, and (for fill-the-blanks) currently empty. */
export function openFieldKeys(
	type: EntityType,
	current: Record<string, unknown>,
	locked: string[],
	options: { onlyEmpty: boolean } = { onlyEmpty: true }
): string[] {
	return generatableFields(type)
		.filter((f) => !locked.includes(f.key))
		.filter((f) => !options.onlyEmpty || isEmptyValue(current[f.key]))
		.map((f) => f.key);
}

export function isEmptyValue(v: unknown): boolean {
	if (v === null || v === undefined) return true;
	if (typeof v === 'string') return v.trim() === '';
	if (Array.isArray(v)) return v.length === 0;
	return false;
}

export function entityByRoute(route: string): EntityDef | undefined {
	return Object.values(ENTITIES).find((e) => e.route === route && e.type !== 'era');
}
