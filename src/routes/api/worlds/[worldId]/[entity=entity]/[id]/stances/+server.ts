import { error, type RequestHandler } from '@sveltejs/kit';
import { entityParam, handle, intParam, readJson } from '$lib/server/api';
import { deleteStance, listStances, setStance } from '$lib/server/services/extras';

export const GET: RequestHandler = handle(({ db, event }) => {
	if (entityParam(event) !== 'faction') throw error(404);
	return listStances(db, intParam(event.params.id, 'id'));
});
export const PUT: RequestHandler = handle(async ({ db, worldId, event }) => {
	if (entityParam(event) !== 'faction') throw error(404);
	const id = intParam(event.params.id, 'id');
	await setStance(db, worldId, id, await readJson(event));
	return listStances(db, id);
});
export const DELETE: RequestHandler = handle(async ({ db, event }) => {
	if (entityParam(event) !== 'faction') throw error(404);
	const id = intParam(event.params.id, 'id');
	const body = await readJson(event);
	await deleteStance(db, id, Number(body.kingdomId));
	return listStances(db, id);
});
