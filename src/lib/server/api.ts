/**
 * Thin glue for +server.ts handlers: parse ids, run, map errors to HTTP.
 */
import { error, json, type RequestEvent } from '@sveltejs/kit';
import { ZodError } from 'zod';
import { getDb, type Db } from './db';
import { LlmUnavailableError } from './llm/client';
import type { EntityType } from '$lib/domain/entities';
import { getOwnedWorld } from './services/worlds';
import type { User } from './db/schema';

export function intParam(value: string | undefined, name: string): number {
	const n = Number(value);
	if (!Number.isInteger(n) || n <= 0) throw error(400, `Invalid ${name}`);
	return n;
}

export async function readJson(event: RequestEvent): Promise<Record<string, unknown>> {
	try {
		const body = await event.request.json();
		if (body === null || typeof body !== 'object' || Array.isArray(body))
			throw error(400, 'Body must be a JSON object');
		return body as Record<string, unknown>;
	} catch (e) {
		if (e instanceof SyntaxError) throw error(400, 'Invalid JSON');
		throw e;
	}
}

export function requireUser(event: RequestEvent): User {
	if (!event.locals.user) throw error(401, 'Sign in required');
	return event.locals.user;
}

/**
 * Wrap a world-scoped handler: provides db + worldId + user, and refuses the
 * request unless the signed-in user owns the world (404, so ids don't leak).
 * Every /api/worlds/[worldId]/... route goes through here, which is what makes
 * ownership a single check instead of one per table.
 */
export function handle<T>(
	fn: (ctx: { db: Db; worldId: number; user: User; event: RequestEvent }) => Promise<T>
) {
	return async (event: RequestEvent) => {
		try {
			const user = requireUser(event);
			const worldId = intParam(event.params.worldId, 'worldId');
			const db = await getDb();
			if (!(await getOwnedWorld(db, worldId, user.id))) throw error(404, 'World not found');
			const result = await fn({ db, worldId, user, event });
			if (result instanceof Response) return result;
			if (result === null || result === undefined) throw error(404, 'Not found');
			return json(result);
		} catch (e) {
			return toResponse(e);
		}
	};
}

export function toResponse(e: unknown): Response {
	if (e instanceof ZodError) {
		return json(
			{
				message: 'Validation failed',
				issues: e.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
			},
			{ status: 400 }
		);
	}
	if (e instanceof LlmUnavailableError)
		return json({ message: e.message, code: 'llm_unavailable' }, { status: 503 });
	if (typeof e === 'object' && e !== null && 'status' in e && 'body' in e) {
		const he = e as { status: number; body: { message: string } };
		return json({ message: he.body.message }, { status: he.status });
	}
	if (e instanceof Error) {
		console.error(e);
		return json({ message: e.message }, { status: 500 });
	}
	return json({ message: 'Unknown error' }, { status: 500 });
}

export function entityParam(event: RequestEvent): EntityType {
	return event.params.entity as EntityType;
}
