import type { RequestHandler } from '@sveltejs/kit';
import { handle, intParam } from '$lib/server/api';
import { deleteHolyDay } from '$lib/server/services/calendar';

export const DELETE: RequestHandler = handle(async ({ db, worldId, event }) => ({
	deleted: await deleteHolyDay(db, worldId, intParam(event.params.holyDayId, 'holyDayId'))
}));
