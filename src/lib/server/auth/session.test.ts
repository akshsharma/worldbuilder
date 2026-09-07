import { describe, expect, it } from 'vitest';
import { generateSessionToken, sessionExpiry, sessionIdFromToken, shouldRenew } from './session.ts';

describe('session tokens', () => {
	it('generates unguessable tokens and stores only their hash', () => {
		const a = generateSessionToken();
		const b = generateSessionToken();
		expect(a).not.toBe(b);
		expect(a.length).toBeGreaterThanOrEqual(32);
		expect(sessionIdFromToken(a)).toMatch(/^[0-9a-f]{64}$/);
		expect(sessionIdFromToken(a)).toBe(sessionIdFromToken(a));
		expect(sessionIdFromToken(a)).not.toBe(sessionIdFromToken(b));
	});

	it('expires in 30 days and renews only in the last 15', () => {
		const now = Date.UTC(2026, 0, 1);
		const exp = sessionExpiry(now);
		expect(exp.getTime() - now).toBe(30 * 24 * 3600 * 1000);
		expect(shouldRenew(exp, now)).toBe(false);
		expect(shouldRenew(exp, now + 16 * 24 * 3600 * 1000)).toBe(true);
	});
});
