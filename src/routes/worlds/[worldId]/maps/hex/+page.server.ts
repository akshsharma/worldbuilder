import type { PageServerLoad } from './$types';
import { getDb } from '$lib/server/db';
import { loadHexScreen } from '$lib/server/services/mapScreen';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { world } = await parent();
	return loadHexScreen(await getDb(), world.id, url);
};
