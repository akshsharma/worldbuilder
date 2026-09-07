/**
 * OAuth 2.0 authorization-code flow for GitHub and Google, plus an explicit
 * opt-in "dev" provider for local work without any OAuth app configured.
 * A provider is available only when its env vars are set.
 */
import { createHash, randomBytes } from 'node:crypto';
import { env } from '$env/dynamic/private';
import { dev as isDevServer } from '$app/environment';

export type ProviderId = 'github' | 'google' | 'dev';
export type Profile = {
	providerUserId: string;
	email: string | null;
	name: string;
	avatarUrl: string | null;
};

export type Provider = {
	id: ProviderId;
	label: string;
	usesPkce: boolean;
	authorizationUrl(opts: { state: string; redirectUri: string; codeChallenge?: string }): string;
	exchange(opts: { code: string; redirectUri: string; codeVerifier?: string }): Promise<Profile>;
};

export function generateState(): string {
	return randomBytes(16).toString('base64url');
}
export function generateCodeVerifier(): string {
	return randomBytes(32).toString('base64url');
}
export function codeChallengeS256(verifier: string): string {
	return createHash('sha256').update(verifier).digest('base64url');
}

async function postForm(
	url: string,
	form: Record<string, string>
): Promise<Record<string, unknown>> {
	const res = await fetch(url, {
		method: 'POST',
		headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
		body: new URLSearchParams(form)
	});
	const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
	if (!res.ok || typeof body.access_token !== 'string') {
		throw new Error(
			`Token exchange failed: ${String(body.error_description ?? body.error ?? res.status)}`
		);
	}
	return body;
}

async function getJson(url: string, accessToken: string): Promise<Record<string, unknown>> {
	const res = await fetch(url, {
		headers: {
			authorization: `Bearer ${accessToken}`,
			accept: 'application/json',
			'user-agent': 'world-builder'
		}
	});
	if (!res.ok) throw new Error(`Profile request failed (${res.status})`);
	return (await res.json()) as Record<string, unknown>;
}

function github(clientId: string, clientSecret: string): Provider {
	return {
		id: 'github',
		label: 'GitHub',
		usesPkce: false,
		authorizationUrl: ({ state, redirectUri }) => {
			const u = new URL('https://github.com/login/oauth/authorize');
			u.searchParams.set('client_id', clientId);
			u.searchParams.set('redirect_uri', redirectUri);
			u.searchParams.set('state', state);
			u.searchParams.set('scope', 'read:user user:email');
			return u.toString();
		},
		exchange: async ({ code, redirectUri }) => {
			const tokens = await postForm('https://github.com/login/oauth/access_token', {
				client_id: clientId,
				client_secret: clientSecret,
				code,
				redirect_uri: redirectUri
			});
			const accessToken = tokens.access_token as string;
			const me = await getJson('https://api.github.com/user', accessToken);
			let email = typeof me.email === 'string' ? me.email : null;
			if (!email) {
				// The public email is often hidden; the user:email scope lets us read the verified primary.
				const emails = (await getJson('https://api.github.com/user/emails', accessToken).catch(
					() => []
				)) as Array<{ email: string; primary: boolean; verified: boolean }>;
				email =
					emails.find((e) => e.primary && e.verified)?.email ??
					emails.find((e) => e.verified)?.email ??
					null;
			}
			return {
				providerUserId: String(me.id),
				email,
				name: String(me.name || me.login || 'GitHub user'),
				avatarUrl: typeof me.avatar_url === 'string' ? me.avatar_url : null
			};
		}
	};
}

function google(clientId: string, clientSecret: string): Provider {
	return {
		id: 'google',
		label: 'Google',
		usesPkce: true,
		authorizationUrl: ({ state, redirectUri, codeChallenge }) => {
			const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
			u.searchParams.set('client_id', clientId);
			u.searchParams.set('redirect_uri', redirectUri);
			u.searchParams.set('response_type', 'code');
			u.searchParams.set('scope', 'openid email profile');
			u.searchParams.set('state', state);
			u.searchParams.set('code_challenge', codeChallenge ?? '');
			u.searchParams.set('code_challenge_method', 'S256');
			return u.toString();
		},
		exchange: async ({ code, redirectUri, codeVerifier }) => {
			const tokens = await postForm('https://oauth2.googleapis.com/token', {
				client_id: clientId,
				client_secret: clientSecret,
				code,
				redirect_uri: redirectUri,
				grant_type: 'authorization_code',
				code_verifier: codeVerifier ?? ''
			});
			const me = await getJson(
				'https://openidconnect.googleapis.com/v1/userinfo',
				tokens.access_token as string
			);
			return {
				providerUserId: String(me.sub),
				email: typeof me.email === 'string' && me.email_verified !== false ? me.email : null,
				name: String(me.name || me.email || 'Google user'),
				avatarUrl: typeof me.picture === 'string' ? me.picture : null
			};
		}
	};
}

/** Local-only sign-in with no external provider. Never enable outside development. */
function dev(): Provider {
	return {
		id: 'dev',
		label: 'Local dev account',
		usesPkce: false,
		authorizationUrl: ({ state, redirectUri }) =>
			`${redirectUri}?code=dev&state=${encodeURIComponent(state)}`,
		exchange: async () => ({
			providerUserId: 'local',
			email: 'dev@localhost',
			name: 'Local Dev',
			avatarUrl: null
		})
	};
}

export function availableProviders(): Provider[] {
	const list: Provider[] = [];
	if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET)
		list.push(github(env.GITHUB_CLIENT_ID, env.GITHUB_CLIENT_SECRET));
	if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)
		list.push(google(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET));
	if (env.AUTH_DEV_LOGIN === 'true') {
		// The dev account exists only under `vite dev`. A production build ignores the flag and
		// fails loudly instead of quietly exposing a passwordless account.
		if (!isDevServer)
			throw new Error(
				'AUTH_DEV_LOGIN is set in a production build. Remove it from the deployment environment.'
			);
		list.push(dev());
	}
	return list;
}

export function getProvider(id: string): Provider | null {
	return availableProviders().find((p) => p.id === id) ?? null;
}
