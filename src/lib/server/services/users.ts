import { and, count, eq, isNull, sql } from 'drizzle-orm';
import type { Db } from '../db/connect.ts';
import * as s from '../db/schema.ts';
import type { Profile, ProviderId } from '../auth/oauth.ts';
import {
	emailSchema,
	hashPassword,
	nameSchema,
	passwordSchema,
	verifyPassword
} from '../auth/password.ts';

/** Find or create the user behind an OAuth identity. Accounts link by provider id, never by email. */
export async function upsertOAuthUser(
	db: Db,
	provider: ProviderId,
	profile: Profile
): Promise<s.User> {
	const linked = (
		await db
			.select({ user: s.users })
			.from(s.oauthAccounts)
			.innerJoin(s.users, eq(s.oauthAccounts.userId, s.users.id))
			.where(
				and(
					eq(s.oauthAccounts.provider, provider),
					eq(s.oauthAccounts.providerUserId, profile.providerUserId)
				)
			)
			.limit(1)
	)[0]?.user;
	if (linked) {
		// Keep the stored email unless the provider's email is free (another account may own it).
		const conflict =
			profile.email && profile.email !== linked.email
				? await findUserByEmail(db, profile.email)
				: null;
		const [updated] = await db
			.update(s.users)
			.set({
				name: profile.name,
				avatarUrl: profile.avatarUrl,
				email: conflict ? linked.email : (profile.email ?? linked.email)
			})
			.where(eq(s.users.id, linked.id))
			.returning();
		return updated;
	}
	// An OAuth identity never silently attaches to an existing account with the same email
	// (the provider may not have verified it). It gets its own account with email unset.
	const emailTaken = profile.email ? await findUserByEmail(db, profile.email) : null;
	const user = await createUser(db, {
		email: emailTaken ? null : profile.email,
		name: profile.name,
		avatarUrl: profile.avatarUrl,
		passwordHash: null
	});
	await db
		.insert(s.oauthAccounts)
		.values({ provider, providerUserId: profile.providerUserId, userId: user.id });
	return user;
}

/** Insert a user; the first account ever created adopts pre-auth worlds (single-user v1 upgrade path). */
export async function createUser(
	db: Db,
	values: {
		email: string | null;
		name: string;
		avatarUrl: string | null;
		passwordHash: string | null;
	}
): Promise<s.User> {
	const [{ n }] = await db.select({ n: count() }).from(s.users);
	const [user] = await db.insert(s.users).values(values).returning();
	if (n === 0) await claimOrphanWorlds(db, user.id);
	return user;
}

export async function claimOrphanWorlds(db: Db, userId: number): Promise<number> {
	const rows = await db
		.update(s.worlds)
		.set({ ownerId: userId })
		.where(isNull(s.worlds.ownerId))
		.returning();
	return rows.length;
}

export async function getUser(db: Db, id: number): Promise<s.User | null> {
	return (await db.select().from(s.users).where(eq(s.users.id, id)).limit(1))[0] ?? null;
}

export async function findUserByEmail(db: Db, email: string): Promise<s.User | null> {
	return (
		(
			await db
				.select()
				.from(s.users)
				.where(sql`lower(${s.users.email}) = ${email.trim().toLowerCase()}`)
				.limit(1)
		)[0] ?? null
	);
}

export class CredentialsError extends Error {
	field: 'email' | 'password' | 'name' | 'form';
	constructor(message: string, field: 'email' | 'password' | 'name' | 'form' = 'form') {
		super(message);
		this.name = 'CredentialsError';
		this.field = field;
	}
}

/** Email + password sign-up. Rejects emails already used by any account (OAuth or password). */
export async function registerWithPassword(
	db: Db,
	input: { email: unknown; password: unknown; name?: unknown }
): Promise<s.User> {
	const email = emailSchema.safeParse(input.email);
	if (!email.success) throw new CredentialsError('Enter a valid email address', 'email');
	const password = passwordSchema.safeParse(input.password);
	if (!password.success)
		throw new CredentialsError(password.error.issues[0]?.message ?? 'Invalid password', 'password');
	const name =
		typeof input.name === 'string' && input.name.trim()
			? nameSchema.parse(input.name)
			: email.data.split('@')[0];
	if (await findUserByEmail(db, email.data))
		throw new CredentialsError(
			'An account with this email already exists. Sign in instead.',
			'email'
		);
	return createUser(db, {
		email: email.data,
		name,
		avatarUrl: null,
		passwordHash: await hashPassword(password.data)
	});
}

/** Email + password sign-in. One generic error for unknown email and wrong password alike. */
export async function authenticateWithPassword(
	db: Db,
	input: { email: unknown; password: unknown }
): Promise<s.User> {
	const email = emailSchema.safeParse(input.email);
	const password = typeof input.password === 'string' ? input.password : '';
	const user = email.success ? await findUserByEmail(db, email.data) : null;
	const ok = await verifyPassword(password, user?.passwordHash);
	if (!user || !ok) throw new CredentialsError('Invalid email or password');
	return user;
}
