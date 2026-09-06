import { error, type RequestHandler } from '@sveltejs/kit';
import { entityParam, handle, intParam, readJson } from '$lib/server/api';
import { getEntity } from '$lib/server/services/entities';
import { generateCandidates } from '$lib/server/services/generation';

/** Regenerate one field (or a few) against the entity's current context. Returns candidates; never persists. */
export const POST: RequestHandler = handle(async ({ db, worldId, event }) => {
	const type = entityParam(event);
	const id = intParam(event.params.id, 'id');
	const body = await readJson(event);
	const fields = Array.isArray(body.fields)
		? (body.fields as string[])
		: typeof body.field === 'string'
			? [body.field]
			: [];
	if (fields.length === 0) throw error(400, 'field (or fields[]) is required');
	const existing = await getEntity(db, type, worldId, id);
	if (!existing) throw error(404, 'Not found');
	const locked = existing.userEditedFields ?? [];
	const force = body.force === true;
	const blocked = fields.filter((f) => locked.includes(f));
	if (blocked.length && !force)
		throw error(
			409,
			`Locked by manual edit: ${blocked.join(', ')}. Pass force: true to overwrite.`
		);
	// Current state may be overridden by unsaved form values from the client.
	const current = { ...existing, ...((body.current as Record<string, unknown>) ?? {}) };
	return generateCandidates(db, worldId, type, {
		current,
		lockedFields: force ? locked.filter((l) => !fields.includes(l)) : locked,
		steeringNotes: typeof body.steeringNotes === 'string' ? body.steeringNotes : undefined,
		fields,
		overwrite: true,
		count: typeof body.count === 'number' ? body.count : undefined
	});
});
