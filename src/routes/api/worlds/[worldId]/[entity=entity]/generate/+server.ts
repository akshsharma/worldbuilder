import type { RequestHandler } from '@sveltejs/kit';
import { entityParam, handle, readJson } from '$lib/server/api';
import { generateCandidates } from '$lib/server/services/generation';

/** Returns candidates; never persists (spec §5.5). */
export const POST: RequestHandler = handle(async ({ db, worldId, event }) => {
	const body = await readJson(event);
	return generateCandidates(db, worldId, entityParam(event), {
		current: (body.current as Record<string, unknown>) ?? {},
		lockedFields: (body.lockedFields as string[]) ?? [],
		steeringNotes: typeof body.steeringNotes === 'string' ? body.steeringNotes : undefined,
		fields: Array.isArray(body.fields) ? (body.fields as string[]) : undefined,
		overwrite: body.overwrite === true,
		count: typeof body.count === 'number' ? body.count : undefined
	});
});
