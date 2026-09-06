import { error, type RequestHandler } from '@sveltejs/kit';
import { entityParam, handle, intParam, readJson } from '$lib/server/api';
import {
	deleteRelationship,
	listRelationships,
	setRelationship
} from '$lib/server/services/extras';

function npcOnly(event: Parameters<typeof entityParam>[0]) {
	if (entityParam(event) !== 'npc') throw error(404, 'Only NPCs have relationships');
	return intParam(event.params.id, 'id');
}

export const GET: RequestHandler = handle(({ db, worldId, event }) =>
	listRelationships(db, worldId, npcOnly(event))
);
export const PUT: RequestHandler = handle(async ({ db, worldId, event }) => {
	const id = npcOnly(event);
	await setRelationship(db, worldId, id, await readJson(event));
	return listRelationships(db, worldId, id);
});
export const DELETE: RequestHandler = handle(async ({ db, worldId, event }) => {
	const id = npcOnly(event);
	const body = await readJson(event);
	await deleteRelationship(db, id, Number(body.relatedNpcId));
	return listRelationships(db, worldId, id);
});
