/** Client-side fetch helper for the JSON API. */
export type ApiIssue = { path: string; message: string };

export class ApiError extends Error {
	status: number;
	issues: ApiIssue[];
	code?: string;
	constructor(status: number, message: string, issues: ApiIssue[] = [], code?: string) {
		super(message);
		this.status = status;
		this.issues = issues;
		this.code = code;
	}
}

export async function api<T = unknown>(
	path: string,
	init: { method?: string; body?: unknown } = {}
): Promise<T> {
	const res = await fetch(path, {
		method: init.method ?? 'GET',
		headers: init.body !== undefined ? { 'content-type': 'application/json' } : undefined,
		body: init.body !== undefined ? JSON.stringify(init.body) : undefined
	});
	const text = await res.text();
	let data: unknown = null;
	try {
		data = text ? JSON.parse(text) : null;
	} catch {
		data = { message: text };
	}
	if (!res.ok) {
		const d = (data ?? {}) as { message?: string; issues?: ApiIssue[]; code?: string };
		throw new ApiError(res.status, d.message ?? res.statusText, d.issues ?? [], d.code);
	}
	return data as T;
}

export function relativeTime(iso: string): string {
	const then = new Date(iso).getTime();
	if (!Number.isFinite(then)) return '';
	const s = Math.max(0, Math.round((Date.now() - then) / 1000));
	if (s < 60) return `${s}s`;
	const m = Math.round(s / 60);
	if (m < 60) return `${m}m`;
	const h = Math.round(m / 60);
	if (h < 48) return `${h}h`;
	return `${Math.round(h / 24)}d`;
}

export function fmt(n: number | null | undefined): string {
	return n == null ? '—' : n.toLocaleString('en-US');
}
