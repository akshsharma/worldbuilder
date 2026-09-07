/**
 * Tiny in-memory throttle for credential attempts. Good enough for a single
 * process; swap for a shared store if the app ever runs multiple instances.
 */
const attempts = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILURES = 8;

export function checkThrottle(
	key: string,
	now = Date.now()
): { allowed: boolean; retryAfterSeconds: number } {
	const entry = attempts.get(key);
	if (!entry || entry.resetAt <= now) return { allowed: true, retryAfterSeconds: 0 };
	if (entry.count >= MAX_FAILURES)
		return { allowed: false, retryAfterSeconds: Math.ceil((entry.resetAt - now) / 1000) };
	return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailure(key: string, now = Date.now()): void {
	const entry = attempts.get(key);
	if (!entry || entry.resetAt <= now) attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
	else entry.count++;
}

export function clearFailures(key: string): void {
	attempts.delete(key);
}

export function _resetForTests(): void {
	attempts.clear();
}
