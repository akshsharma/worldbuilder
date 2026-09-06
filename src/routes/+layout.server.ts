import type { LayoutServerLoad } from './$types';
import { getDb } from '$lib/server/db';
import { listWorlds } from '$lib/server/services/worlds';
import { llmConfigured } from '$lib/server/llm/client';

export const load: LayoutServerLoad = async () => {
	const db = await getDb();
	const worlds = await listWorlds(db);
	return { worlds: worlds.map((w) => ({ id: w.id, name: w.name })), llmEnabled: llmConfigured() };
};
