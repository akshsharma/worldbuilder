/**
 * World / continent / region generator — hex grid + layered simplex noise (spec §7.3).
 * Pointy-top axial coordinates (q, r). Deterministic for a given seed.
 */
import { createNoise2D } from 'simplex-noise';
import { createRng } from './rng';
import {
	hexParamsSchema,
	type Biome,
	type HexMapData,
	type HexParams,
	type HexTile,
	type SettlementPin
} from './schemas';

export const HEX_DIRS: ReadonlyArray<readonly [number, number]> = [
	[1, 0],
	[1, -1],
	[0, -1],
	[-1, 0],
	[-1, 1],
	[0, 1]
];

export function tileKey(q: number, r: number): string {
	return `${q},${r}`;
}

/** Fractional Brownian motion over a 2D noise function. */
function fbm(noise: (x: number, y: number) => number, x: number, y: number, octaves = 5): number {
	let sum = 0;
	let amp = 1;
	let freq = 1;
	let norm = 0;
	for (let i = 0; i < octaves; i++) {
		sum += noise(x * freq, y * freq) * amp;
		norm += amp;
		amp *= 0.5;
		freq *= 2.1;
	}
	return (sum / norm + 1) / 2; // → [0,1]
}

/**
 * Whittaker-style lookup: elevation × moisture → biome.
 * seaLevel / mountain threshold come from params so sliders reshape the map.
 */
export function classifyBiome(
	elevation: number,
	moisture: number,
	seaLevel: number,
	mountainLine: number
): Biome {
	if (elevation < seaLevel - 0.06) return 'ocean';
	if (elevation < seaLevel) return 'shallow';
	if (elevation >= mountainLine) return 'mountain';
	if (elevation >= mountainLine - 0.1 && moisture < 0.45) return 'tundra';
	if (moisture < 0.25) return 'desert';
	if (moisture > 0.78 && elevation < seaLevel + 0.12) return 'swamp';
	if (moisture > 0.52) return 'forest';
	return 'plains';
}

export type ParentSampler = (u: number, v: number) => { elevation: number; moisture: number };

/**
 * Build a bilinear sampler over a parent map's tiles so a child map can reuse
 * the parent's coastline/elevation as its low-frequency base (cross-scale consistency).
 * (u, v) are normalized [0,1] positions inside the clip window.
 */
export function makeParentSampler(
	parent: HexMapData,
	clip: NonNullable<HexParams['parent']>
): ParentSampler {
	const lookup = new Map<string, HexTile>();
	for (const t of parent.tiles) lookup.set(tileKey(t.q, t.r), t);
	const get = (q: number, r: number) => {
		const cq = Math.min(parent.width - 1, Math.max(0, q));
		const cr = Math.min(parent.height - 1, Math.max(0, r));
		// parent tiles use offset-shifted axial coords: q_ax = col - floor(row/2)
		return lookup.get(tileKey(cq - Math.floor(cr / 2), cr));
	};
	return (u, v) => {
		const fx = clip.q0 + u * (clip.width - 1);
		const fy = clip.r0 + v * (clip.height - 1);
		const x0 = Math.floor(fx);
		const y0 = Math.floor(fy);
		const tx = fx - x0;
		const ty = fy - y0;
		const s = (q: number, r: number) => get(q, r) ?? { elevation: 0, moisture: 0.5 };
		const a = s(x0, y0);
		const b = s(x0 + 1, y0);
		const c = s(x0, y0 + 1);
		const d = s(x0 + 1, y0 + 1);
		const lerp = (p: number, q: number, t: number) => p + (q - p) * t;
		return {
			elevation: lerp(lerp(a.elevation, b.elevation, tx), lerp(c.elevation, d.elevation, tx), ty),
			moisture: lerp(lerp(a.moisture, b.moisture, tx), lerp(c.moisture, d.moisture, tx), ty)
		};
	};
}

export function generateHexMap(
	seed: number,
	rawParams: Partial<HexParams> = {},
	parentSampler?: ParentSampler,
	settlements: Array<{ townId: number | null; label: string }> = []
): HexMapData {
	const params = hexParamsSchema.parse(rawParams);
	const rng = createRng(seed);
	const elevNoise = createNoise2D(rng.next);
	const moistNoise = createNoise2D(rng.next);
	const { width, height, seaLevel } = params;
	const scale = 1 / Math.max(width, height);

	const tiles: HexTile[] = [];
	const elevations: number[] = [];
	for (let row = 0; row < height; row++) {
		for (let col = 0; col < width; col++) {
			const u = col / (width - 1);
			const v = row / (height - 1);
			let elevation = fbm(elevNoise, col * scale * 2.2, row * scale * 2.2);
			let moisture = fbm(moistNoise, col * scale * 1.6 + 100, row * scale * 1.6 + 100, 4);

			if (parentSampler) {
				// Parent supplies the coarse shape; local noise adds detail (±0.12).
				const p = parentSampler(u, v);
				elevation = p.elevation * 0.8 + (elevation - 0.5) * 0.24 + 0.1;
				moisture = p.moisture * 0.7 + moisture * 0.3;
			} else {
				// Radial falloff so world maps read as landmass surrounded by ocean.
				const dx = u * 2 - 1;
				const dy = v * 2 - 1;
				const dist = Math.sqrt(dx * dx + dy * dy);
				elevation = elevation * (1 - Math.pow(Math.max(0, dist - 0.15), 1.6) * 0.9);
			}
			elevation = Math.min(1, Math.max(0, elevation));
			moisture = Math.min(1, Math.max(0, moisture));
			elevations.push(elevation);
			tiles.push({
				q: col - Math.floor(row / 2),
				r: row,
				elevation,
				moisture,
				biome: 'plains',
				hasRiver: false
			});
		}
	}

	// Mountain line = elevation quantile such that ~mountainRatio of *land* is mountain.
	const land = elevations.filter((e) => e >= seaLevel).sort((a, b) => a - b);
	const mountainLine =
		land.length > 0
			? land[Math.min(land.length - 1, Math.floor(land.length * (1 - params.mountainRatio)))]
			: 1;
	for (const t of tiles) t.biome = classifyBiome(t.elevation, t.moisture, seaLevel, mountainLine);

	// Rivers: downhill flow from high land tiles to the sea or a local minimum.
	const byKey = new Map<string, HexTile>();
	for (const t of tiles) byKey.set(tileKey(t.q, t.r), t);
	const highLand = tiles
		.filter(
			(t) => t.elevation >= mountainLine - 0.15 && t.biome !== 'ocean' && t.biome !== 'shallow'
		)
		.sort((a, b) => b.elevation - a.elevation);
	const rivers: Array<Array<[number, number]>> = [];
	const sources = rng.shuffle(highLand.slice(0, Math.max(params.riverCount * 4, 1)));
	for (const src of sources) {
		if (rivers.length >= params.riverCount) break;
		if (src.hasRiver) continue;
		const path: Array<[number, number]> = [];
		let cur: HexTile | undefined = src;
		const seen = new Set<string>();
		while (cur && !seen.has(tileKey(cur.q, cur.r))) {
			seen.add(tileKey(cur.q, cur.r));
			path.push([cur.q, cur.r]);
			if (cur.biome === 'ocean' || cur.biome === 'shallow') break;
			if (cur.hasRiver && cur !== src) break; // merged into an existing river
			let best: HexTile | undefined;
			for (const [dq, dr] of HEX_DIRS) {
				const n = byKey.get(tileKey(cur.q + dq, cur.r + dr));
				if (n && (!best || n.elevation < best.elevation)) best = n;
			}
			if (!best || best.elevation >= cur.elevation) break; // local minimum → lake
			cur = best;
		}
		if (path.length >= 4) {
			for (const [q, r] of path) {
				const t = byKey.get(tileKey(q, r));
				if (t && t.biome !== 'ocean' && t.biome !== 'shallow') t.hasRiver = true;
			}
			rivers.push(path);
		}
	}

	// Settlement pins: prefer river-adjacent plains/forest, spread apart.
	const pins: SettlementPin[] = [];
	if (settlements.length > 0) {
		const candidates = rng.shuffle(
			tiles.filter(
				(t) => (t.biome === 'plains' || t.biome === 'forest') && t.elevation < mountainLine - 0.05
			)
		);
		const scored = candidates
			.map((t) => ({ t, score: (t.hasRiver ? 2 : 0) + (t.moisture > 0.4 ? 1 : 0) + rng.next() }))
			.sort((a, b) => b.score - a.score);
		const minGap = Math.max(2, Math.floor(Math.min(width, height) / (settlements.length + 1)));
		for (const s of settlements) {
			const spot = scored.find(
				({ t }) =>
					!pins.some(
						(p) =>
							Math.abs(p.q - t.q) + Math.abs(p.r - t.r) + Math.abs(p.q + p.r - t.q - t.r) <
							minGap * 2
					)
			);
			if (!spot) break;
			pins.push({ q: spot.t.q, r: spot.t.r, townId: s.townId, label: s.label });
		}
	}

	return { gridType: 'hex', width, height, tiles, rivers, settlements: pins };
}

/** Pixel center of a pointy-top hex in axial coords. */
export function hexToPixel(q: number, r: number, size: number): { x: number; y: number } {
	return {
		x: size * Math.sqrt(3) * (q + r / 2),
		y: size * 1.5 * r
	};
}

export function hexCorners(cx: number, cy: number, size: number): string {
	const pts: string[] = [];
	for (let i = 0; i < 6; i++) {
		const angle = (Math.PI / 180) * (60 * i - 30);
		pts.push(
			`${(cx + size * Math.cos(angle)).toFixed(2)},${(cy + size * Math.sin(angle)).toFixed(2)}`
		);
	}
	return pts.join(' ');
}

export const BIOME_COLORS: Record<Biome, string> = {
	ocean: '#16233d',
	shallow: '#1d3255',
	plains: '#3e4c30',
	forest: '#294032',
	mountain: '#4a4a53',
	desert: '#5b5238',
	tundra: '#4c5760',
	swamp: '#31402e'
};
