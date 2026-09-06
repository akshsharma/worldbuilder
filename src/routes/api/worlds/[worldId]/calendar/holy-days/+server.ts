import { json, type RequestHandler } from '@sveltejs/kit';
import { handle, readJson } from '$lib/server/api';
import { addHolyDay } from '$lib/server/services/calendar';

export const POST: RequestHandler = handle(async ({ db, worldId, event }) =>
	json(await addHolyDay(db, worldId, await readJson(event)), { status: 201 })
);
