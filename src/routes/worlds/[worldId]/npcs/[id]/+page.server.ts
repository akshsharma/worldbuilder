import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getDb } from '$lib/server/db';
import { loadNpcScreen } from '$lib/server/services/npcScreen';

export const load: PageServerLoad = async ({ parent, url, params }) => {
	const { world } = await parent();
	const data = await loadNpcScreen(await getDb(), world.id, url, Number(params.id));
	if (!data.selected || data.selected.id !== Number(params.id)) error(404, 'NPC not found');
	return data;
};
