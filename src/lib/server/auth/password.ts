/**
 * Password hashing with Node's built-in scrypt (no dependency).
 * Format: scrypt$N$r$p$<salt b64url>$<hash b64url>, so parameters can be raised later
 * and old hashes still verify.
 */
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

function scrypt(
	password: string,
	salt: Buffer,
	keylen: number,
	opts: { N: number; r: number; p: number; maxmem: number }
): Promise<Buffer> {
	return new Promise((resolve, reject) =>
		scryptCb(password, salt, keylen, opts, (err, key) => (err ? reject(err) : resolve(key)))
	);
}
const PARAMS = { N: 2 ** 15, r: 8, p: 1, keylen: 32 };

export const emailSchema = z.string().trim().toLowerCase().email().max(254);
export const passwordSchema = z.string().min(10, 'Use at least 10 characters').max(200);
export const nameSchema = z.string().trim().min(1).max(80);

export async function hashPassword(password: string): Promise<string> {
	const salt = randomBytes(16);
	const hash = await scrypt(password.normalize('NFKC'), salt, PARAMS.keylen, {
		N: PARAMS.N,
		r: PARAMS.r,
		p: PARAMS.p,
		maxmem: 128 * PARAMS.N * PARAMS.r * 2
	});
	return [
		'scrypt',
		PARAMS.N,
		PARAMS.r,
		PARAMS.p,
		salt.toString('base64url'),
		hash.toString('base64url')
	].join('$');
}

export async function verifyPassword(
	password: string,
	stored: string | null | undefined
): Promise<boolean> {
	if (!stored) {
		// Burn comparable time so "no such account" isn't distinguishable by latency.
		await hashPassword(password);
		return false;
	}
	const [algo, N, r, p, saltB64, hashB64] = stored.split('$');
	if (algo !== 'scrypt') return false;
	const expected = Buffer.from(hashB64, 'base64url');
	const actual = await scrypt(
		password.normalize('NFKC'),
		Buffer.from(saltB64, 'base64url'),
		expected.length,
		{ N: Number(N), r: Number(r), p: Number(p), maxmem: 128 * Number(N) * Number(r) * 2 }
	);
	return actual.length === expected.length && timingSafeEqual(actual, expected);
}
