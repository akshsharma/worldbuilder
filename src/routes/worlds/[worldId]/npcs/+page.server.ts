import type { PageServerLoad } from './$types';
import { getDb } from '$lib/server/db';
import { loadNpcScreen } from '$lib/server/services/npcScreen';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { world } = await parent();
	return loadNpcScreen(await getDb(), world.id, url, null);
};
