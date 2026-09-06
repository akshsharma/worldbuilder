import { json, type RequestHandler } from '@sveltejs/kit';
import { getDb } from '$lib/server/db';
import { createWorld, listWorlds } from '$lib/server/services/worlds';
import { readJson, toResponse } from '$lib/server/api';

export const GET: RequestHandler = async () => json(await listWorlds(await getDb()));

export const POST: RequestHandler = async (event) => {
	try {
		const body = await readJson(event);
		return json(await createWorld(await getDb(), body), { status: 201 });
	} catch (e) {
		return toResponse(e);
	}
};
