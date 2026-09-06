import type { RequestHandler } from '@sveltejs/kit';
import { entityParam, handle, intParam, readJson } from '$lib/server/api';
import {
	deleteEntity,
	getEntity,
	updateEntity,
	type GenerationMeta
} from '$lib/server/services/entities';

export const GET: RequestHandler = handle(({ db, worldId, event }) =>
	getEntity(db, entityParam(event), worldId, intParam(event.params.id, 'id'))
);

/**
 * PATCH body: changed fields, plus optional
 *   _generation: { model, promptContext } — accepted regenerate-field candidate (unlocks those fields)
 *   _lock / _unlock: string[]             — explicit lock toggles (spec §5.3)
 */
export const PATCH: RequestHandler = handle(async ({ db, worldId, event }) => {
	const body = await readJson(event);
	const { _generation, _lock, _unlock, ...fields } = body;
	return updateEntity(db, entityParam(event), worldId, intParam(event.params.id, 'id'), fields, {
		fromGeneration: _generation as GenerationMeta | undefined,
		lock: Array.isArray(_lock) ? (_lock as string[]) : undefined,
		unlock: Array.isArray(_unlock) ? (_unlock as string[]) : undefined
	});
});

export const DELETE: RequestHandler = handle(async ({ db, worldId, event }) => ({
	deleted: await deleteEntity(db, entityParam(event), worldId, intParam(event.params.id, 'id'))
}));
