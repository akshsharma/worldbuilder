import type { RequestHandler } from '@sveltejs/kit';
import { entityParam, handle } from '$lib/server/api';
import { contextSummary } from '$lib/server/services/context';

/** Sidebar "Context this pulls" rows. */
export const GET: RequestHandler = handle(({ db, worldId, event }) =>
	contextSummary(db, worldId, entityParam(event))
);
