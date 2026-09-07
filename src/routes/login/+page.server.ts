import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { availableProviders } from '$lib/server/auth/oauth';
import { getDb } from '$lib/server/db';
import { createSession, setSessionCookie } from '$lib/server/auth/session';
import { checkThrottle, clearFailures, recordFailure } from '$lib/server/auth/ratelimit';
import {
	CredentialsError,
	authenticateWithPassword,
	registerWithPassword
} from '$lib/server/services/users';

type Mode = 'login' | 'signup';
type Field = 'email' | 'password' | 'name' | 'form';
type Failure = { mode: Mode; email: string; name?: string; error: string; field: Field };

function safeNext(next: string | null | undefined): string {
	return next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

export const load: PageServerLoad = async ({ locals, url }) => {
	if (locals.user) redirect(302, safeNext(url.searchParams.get('next')));
	return {
		providers: availableProviders().map((p) => ({ id: p.id, label: p.label })),
		next: url.searchParams.get('next') ?? '',
		error: url.searchParams.get('error') ?? '',
		initialMode:
			url.searchParams.get('mode') === 'signup' ? ('signup' as const) : ('login' as const)
	};
};

async function signIn(event: RequestEvent, userId: number, next: string): Promise<never> {
	const { token, expiresAt } = await createSession(await getDb(), userId);
	setSessionCookie(event.cookies, token, expiresAt, event.url.protocol === 'https:');
	redirect(303, safeNext(next));
}

async function credentialAction(event: RequestEvent, mode: Mode) {
	const form = await event.request.formData();
	const email = String(form.get('email') ?? '');
	const name = String(form.get('name') ?? '');
	const next = String(form.get('next') ?? '');
	const key =
		mode === 'login'
			? `login:${event.getClientAddress()}:${email.toLowerCase()}`
			: `signup:${event.getClientAddress()}`;
	const throttle = checkThrottle(key);
	const failure = (error: string, field: Field, status = 400) =>
		fail(status, { mode, email, name, error, field } satisfies Failure);
	if (!throttle.allowed)
		return failure(`Too many attempts. Try again in ${throttle.retryAfterSeconds}s.`, 'form', 429);
	try {
		const db = await getDb();
		const user =
			mode === 'login'
				? await authenticateWithPassword(db, { email, password: form.get('password') })
				: await registerWithPassword(db, { email, password: form.get('password'), name });
		clearFailures(key);
		return await signIn(event, user.id, next);
	} catch (e) {
		if (e instanceof CredentialsError) {
			recordFailure(key);
			return failure(e.message, e.field);
		}
		throw e;
	}
}

export const actions: Actions = {
	login: (event) => credentialAction(event, 'login'),
	signup: (event) => credentialAction(event, 'signup')
};
