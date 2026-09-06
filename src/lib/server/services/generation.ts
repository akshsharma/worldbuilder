/**
 * Generation service — fill-the-blanks candidates (spec §5).
 * Never writes to the DB; returns 2–3 candidate value-sets for the open fields.
 */
import { z } from 'zod';
import {
	ENTITIES,
	generationOutputSchema,
	openFieldKeys,
	type EntityType,
	type FieldDef
} from '$lib/domain/entities';
import type { Db } from '../db';
import { assembleContext, type ContextBundle } from './context';
import { generateStructured } from '../llm/client';
import { buildEntityPrompt, SYSTEM_PROMPT } from '../llm/prompts';

export type GenerateRequest = {
	current: Record<string, unknown>;
	lockedFields?: string[];
	steeringNotes?: string;
	/** Only these fields (e.g. regenerate-field). Defaults to every open field. */
	fields?: string[];
	/** Generate values for non-empty fields too (force overwrite of unlocked fields). */
	overwrite?: boolean;
	count?: number;
};

export type Candidate = Record<string, unknown>;

export type GenerateResult = {
	candidates: Candidate[];
	openFields: string[];
	model: string;
	/** Snapshot of the linked data fed to the model — stored in generation_log on accept. */
	promptContext: {
		summary: ContextBundle['summary'];
		steeringNotes?: string;
		lockedFields: string[];
		openFields: string[];
	};
};

export async function generateCandidates(
	db: Db,
	worldId: number,
	type: EntityType,
	req: GenerateRequest
): Promise<GenerateResult> {
	const def = ENTITIES[type];
	if (!def.generatable) throw new Error(`${def.label} is not a generatable entity`);
	const locked = req.lockedFields ?? [];
	let open = openFieldKeys(type, req.current, locked, { onlyEmpty: !req.overwrite });
	if (req.fields?.length) open = open.filter((k) => req.fields!.includes(k));
	// A caller asking for specific non-empty fields (regenerate) means overwrite them.
	if (req.fields?.length && !req.overwrite) {
		open = req.fields.filter(
			(k) => !locked.includes(k) && def.fields.some((f) => f.key === k && f.generatable)
		);
	}
	if (open.length === 0)
		throw new Error('Nothing to generate: every generatable field is either filled or locked.');

	const context = await assembleContext(db, worldId, type, req.current);
	const count = Math.min(3, Math.max(2, req.count ?? 3));
	const itemSchema = generationOutputSchema(type, open);
	const schema = z.object({ candidates: z.array(itemSchema) });
	const prompt = buildEntityPrompt({
		type,
		context,
		current: req.current,
		openFields: open,
		lockedFields: locked,
		steeringNotes: req.steeringNotes,
		count
	});

	const result = await generateStructured({
		system: SYSTEM_PROMPT,
		prompt,
		schema,
		effort: 'medium'
	});
	const candidates = result.value.candidates
		.slice(0, count)
		.map((c) => sanitizeRefs(def.fields, c, context));
	return {
		candidates,
		openFields: open,
		model: result.model,
		promptContext: {
			summary: context.summary,
			steeringNotes: req.steeringNotes,
			lockedFields: locked,
			openFields: open
		}
	};
}

/** Ref fields must point at ids that actually exist in the assembled context; otherwise null them. */
function sanitizeRefs(
	fields: FieldDef[],
	candidate: Record<string, unknown>,
	ctx: ContextBundle
): Candidate {
	const allowed: Record<string, Set<number>> = {
		deity: new Set(ctx.pantheon?.map((d) => d.id)),
		era: new Set(ctx.eras?.map((e) => e.id)),
		kingdom: new Set(ctx.kingdoms?.map((k) => k.id)),
		faction: new Set(ctx.factions?.map((f) => f.id)),
		town: new Set(ctx.towns?.map((t) => t.id)),
		npc: new Set(ctx.npcs?.map((n) => n.id)),
		building: new Set()
	};
	const out: Candidate = { ...candidate };
	for (const f of fields) {
		if (f.kind === 'ref' && f.ref && f.key in out) {
			const v = out[f.key];
			if (typeof v !== 'number' || !allowed[f.ref].has(v)) out[f.key] = null;
		}
	}
	return out;
}
