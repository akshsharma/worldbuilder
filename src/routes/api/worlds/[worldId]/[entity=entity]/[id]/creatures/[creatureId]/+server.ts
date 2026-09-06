import { error, type RequestHandler } from '@sveltejs/kit';
import { entityParam, handle, intParam, readJson } from '$lib/server/api';
import {
	deleteCreature,
	listCreatures,
	recomputeEncounterXp,
	updateCreature
} from '$lib/server/services/extras';

export const PATCH: RequestHandler = handle(async ({ db, worldId, event }) => {
	if (entityParam(event) !== 'encounter') throw error(404);
	const id = intParam(event.params.id, 'id');
	const row = await updateCreature(
		db,
		worldId,
		id,
		intParam(event.params.creatureId, 'creatureId'),
		await readJson(event)
	);
	if (!row) throw error(404);
	return {
		creature: row,
		creatures: await listCreatures(db, id),
		xp: await recomputeEncounterXp(db, worldId, id)
	};
});

export const DELETE: RequestHandler = handle(async ({ db, worldId, event }) => {
	if (entityParam(event) !== 'encounter') throw error(404);
	const id = intParam(event.params.id, 'id');
	await deleteCreature(db, worldId, id, intParam(event.params.creatureId, 'creatureId'));
	return {
		creatures: await listCreatures(db, id),
		xp: await recomputeEncounterXp(db, worldId, id)
	};
});
