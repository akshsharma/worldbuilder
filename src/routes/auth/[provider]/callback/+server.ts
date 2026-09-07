import { redirect, type RequestHandler } from '@sveltejs/kit';
import { getDb } from '$lib/server/db';
import { getProvider } from '$lib/server/auth/oauth';
import { createSession, setSessionCookie } from '$lib/server/auth/session';
import { upsertOAuthUser } from '$lib/server/services/users';

function fail(message: string): never {
	redirect(302, `/login?error=${encodeURIComponent(message)}`);
}

export const GET: RequestHandler = async ({ params, url, cookies }) => {
	const provider = getProvider(params.provider ?? '');
	if (!provider) fail('Unknown or unconfigured provider');
	const code = url.searchParams.get('code');
	const state = url.searchParams.get('state');
	const storedState = cookies.get('oauth_state');
	const verifier = cookies.get('oauth_verifier');
	const next = cookies.get('oauth_next') ?? '/';
	for (const c of ['oauth_state', 'oauth_verifier', 'oauth_next']) cookies.delete(c, { path: '/' });
	if (!code || !state || !storedState || state !== storedState)
		fail('Sign-in was interrupted. Please try again.');
	if (provider.usesPkce && !verifier) fail('Sign-in was interrupted. Please try again.');

	let profile;
	try {
		profile = await provider.exchange({
			code,
			redirectUri: `${url.origin}/auth/${provider.id}/callback`,
			codeVerifier: verifier
		});
	} catch (e) {
		console.error(e);
		fail(`${provider.label} sign-in failed.`);
	}
	const db = await getDb();
	const user = await upsertOAuthUser(db, provider.id, profile);
	const { token, expiresAt } = await createSession(db, user.id);
	setSessionCookie(cookies, token, expiresAt, url.protocol === 'https:');
	redirect(302, next);
};
