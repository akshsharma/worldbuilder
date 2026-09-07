import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { availableProviders } from '$lib/server/auth/oauth';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (locals.user) redirect(302, url.searchParams.get('next') ?? '/');
	return {
		providers: availableProviders().map((p) => ({ id: p.id, label: p.label })),
		next: url.searchParams.get('next') ?? '',
		error: url.searchParams.get('error') ?? ''
	};
};
