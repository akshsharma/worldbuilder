import { json, type RequestHandler } from '@sveltejs/kit';
import { handle, readJson } from '$lib/server/api';
import { createMapArea, listMapAreas } from '$lib/server/services/maps';

export const GET: RequestHandler = handle(({ db, worldId }) => listMapAreas(db, worldId));
export const POST: RequestHandler = handle(async ({ db, worldId, event }) =>
	json(await createMapArea(db, worldId, await readJson(event)), { status: 201 })
);
