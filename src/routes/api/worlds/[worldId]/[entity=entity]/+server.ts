import { json, type RequestHandler } from '@sveltejs/kit';
import { entityParam, handle, readJson } from '$lib/server/api';
import { createEntity, listEntities, type GenerationMeta } from '$lib/server/services/entities';

export const GET: RequestHandler = handle(({ db, worldId, event }) =>
	listEntities(db, entityParam(event), worldId)
);

/**
 * POST body: entity fields, plus optional
 *   _generation: { model, promptContext }  — when saving an accepted candidate
 *   _manualFields: string[]               — fields the user typed before generating
 */
export const POST: RequestHandler = handle(async ({ db, worldId, event }) => {
	const body = await readJson(event);
	const { _generation, _manualFields, ...fields } = body;
	const row = await createEntity(db, entityParam(event), worldId, fields, {
		generation: _generation as GenerationMeta | undefined,
		manualFields: Array.isArray(_manualFields) ? (_manualFields as string[]) : undefined
	});
	return json(row, { status: 201 });
});
