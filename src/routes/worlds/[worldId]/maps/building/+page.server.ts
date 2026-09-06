import type { PageServerLoad } from './$types';
import { getDb } from '$lib/server/db';
import { loadBuildingScreen } from '$lib/server/services/mapScreen';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { world } = await parent();
	return loadBuildingScreen(await getDb(), world.id, url);
};
