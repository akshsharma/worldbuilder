import { error, redirect, type RequestHandler } from '@sveltejs/kit';
import {
	codeChallengeS256,
	generateCodeVerifier,
	generateState,
	getProvider
} from '$lib/server/auth/oauth';

const TEN_MINUTES = 60 * 10;

/** Start the OAuth dance: remember state (+ PKCE verifier, + where to go after) in short-lived cookies. */
export const GET: RequestHandler = ({ params, url, cookies }) => {
	const provider = getProvider(params.provider ?? '');
	if (!provider) throw error(404, 'Unknown or unconfigured provider');
	const state = generateState();
	const secure = url.protocol === 'https:';
	const cookieOpts = {
		path: '/',
		httpOnly: true,
		sameSite: 'lax' as const,
		secure,
		maxAge: TEN_MINUTES
	};
	cookies.set('oauth_state', state, cookieOpts);
	const next = url.searchParams.get('next');
	if (next && next.startsWith('/') && !next.startsWith('//'))
		cookies.set('oauth_next', next, cookieOpts);
	let codeChallenge: string | undefined;
	if (provider.usesPkce) {
		const verifier = generateCodeVerifier();
		cookies.set('oauth_verifier', verifier, cookieOpts);
		codeChallenge = codeChallengeS256(verifier);
	}
	const redirectUri = `${url.origin}/auth/${provider.id}/callback`;
	redirect(302, provider.authorizationUrl({ state, redirectUri, codeChallenge }));
};
