/**
 * Auth gate. Validates the session cookie on every request and protects
 * everything except the login/auth routes: pages redirect to /login, API
 * calls get a 401. Ownership of a specific world is checked at the world
 * boundary (services/worlds.ts + server/api.ts), not here.
 */
import { json, redirect, type Handle } from '@sveltejs/kit';
import { getDb } from '$lib/server/db';
import {
	SESSION_COOKIE,
	clearSessionCookie,
	setSessionCookie,
	validateSessionToken
} from '$lib/server/auth/session';

const PUBLIC_PREFIXES = ['/login', '/auth/'];
const PUBLIC_EXACT = ['/'];

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.user = null;
	event.locals.session = null;
	event.locals.sessionToken = null;

	const token = event.cookies.get(SESSION_COOKIE);
	if (token) {
		const db = await getDb();
		const result = await validateSessionToken(db, token);
		if (result) {
			event.locals.user = result.user;
			event.locals.session = result.session;
			event.locals.sessionToken = token;
			if (result.renewedExpiry)
				setSessionCookie(
					event.cookies,
					token,
					result.renewedExpiry,
					event.url.protocol === 'https:'
				);
		} else {
			clearSessionCookie(event.cookies);
		}
	}

	const path = event.url.pathname;
	const isPublic =
		PUBLIC_EXACT.includes(path) || PUBLIC_PREFIXES.some((p) => path === p || path.startsWith(p));
	if (!event.locals.user && !isPublic) {
		if (path.startsWith('/api/'))
			return json({ message: 'Sign in required', code: 'unauthenticated' }, { status: 401 });
		const next = path === '/' ? '' : `?next=${encodeURIComponent(path + event.url.search)}`;
		redirect(302, `/login${next}`);
	}
	return resolve(event);
};
