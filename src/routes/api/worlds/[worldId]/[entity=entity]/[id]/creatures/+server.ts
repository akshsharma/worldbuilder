import { error, type RequestHandler } from '@sveltejs/kit';
import { entityParam, handle, intParam, readJson } from '$lib/server/api';
import { addCreature, listCreatures, recomputeEncounterXp } from '$lib/server/services/extras';

export const GET: RequestHandler = handle(async ({ db, worldId, event }) => {
	if (entityParam(event) !== 'encounter') throw error(404);
	const id = intParam(event.params.id, 'id');
	return {
		creatures: await listCreatures(db, id),
		xp: await recomputeEncounterXp(db, worldId, id)
	};
});

export const POST: RequestHandler = handle(async ({ db, worldId, event }) => {
	if (entityParam(event) !== 'encounter') throw error(404);
	const id = intParam(event.params.id, 'id');
	const row = await addCreature(db, worldId, id, await readJson(event));
	if (!row) throw error(404);
	return {
		creature: row,
		creatures: await listCreatures(db, id),
		xp: await recomputeEncounterXp(db, worldId, id)
	};
});
