import { and, count, eq, isNull } from 'drizzle-orm';
import type { Db } from '../db/connect.ts';
import * as s from '../db/schema.ts';
import type { Profile, ProviderId } from '../auth/oauth.ts';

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
		const [updated] = await db
			.update(s.users)
			.set({
				name: profile.name,
				avatarUrl: profile.avatarUrl,
				email: profile.email ?? linked.email
			})
			.where(eq(s.users.id, linked.id))
			.returning();
		return updated;
	}
	const [{ n }] = await db.select({ n: count() }).from(s.users);
	const [user] = await db
		.insert(s.users)
		.values({ email: profile.email, name: profile.name, avatarUrl: profile.avatarUrl })
		.returning();
	await db
		.insert(s.oauthAccounts)
		.values({ provider, providerUserId: profile.providerUserId, userId: user.id });
	// Upgrade path from the single-user v1: the first account adopts every world made before accounts existed.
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
