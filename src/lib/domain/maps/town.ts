/**
 * Town generator — plot + road graph (spec §7.3).
 *  organic: Poisson-disc plot centers, roads along Delaunay/Voronoi structure
 *  grid:    recursive rectangular subdivision, roads on the grid lines
 */
import { Delaunay } from 'd3-delaunay';
import { createRng, type Rng } from './rng';
import {
	townParamsSchema,
	PLOT_TYPES,
	type PlotType,
	type TownMapData,
	type TownParams,
	type TownPlot,
	type TownRoad
} from './schemas';

export const PLOT_COLORS: Record<PlotType, string> = {
	residence: '#5b6272',
	shop: '#7a6a45',
	temple: '#7a5f86',
	tavern: '#8b7bff',
	keep: '#4fd1c5',
	market: '#8a7d3a',
	guild: '#6a6a9a'
};

export const PLOT_SIZES: Record<PlotType, { w: number; h: number }> = {
	residence: { w: 15, h: 13 },
	shop: { w: 15, h: 13 },
	temple: { w: 20, h: 13 },
	tavern: { w: 17, h: 14 },
	keep: { w: 26, h: 20 },
	market: { w: 22, h: 16 },
	guild: { w: 18, h: 14 }
};

/** Bridson's Poisson-disc sampling in a rectangle. */
export function poissonDisc(
	rng: Rng,
	width: number,
	height: number,
	radius: number,
	target: number
): Array<[number, number]> {
	const k = 30;
	const cell = radius / Math.SQRT2;
	const gw = Math.ceil(width / cell);
	const gh = Math.ceil(height / cell);
	const grid: Array<number | undefined> = new Array(gw * gh).fill(undefined);
	const points: Array<[number, number]> = [];
	const active: number[] = [];
	const margin = 24;
	const add = (x: number, y: number) => {
		const idx = points.length;
		points.push([x, y]);
		grid[Math.floor(y / cell) * gw + Math.floor(x / cell)] = idx;
		active.push(idx);
	};
	add(width / 2 + (rng.next() - 0.5) * 40, height / 2 + (rng.next() - 0.5) * 40);
	while (active.length && points.length < target) {
		const ai = Math.floor(rng.next() * active.length);
		const [px, py] = points[active[ai]];
		let found = false;
		for (let i = 0; i < k; i++) {
			const ang = rng.next() * Math.PI * 2;
			const dist = radius * (1 + rng.next());
			const x = px + Math.cos(ang) * dist;
			const y = py + Math.sin(ang) * dist;
			if (x < margin || y < margin || x >= width - margin || y >= height - margin) continue;
			const gx = Math.floor(x / cell);
			const gy = Math.floor(y / cell);
			let ok = true;
			for (let yy = Math.max(0, gy - 2); yy <= Math.min(gh - 1, gy + 2) && ok; yy++) {
				for (let xx = Math.max(0, gx - 2); xx <= Math.min(gw - 1, gx + 2); xx++) {
					const other = grid[yy * gw + xx];
					if (other !== undefined) {
						const [ox, oy] = points[other];
						if ((ox - x) ** 2 + (oy - y) ** 2 < radius * radius) {
							ok = false;
							break;
						}
					}
				}
			}
			if (ok) {
				add(x, y);
				found = true;
				break;
			}
		}
		if (!found) active.splice(ai, 1);
	}
	return points;
}

function assignTypes(
	rng: Rng,
	count: number,
	width: number,
	height: number,
	pts: Array<[number, number]>
): PlotType[] {
	// One keep near the center, a temple, a tavern or two, a market, the rest residences/shops.
	const cx = width / 2;
	const cy = height / 2;
	const order = pts
		.map((p, i) => ({ i, d: (p[0] - cx) ** 2 + (p[1] - cy) ** 2 }))
		.sort((a, b) => a.d - b.d)
		.map((o) => o.i);
	const types: PlotType[] = new Array(count).fill('residence');
	const specials: PlotType[] = ['keep', 'market', 'temple', 'tavern', 'guild'];
	if (count > 12) specials.push('tavern');
	specials.forEach((t, k) => {
		if (order[k] !== undefined) types[order[k]] = t;
	});
	for (let i = 0; i < count; i++) {
		if (types[i] === 'residence' && rng.next() < 0.28) types[i] = 'shop';
	}
	return types;
}

/** Kruskal MST on weighted edges, returns kept edge index list. */
function mst(n: number, edges: Array<{ a: number; b: number; w: number }>): Set<number> {
	const parent = Array.from({ length: n }, (_, i) => i);
	const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
	const kept = new Set<number>();
	edges
		.map((e, i) => ({ e, i }))
		.sort((p, q) => p.e.w - q.e.w)
		.forEach(({ e, i }) => {
			const ra = find(e.a);
			const rb = find(e.b);
			if (ra !== rb) {
				parent[ra] = rb;
				kept.add(i);
			}
		});
	return kept;
}

function organic(rng: Rng, params: TownParams): TownMapData {
	const { width, height, plotCount } = params;
	const radius = Math.sqrt((width * height) / plotCount) * 0.78;
	let pts = poissonDisc(rng, width, height, radius, plotCount);
	if (pts.length > plotCount) pts = pts.slice(0, plotCount);
	const types = assignTypes(rng, pts.length, width, height, pts);
	const plots: TownPlot[] = pts.map(([x, y], i) => ({
		id: `p${i + 1}`,
		x: Math.round(x),
		y: Math.round(y),
		buildingType: types[i],
		buildingId: null
	}));

	// Delaunay triangulation over plot centers; its edges are the road candidates.
	const delaunay = Delaunay.from(pts);
	const edgeSet = new Map<string, { a: number; b: number; w: number }>();
	for (let t = 0; t < delaunay.triangles.length; t += 3) {
		const tri = [delaunay.triangles[t], delaunay.triangles[t + 1], delaunay.triangles[t + 2]];
		for (let k = 0; k < 3; k++) {
			const a = tri[k];
			const b = tri[(k + 1) % 3];
			const key = a < b ? `${a}-${b}` : `${b}-${a}`;
			if (!edgeSet.has(key)) {
				const w = Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]);
				edgeSet.set(key, { a: Math.min(a, b), b: Math.max(a, b), w });
			}
		}
	}
	const edges = [...edgeSet.values()];
	// Keep the MST (guarantees connectivity) plus ~35% of the shorter remaining edges for loops.
	const kept = mst(pts.length, edges);
	const roads: TownRoad[] = [];
	const maxLen = radius * 1.9;
	edges.forEach((e, i) => {
		if (kept.has(i) || (e.w < maxLen && rng.next() < 0.35)) {
			roads.push({
				id: `r${roads.length + 1}`,
				from: plots[e.a].id,
				to: plots[e.b].id,
				roadType: 'street'
			});
		}
	});
	// Main road: longest shortest-ish chain through the keep — approximate with the
	// edges touching the keep and its highest-degree neighbors.
	const keepIdx = types.indexOf('keep');
	const degree = new Map<string, number>();
	for (const r of roads) {
		degree.set(r.from, (degree.get(r.from) ?? 0) + 1);
		degree.set(r.to, (degree.get(r.to) ?? 0) + 1);
	}
	if (keepIdx >= 0) {
		const keepId = plots[keepIdx].id;
		for (const r of roads) {
			if (r.from === keepId || r.to === keepId) r.roadType = 'main';
		}
		const hubs = [...degree.entries()]
			.sort((a, b) => b[1] - a[1])
			.slice(0, 3)
			.map((h) => h[0]);
		for (const r of roads) {
			if (hubs.includes(r.from) && hubs.includes(r.to)) r.roadType = 'main';
		}
	}
	const river = params.hasRiver ? riverSpline(rng, width, height) : [];
	return { layoutStyle: 'organic', width, height, plots, roads, river };
}

type Rect = { x: number; y: number; w: number; h: number };

function grid(rng: Rng, params: TownParams): TownMapData {
	const { width, height, plotCount } = params;
	const margin = 30;
	const blocks: Rect[] = [];
	const target = Math.max(4, Math.round(plotCount / 3));
	const queue: Rect[] = [{ x: margin, y: margin, w: width - margin * 2, h: height - margin * 2 }];
	while (queue.length && blocks.length + queue.length < target) {
		queue.sort((a, b) => b.w * b.h - a.w * a.h);
		const r = queue.shift()!;
		const gap = 14;
		if (r.w < 90 && r.h < 90) {
			blocks.push(r);
			continue;
		}
		const splitVertical = r.w > r.h ? true : r.h > r.w ? false : rng.next() < 0.5;
		const frac = 0.35 + rng.next() * 0.3;
		if (splitVertical) {
			const w1 = Math.round(r.w * frac);
			queue.push({ x: r.x, y: r.y, w: w1 - gap / 2, h: r.h });
			queue.push({ x: r.x + w1 + gap / 2, y: r.y, w: r.w - w1 - gap / 2, h: r.h });
		} else {
			const h1 = Math.round(r.h * frac);
			queue.push({ x: r.x, y: r.y, w: r.w, h: h1 - gap / 2 });
			queue.push({ x: r.x, y: r.y + h1 + gap / 2, w: r.w, h: r.h - h1 - gap / 2 });
		}
	}
	blocks.push(...queue);

	// Plots line the inside of each block; roads run along block edges (their corners are nodes).
	const plots: TownPlot[] = [];
	const nodeIndex = new Map<string, string>();
	const roads: TownRoad[] = [];
	const nodeAt = (x: number, y: number): string => {
		const key = `${Math.round(x)},${Math.round(y)}`;
		let id = nodeIndex.get(key);
		if (!id) {
			id = `n${nodeIndex.size + 1}`;
			nodeIndex.set(key, id);
			plots.push({
				id,
				x: Math.round(x),
				y: Math.round(y),
				buildingType: 'residence',
				buildingId: null
			});
			// Nodes are road junctions; mark them by buildingType later.
		}
		return id;
	};
	const junctionIds = new Set<string>();
	for (const b of blocks) {
		const corners = [
			nodeAt(b.x, b.y),
			nodeAt(b.x + b.w, b.y),
			nodeAt(b.x + b.w, b.y + b.h),
			nodeAt(b.x, b.y + b.h)
		];
		corners.forEach((c) => junctionIds.add(c));
		for (let k = 0; k < 4; k++) {
			const from = corners[k];
			const to = corners[(k + 1) % 4];
			const key = from < to ? `${from}|${to}` : `${to}|${from}`;
			if (!roads.some((r) => (r.from < r.to ? `${r.from}|${r.to}` : `${r.to}|${r.from}`) === key)) {
				roads.push({ id: `r${roads.length + 1}`, from, to, roadType: 'street' });
			}
		}
	}
	// Junction "plots" are zero-footprint road nodes; real plots sit inside blocks.
	const junctionPlots = plots.filter((p) => junctionIds.has(p.id));
	const realPlots: TownPlot[] = [];
	let n = 0;
	for (const b of blocks) {
		const cols = Math.max(1, Math.floor(b.w / 34));
		const rows = Math.max(1, Math.floor(b.h / 30));
		for (let r = 0; r < rows && realPlots.length < plotCount; r++) {
			for (let c = 0; c < cols && realPlots.length < plotCount; c++) {
				if (rows > 2 && cols > 2 && r > 0 && r < rows - 1 && c > 0 && c < cols - 1) continue; // hollow block interiors
				realPlots.push({
					id: `p${++n}`,
					x: Math.round(b.x + (c + 0.5) * (b.w / cols)),
					y: Math.round(b.y + (r + 0.5) * (b.h / rows)),
					buildingType: 'residence',
					buildingId: null
				});
			}
		}
	}
	const types = assignTypes(
		rng,
		realPlots.length,
		width,
		height,
		realPlots.map((p) => [p.x, p.y])
	);
	realPlots.forEach((p, i) => (p.buildingType = types[i]));
	// Main road = the widest block edges (outermost rectangle).
	const xs = blocks.map((b) => b.x);
	const minX = Math.min(...xs);
	for (const r of roads) {
		const a = junctionPlots.find((p) => p.id === r.from)!;
		const b2 = junctionPlots.find((p) => p.id === r.to)!;
		if ((a.x === minX && b2.x === minX) || (a.y === margin && b2.y === margin)) r.roadType = 'main';
	}
	const river = params.hasRiver ? riverSpline(rng, width, height) : [];
	return {
		layoutStyle: 'grid',
		width,
		height,
		plots: [
			...realPlots,
			...junctionPlots.map((j) => ({
				...j,
				buildingType: 'residence' as PlotType,
				buildingId: null
			}))
		].map((p) =>
			junctionIds.has(p.id) ? { ...p, buildingType: 'residence' as PlotType, buildingId: -1 } : p
		),
		roads,
		river
	};
}

function riverSpline(rng: Rng, width: number, height: number): Array<[number, number]> {
	const pts: Array<[number, number]> = [];
	const steps = 7;
	let y = height * (0.55 + rng.next() * 0.3);
	for (let i = 0; i <= steps; i++) {
		pts.push([Math.round((width / steps) * i), Math.round(y)]);
		y += (rng.next() - 0.5) * height * 0.18;
		y = Math.min(height - 20, Math.max(height * 0.35, y));
	}
	return pts;
}

export function generateTownMap(seed: number, rawParams: Partial<TownParams> = {}): TownMapData {
	const params = townParamsSchema.parse(rawParams);
	const rng = createRng(seed);
	return params.layoutStyle === 'grid' ? grid(rng, params) : organic(rng, params);
}

/** Junction nodes (grid layout) are stored as plots with buildingId -1 so roads can reference them. */
export function isJunction(p: TownPlot): boolean {
	return p.buildingId === -1;
}

export { PLOT_TYPES };
