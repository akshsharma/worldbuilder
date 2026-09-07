import { json, type RequestHandler } from '@sveltejs/kit';
import { getDb } from '$lib/server/db';
import { searchSrdCreatures, srdCatalogStats } from '$lib/server/services/srd';
import { requireUser, toResponse } from '$lib/server/api';

/** GET /api/srd/creatures?q=&cr=&crMin=&crMax=&type=&version=&limit= */
export const GET: RequestHandler = async (event) => {
	try {
		requireUser(event);
		const { url } = event;
		const db = await getDb();
		const p = url.searchParams;
		const num = (k: string) => (p.get(k) ? Number(p.get(k)) : undefined);
		const version = p.get('version');
		if (p.get('stats') === '1') return json(await srdCatalogStats(db));
		return json(
			await searchSrdCreatures(db, {
				q: p.get('q') ?? undefined,
				cr: p.get('cr') ?? undefined,
				crMin: num('crMin'),
				crMax: num('crMax'),
				type: p.get('type') ?? undefined,
				version: version === '5.1' || version === '5.2' ? version : undefined,
				limit: num('limit')
			})
		);
	} catch (e) {
		return toResponse(e);
	}
};
