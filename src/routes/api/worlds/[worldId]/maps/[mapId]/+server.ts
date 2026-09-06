import type { RequestHandler } from '@sveltejs/kit';
import { handle, intParam, readJson } from '$lib/server/api';
import { deleteMap, getMap, saveMapData } from '$lib/server/services/maps';

export const GET: RequestHandler = handle(({ db, worldId, event }) =>
	getMap(db, worldId, intParam(event.params.mapId, 'mapId'))
);
/** Save edited map_data (validated per scale). Body: { mapData } */
export const PUT: RequestHandler = handle(async ({ db, worldId, event }) => {
	const body = await readJson(event);
	return saveMapData(db, worldId, intParam(event.params.mapId, 'mapId'), body.mapData);
});
export const DELETE: RequestHandler = handle(async ({ db, worldId, event }) => ({
	deleted: await deleteMap(db, worldId, intParam(event.params.mapId, 'mapId'))
}));
