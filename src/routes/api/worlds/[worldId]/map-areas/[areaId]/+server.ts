import type { RequestHandler } from '@sveltejs/kit';
import { handle, intParam, readJson } from '$lib/server/api';
import { updateMapArea } from '$lib/server/services/maps';

export const PATCH: RequestHandler = handle(async ({ db, worldId, event }) =>
	updateMapArea(db, worldId, intParam(event.params.areaId, 'areaId'), await readJson(event))
);
