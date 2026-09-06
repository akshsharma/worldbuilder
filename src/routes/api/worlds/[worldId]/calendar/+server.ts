import type { RequestHandler } from '@sveltejs/kit';
import { handle, readJson } from '$lib/server/api';
import { getCalendar, saveCalendar } from '$lib/server/services/calendar';

export const GET: RequestHandler = handle(
	async ({ db, worldId }) => (await getCalendar(db, worldId)) ?? { calendar: null }
);
export const PUT: RequestHandler = handle(async ({ db, worldId, event }) => {
	await saveCalendar(db, worldId, await readJson(event));
	return getCalendar(db, worldId);
});
