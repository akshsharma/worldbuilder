import { error, type RequestHandler } from '@sveltejs/kit';
import { entityParam, handle, intParam, readJson } from '$lib/server/api';
import { upsertNpcStatBlock } from '$lib/server/services/extras';

export const PUT: RequestHandler = handle(async ({ db, worldId, event }) => {
	if (entityParam(event) !== 'npc') throw error(404, 'Only NPCs have stat blocks');
	return upsertNpcStatBlock(db, worldId, intParam(event.params.id, 'id'), await readJson(event));
});
