import type { RequestHandler } from '@sveltejs/kit';
import { handle, readJson } from '$lib/server/api';
import { deleteWorld, getOwnedWorld, updateWorld } from '$lib/server/services/worlds';

export const GET: RequestHandler = handle(({ db, worldId, user }) =>
	getOwnedWorld(db, worldId, user.id)
);
export const PATCH: RequestHandler = handle(async ({ db, worldId, user, event }) =>
	updateWorld(db, worldId, user.id, await readJson(event))
);
export const DELETE: RequestHandler = handle(async ({ db, worldId, user }) => ({
	deleted: await deleteWorld(db, worldId, user.id)
}));
