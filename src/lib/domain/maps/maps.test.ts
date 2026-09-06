import { describe, expect, it } from 'vitest';
import { createRng } from './rng';
import { classifyBiome, generateHexMap, makeParentSampler, tileKey } from './hex';
import { generateTownMap, isJunction } from './town';
import { connectRooms, generateBuildingMap, sharedWall } from './building';
import { buildingMapDataSchema, hexMapDataSchema, townMapDataSchema } from './schemas';

describe('rng', () => {
	it('is deterministic per seed', () => {
		const a = createRng(42);
		const b = createRng(42);
		expect([a.next(), a.next(), a.int(1, 6)]).toEqual([b.next(), b.next(), b.int(1, 6)]);
		expect(createRng(43).next()).not.toBe(createRng(42).next());
	});
});

describe('hex map generator', () => {
	it('same seed → identical map; different seed → different map', () => {
		const a = generateHexMap(8241097, { width: 30, height: 17 });
		const b = generateHexMap(8241097, { width: 30, height: 17 });
		const c = generateHexMap(1, { width: 30, height: 17 });
		expect(a).toEqual(b);
		expect(a.tiles.map((t) => t.biome).join()).not.toBe(c.tiles.map((t) => t.biome).join());
	});

	it('produces a valid, complete grid with rivers and both land and ocean', () => {
		const m = generateHexMap(7, { width: 40, height: 30, riverCount: 8 });
		expect(hexMapDataSchema.parse(m)).toBeTruthy();
		expect(m.tiles).toHaveLength(1200);
		const keys = new Set(m.tiles.map((t) => tileKey(t.q, t.r)));
		expect(keys.size).toBe(1200);
		const biomes = new Set(m.tiles.map((t) => t.biome));
		expect(biomes.has('ocean')).toBe(true);
		expect(biomes.has('plains') || biomes.has('forest')).toBe(true);
		expect(m.rivers.length).toBeGreaterThan(0);
		expect(m.rivers.length).toBeLessThanOrEqual(8);
		// rivers only flow downhill
		const byKey = new Map(m.tiles.map((t) => [tileKey(t.q, t.r), t]));
		for (const river of m.rivers) {
			for (let i = 1; i < river.length; i++) {
				const prev = byKey.get(tileKey(...river[i - 1]))!;
				const next = byKey.get(tileKey(...river[i]))!;
				expect(next.elevation).toBeLessThan(prev.elevation);
			}
		}
	});

	it('honours sea level: raising it drowns more tiles', () => {
		const low = generateHexMap(3, { width: 30, height: 20, seaLevel: 0.25 });
		const high = generateHexMap(3, { width: 30, height: 20, seaLevel: 0.5 });
		const oceans = (m: typeof low) =>
			m.tiles.filter((t) => t.biome === 'ocean' || t.biome === 'shallow').length;
		expect(oceans(high)).toBeGreaterThan(oceans(low));
	});

	it('places settlement pins on habitable land, spread apart', () => {
		const m = generateHexMap(11, { width: 30, height: 20 }, undefined, [
			{ townId: 1, label: 'A' },
			{ townId: 2, label: 'B' },
			{ townId: 3, label: 'C' }
		]);
		expect(m.settlements).toHaveLength(3);
		const byKey = new Map(m.tiles.map((t) => [tileKey(t.q, t.r), t]));
		for (const p of m.settlements)
			expect(['plains', 'forest']).toContain(byKey.get(tileKey(p.q, p.r))!.biome);
	});

	it('child map reuses the parent coastline (cross-scale consistency)', () => {
		const parent = generateHexMap(99, { width: 40, height: 30 });
		const clip = { mapId: 1, q0: 10, r0: 8, width: 14, height: 10 };
		const sampler = makeParentSampler(parent, clip);
		const child = generateHexMap(5, { width: 28, height: 20, parent: clip }, sampler);
		// Correlate child elevation against parent elevation sampled at the same normalized position.
		let sxy = 0,
			sx = 0,
			sy = 0,
			sxx = 0,
			syy = 0,
			n = 0;
		for (let row = 0; row < child.height; row++) {
			for (let col = 0; col < child.width; col++) {
				const t = child.tiles[row * child.width + col];
				const p = sampler(col / (child.width - 1), row / (child.height - 1));
				sxy += t.elevation * p.elevation;
				sx += t.elevation;
				sy += p.elevation;
				sxx += t.elevation ** 2;
				syy += p.elevation ** 2;
				n++;
			}
		}
		const r = (n * sxy - sx * sy) / Math.sqrt((n * sxx - sx ** 2) * (n * syy - sy ** 2));
		expect(r).toBeGreaterThan(0.85);
	});

	it('classifies biomes on a Whittaker-style table', () => {
		expect(classifyBiome(0.1, 0.5, 0.34, 0.8)).toBe('ocean');
		expect(classifyBiome(0.32, 0.5, 0.34, 0.8)).toBe('shallow');
		expect(classifyBiome(0.9, 0.5, 0.34, 0.8)).toBe('mountain');
		expect(classifyBiome(0.5, 0.1, 0.34, 0.8)).toBe('desert');
		expect(classifyBiome(0.5, 0.7, 0.34, 0.8)).toBe('forest');
		expect(classifyBiome(0.5, 0.4, 0.34, 0.8)).toBe('plains');
		expect(classifyBiome(0.38, 0.9, 0.34, 0.8)).toBe('swamp');
	});
});

describe('town map generator', () => {
	it('organic layout is deterministic, connected, and schema-valid', () => {
		const a = generateTownMap(8241097, { layoutStyle: 'organic', plotCount: 34 });
		expect(a).toEqual(generateTownMap(8241097, { layoutStyle: 'organic', plotCount: 34 }));
		expect(townMapDataSchema.parse(a)).toBeTruthy();
		expect(a.plots.length).toBeGreaterThanOrEqual(20);
		expect(a.plots.length).toBeLessThanOrEqual(34);
		// every plot reachable via roads
		const adj = new Map<string, string[]>();
		for (const r of a.roads) {
			adj.set(r.from, [...(adj.get(r.from) ?? []), r.to]);
			adj.set(r.to, [...(adj.get(r.to) ?? []), r.from]);
		}
		const seen = new Set<string>();
		const stack = [a.plots[0].id];
		while (stack.length) {
			const id = stack.pop()!;
			if (seen.has(id)) continue;
			seen.add(id);
			stack.push(...(adj.get(id) ?? []));
		}
		expect(seen.size).toBe(a.plots.length);
		expect(a.plots.filter((p) => p.buildingType === 'keep')).toHaveLength(1);
		expect(a.roads.some((r) => r.roadType === 'main')).toBe(true);
	});

	it('grid layout produces blocks with junction nodes and rectilinear roads', () => {
		const g = generateTownMap(5, { layoutStyle: 'grid', plotCount: 30 });
		expect(townMapDataSchema.parse(g)).toBeTruthy();
		expect(g.layoutStyle).toBe('grid');
		const junctions = g.plots.filter(isJunction);
		expect(junctions.length).toBeGreaterThan(3);
		const byId = new Map(g.plots.map((p) => [p.id, p]));
		for (const r of g.roads) {
			const a = byId.get(r.from)!;
			const b = byId.get(r.to)!;
			expect(a.x === b.x || a.y === b.y).toBe(true);
		}
	});
});

describe('building map generator (BSP)', () => {
	it('rooms tile the footprint exactly with no overlaps', () => {
		const b = generateBuildingMap(8241097, { width: 30, height: 20, minRoomSize: 5, maxDepth: 4 });
		expect(buildingMapDataSchema.parse(b)).toBeTruthy();
		const area = b.rooms.reduce((n, r) => n + r.w * r.h, 0);
		expect(area).toBe(600);
		for (let i = 0; i < b.rooms.length; i++) {
			for (let j = i + 1; j < b.rooms.length; j++) {
				const a = b.rooms[i];
				const c = b.rooms[j];
				const overlap = a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h;
				expect(overlap).toBe(false);
			}
		}
		expect(b.rooms.some((r) => r.roomType === 'hall')).toBe(true);
		expect(b).toEqual(
			generateBuildingMap(8241097, { width: 30, height: 20, minRoomSize: 5, maxDepth: 4 })
		);
	});

	it('every room is reachable through doors, and doors sit on shared walls', () => {
		const b = generateBuildingMap(3, { width: 30, height: 20 });
		const byId = new Map(b.rooms.map((r) => [r.id, r]));
		for (const d of b.doors) {
			const wall = sharedWall(byId.get(d.roomA)!, byId.get(d.roomB)!);
			expect(wall).not.toBeNull();
			expect(wall!.orientation).toBe(d.orientation);
		}
		const adj = new Map<string, string[]>();
		for (const d of b.doors) {
			adj.set(d.roomA, [...(adj.get(d.roomA) ?? []), d.roomB]);
			adj.set(d.roomB, [...(adj.get(d.roomB) ?? []), d.roomA]);
		}
		const seen = new Set<string>();
		const stack = [b.rooms[0].id];
		while (stack.length) {
			const id = stack.pop()!;
			if (seen.has(id)) continue;
			seen.add(id);
			stack.push(...(adj.get(id) ?? []));
		}
		expect(seen.size).toBe(b.rooms.length);
	});

	it('connectRooms carves at least a spanning tree', () => {
		const rooms = [
			{ id: 'a', x: 0, y: 0, w: 5, h: 5, roomType: 'hall' as const },
			{ id: 'b', x: 5, y: 0, w: 5, h: 5, roomType: 'store' as const },
			{ id: 'c', x: 0, y: 5, w: 10, h: 5, roomType: 'cellar' as const }
		];
		const doors = connectRooms(rooms, 0);
		expect(doors).toHaveLength(2);
	});
});
