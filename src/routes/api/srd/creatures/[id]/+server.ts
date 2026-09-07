import { error, json, type RequestHandler } from '@sveltejs/kit';
import { getDb } from '$lib/server/db';
import { getSrdCreature } from '$lib/server/services/srd';
import { intParam, requireUser, toResponse } from '$lib/server/api';

export const GET: RequestHandler = async (event) => {
	try {
		requireUser(event);
		const { params } = event;
		const row = await getSrdCreature(await getDb(), intParam(params.id, 'id'));
		if (!row) throw error(404, 'Creature not found');
		return json(row);
	} catch (e) {
		return toResponse(e);
	}
};
