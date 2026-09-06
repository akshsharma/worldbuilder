import { json, type RequestHandler } from '@sveltejs/kit';
import { handle, readJson } from '$lib/server/api';
import { generateAndSaveMap, listMaps } from '$lib/server/services/maps';
import type { MapScale } from '$lib/domain/types';

export const GET: RequestHandler = handle(({ db, worldId, event }) => {
	const scale = event.url.searchParams.get('scale') as MapScale | null;
	return listMaps(db, worldId, scale ?? undefined);
});

/** Generate (procedurally, no LLM) and persist a map. Body: { scale, seed?, params?, townId?, buildingId?, mapAreaId?, mapId? } */
export const POST: RequestHandler = handle(async ({ db, worldId, event }) =>
	json(await generateAndSaveMap(db, worldId, await readJson(event)), { status: 201 })
);
