/**
 * Integration test on an in-memory PGlite: the ownership promise.
 * "Only the author can see what they have made."
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectDb, type Db } from '../db/connect.ts';
import { upsertOAuthUser, claimOrphanWorlds } from './users.ts';
import { createWorld, deleteWorld, getOwnedWorld, listWorlds, updateWorld } from './worlds.ts';
import { createEntity, listEntities } from './entities.ts';
import { createSession, invalidateSession, validateSessionToken } from '../auth/session.ts';
import * as s from '../db/schema.ts';

let db: Db;
let close: () => Promise<void>;
let alice: s.User;
let bob: s.User;

beforeAll(async () => {
	({ db, close } = await connectDb({ pgliteDir: 'memory://ownership' }));
	// A world from before accounts existed (single-user v1 data).
	await db.insert(s.worlds).values({ name: 'Legacy world' });
	alice = await upsertOAuthUser(db, 'github', {
		providerUserId: '1',
		email: 'alice@example.com',
		name: 'Alice',
		avatarUrl: null
	});
	bob = await upsertOAuthUser(db, 'google', {
		providerUserId: '2',
		email: 'bob@example.com',
		name: 'Bob',
		avatarUrl: null
	});
});
afterAll(async () => {
	await close();
});

describe('ownership at the world boundary', () => {
	it('first account claims pre-auth worlds; later accounts do not', async () => {
		const a = await listWorlds(db, alice.id);
		expect(a.map((w) => w.name)).toEqual(['Legacy world']);
		expect(await listWorlds(db, bob.id)).toEqual([]);
		expect(await claimOrphanWorlds(db, bob.id)).toBe(0);
	});

	it('a user only lists, reads, edits and deletes their own worlds', async () => {
		const w = await createWorld(db, { name: "Alice's Reach" }, alice.id);
		expect((await listWorlds(db, alice.id)).some((x) => x.id === w.id)).toBe(true);
		expect((await listWorlds(db, bob.id)).some((x) => x.id === w.id)).toBe(false);
		expect(await getOwnedWorld(db, w.id, alice.id)).not.toBeNull();
		expect(await getOwnedWorld(db, w.id, bob.id)).toBeNull();
		expect(await updateWorld(db, w.id, bob.id, { name: 'Hijacked' })).toBeNull();
		expect((await getOwnedWorld(db, w.id, alice.id))?.name).toBe("Alice's Reach");
		expect(await deleteWorld(db, w.id, bob.id)).toBe(false);
		expect(await deleteWorld(db, w.id, alice.id)).toBe(true);
	});

	it('content inside a world stays world-scoped, so the boundary check covers it', async () => {
		const w = await createWorld(db, { name: 'Scoped' }, alice.id);
		await createEntity(db, 'deity', w.id, { name: 'Vhalmir' });
		expect((await listEntities(db, 'deity', w.id)).map((d) => d.name)).toEqual(['Vhalmir']);
		// Bob can't reach the world, so he never gets a worldId to list deities with.
		expect(await getOwnedWorld(db, w.id, bob.id)).toBeNull();
	});

	it('links returning users by provider id, not email', async () => {
		const again = await upsertOAuthUser(db, 'github', {
			providerUserId: '1',
			email: 'alice+new@example.com',
			name: 'Alice R.',
			avatarUrl: 'x'
		});
		expect(again.id).toBe(alice.id);
		const impostor = await upsertOAuthUser(db, 'google', {
			providerUserId: '999',
			email: 'alice@example.com',
			name: 'Mallory',
			avatarUrl: null
		});
		expect(impostor.id).not.toBe(alice.id);
		expect(await listWorlds(db, impostor.id)).toEqual([]);
	});

	it('sessions resolve to their user and die on sign-out', async () => {
		const { token } = await createSession(db, bob.id);
		const v = await validateSessionToken(db, token);
		expect(v?.user.id).toBe(bob.id);
		expect(await validateSessionToken(db, 'not-a-real-token')).toBeNull();
		await invalidateSession(db, token);
		expect(await validateSessionToken(db, token)).toBeNull();
	});
});
