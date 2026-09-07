import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password.ts';

describe('password hashing', () => {
	it('verifies the right password and rejects wrong ones', async () => {
		const h = await hashPassword('correct horse battery');
		expect(h.startsWith('scrypt$32768$8$1$')).toBe(true);
		expect(await verifyPassword('correct horse battery', h)).toBe(true);
		expect(await verifyPassword('correct horse batter', h)).toBe(false);
		expect(await verifyPassword('anything', null)).toBe(false);
	});
	it('salts: same password → different hashes', async () => {
		expect(await hashPassword('x'.repeat(12))).not.toBe(await hashPassword('x'.repeat(12)));
	});
});
