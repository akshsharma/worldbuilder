import { error, type RequestHandler } from '@sveltejs/kit';
import { entityParam, handle, intParam, readJson } from '$lib/server/api';
import { deletePresence, listPresence, setPresence } from '$lib/server/services/extras';

export const GET: RequestHandler = handle(({ db, event }) => {
	if (entityParam(event) !== 'town') throw error(404);
	return listPresence(db, intParam(event.params.id, 'id'));
});
export const PUT: RequestHandler = handle(async ({ db, worldId, event }) => {
	if (entityParam(event) !== 'town') throw error(404);
	const id = intParam(event.params.id, 'id');
	await setPresence(db, worldId, id, await readJson(event));
	return listPresence(db, id);
});
export const DELETE: RequestHandler = handle(async ({ db, event }) => {
	if (entityParam(event) !== 'town') throw error(404);
	const id = intParam(event.params.id, 'id');
	const body = await readJson(event);
	await deletePresence(db, id, Number(body.factionId));
	return listPresence(db, id);
});
