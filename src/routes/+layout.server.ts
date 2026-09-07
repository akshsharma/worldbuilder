import type { LayoutServerLoad } from './$types';
import { getDb } from '$lib/server/db';
import { listWorlds } from '$lib/server/services/worlds';
import { llmConfigured } from '$lib/server/llm/client';

export const load: LayoutServerLoad = async ({ locals }) => {
	const user = locals.user
		? {
				id: locals.user.id,
				name: locals.user.name,
				email: locals.user.email,
				avatarUrl: locals.user.avatarUrl
			}
		: null;
	const worlds = user
		? (await listWorlds(await getDb(), user.id)).map((w) => ({ id: w.id, name: w.name }))
		: [];
	return { user, worlds, llmEnabled: llmConfigured() };
};
