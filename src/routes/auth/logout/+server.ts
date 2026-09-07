import { redirect, type RequestHandler } from '@sveltejs/kit';
import { getDb } from '$lib/server/db';
import { clearSessionCookie, invalidateSession } from '$lib/server/auth/session';

/** POST only, so a cross-site GET can't sign the user out. SvelteKit's origin check covers CSRF. */
export const POST: RequestHandler = async ({ locals, cookies }) => {
	if (locals.sessionToken) await invalidateSession(await getDb(), locals.sessionToken);
	clearSessionCookie(cookies);
	redirect(302, '/login');
};
