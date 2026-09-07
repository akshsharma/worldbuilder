import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** Signed-in users go straight to their world; visitors get the landing page. */
export const load: PageServerLoad = async ({ parent, locals }) => {
	if (locals.user) {
		const { worlds } = await parent();
		redirect(302, worlds.length ? `/worlds/${worlds[0].id}` : '/new');
	}
	return {};
};
