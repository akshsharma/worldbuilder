/**
 * Database-backed sessions. The cookie carries a random token; the database
 * stores only its sha256, so a leaked table can't be replayed.
 */
import { createHash, randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { Cookies } from '@sveltejs/kit';
import type { Db } from '../db/connect.ts';
import * as s from '../db/schema.ts';

export const SESSION_COOKIE = 'wb_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const RENEW_BELOW_MS = 1000 * 60 * 60 * 24 * 15; // renew when < 15 days left

export function generateSessionToken(): string {
	return randomBytes(24).toString('base64url');
}

export function sessionIdFromToken(token: string): string {
	return createHash('sha256').update(token).digest('hex');
}

export function sessionExpiry(now = Date.now()): Date {
	return new Date(now + SESSION_TTL_MS);
}

export function shouldRenew(expiresAt: Date, now = Date.now()): boolean {
	return expiresAt.getTime() - now < RENEW_BELOW_MS;
}

export async function createSession(
	db: Db,
	userId: number
): Promise<{ token: string; expiresAt: Date }> {
	const token = generateSessionToken();
	const expiresAt = sessionExpiry();
	await db.insert(s.sessions).values({ id: sessionIdFromToken(token), userId, expiresAt });
	return { token, expiresAt };
}

export type SessionValidation = {
	session: s.Session;
	user: s.User;
	renewedExpiry: Date | null;
} | null;

export async function validateSessionToken(db: Db, token: string): Promise<SessionValidation> {
	const id = sessionIdFromToken(token);
	const rows = await db
		.select({ session: s.sessions, user: s.users })
		.from(s.sessions)
		.innerJoin(s.users, eq(s.sessions.userId, s.users.id))
		.where(eq(s.sessions.id, id))
		.limit(1);
	const row = rows[0];
	if (!row) return null;
	if (row.session.expiresAt.getTime() <= Date.now()) {
		await db.delete(s.sessions).where(eq(s.sessions.id, id));
		return null;
	}
	let renewedExpiry: Date | null = null;
	if (shouldRenew(row.session.expiresAt)) {
		renewedExpiry = sessionExpiry();
		await db.update(s.sessions).set({ expiresAt: renewedExpiry }).where(eq(s.sessions.id, id));
	}
	return { session: row.session, user: row.user, renewedExpiry };
}

export async function invalidateSession(db: Db, token: string): Promise<void> {
	await db.delete(s.sessions).where(eq(s.sessions.id, sessionIdFromToken(token)));
}

export async function invalidateUserSessions(db: Db, userId: number): Promise<void> {
	await db.delete(s.sessions).where(eq(s.sessions.userId, userId));
}

export function setSessionCookie(
	cookies: Cookies,
	token: string,
	expiresAt: Date,
	secure: boolean
) {
	cookies.set(SESSION_COOKIE, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure,
		expires: expiresAt
	});
}

export function clearSessionCookie(cookies: Cookies) {
	cookies.delete(SESSION_COOKIE, { path: '/' });
}
