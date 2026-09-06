import type { RequestHandler } from '@sveltejs/kit';
import { handle, readJson } from '$lib/server/api';
import { deleteWorld, getWorld, updateWorld } from '$lib/server/services/worlds';

export const GET: RequestHandler = handle(({ db, worldId }) => getWorld(db, worldId));
export const PATCH: RequestHandler = handle(async ({ db, worldId, event }) =>
	updateWorld(db, worldId, await readJson(event))
);
export const DELETE: RequestHandler = handle(async ({ db, worldId }) => ({
	deleted: await deleteWorld(db, worldId)
}));
