import { json, type RequestHandler } from '@sveltejs/kit';
import { getDb } from '$lib/server/db';
import { createWorld, listWorlds } from '$lib/server/services/worlds';
import { readJson, requireUser, toResponse } from '$lib/server/api';

export const GET: RequestHandler = async (event) => {
	try {
		const user = requireUser(event);
		return json(await listWorlds(await getDb(), user.id));
	} catch (e) {
		return toResponse(e);
	}
};

export const POST: RequestHandler = async (event) => {
	try {
		const user = requireUser(event);
		const body = await readJson(event);
		return json(await createWorld(await getDb(), body, user.id), { status: 201 });
	} catch (e) {
		return toResponse(e);
	}
};
