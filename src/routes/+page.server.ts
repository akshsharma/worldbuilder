import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const { worlds } = await parent();
	redirect(302, worlds.length ? `/worlds/${worlds[0].id}` : '/new');
};
