/**
 * Building generator — BSP room subdivision (spec §7.3).
 * Recursively split a rectangle until pieces are below a minimum size; each leaf
 * is a room; a door is carved at the midpoint of each shared wall between
 * adjacent rooms (only along the tree's split lines, so no door duplicates).
 */
import { createRng, type Rng } from './rng';
import {
	buildingParamsSchema,
	ROOM_TYPES,
	type BuildingMapData,
	type BuildingParams,
	type Door,
	type Room,
	type RoomType
} from './schemas';

type Node = {
	x: number;
	y: number;
	w: number;
	h: number;
	left?: Node;
	right?: Node;
	room?: Room;
};

function split(rng: Rng, node: Node, depth: number, minSize: number, maxDepth: number): void {
	if (depth >= maxDepth) return;
	const canV = node.w >= minSize * 2;
	const canH = node.h >= minSize * 2;
	if (!canV && !canH) return;
	// Early stop for already-small rooms so the layout isn't uniformly diced.
	if (depth > 0 && node.w * node.h < minSize * minSize * 3 && rng.next() < 0.35) return;
	const vertical =
		canV && canH
			? node.w > node.h * 1.25
				? true
				: node.h > node.w * 1.25
					? false
					: rng.next() < 0.5
			: canV;
	if (vertical) {
		const cut = rng.int(minSize, node.w - minSize);
		node.left = { x: node.x, y: node.y, w: cut, h: node.h };
		node.right = { x: node.x + cut, y: node.y, w: node.w - cut, h: node.h };
	} else {
		const cut = rng.int(minSize, node.h - minSize);
		node.left = { x: node.x, y: node.y, w: node.w, h: cut };
		node.right = { x: node.x, y: node.y + cut, w: node.w, h: node.h - cut };
	}
	split(rng, node.left, depth + 1, minSize, maxDepth);
	split(rng, node.right, depth + 1, minSize, maxDepth);
}

function leaves(node: Node, out: Node[] = []): Node[] {
	if (node.left && node.right) {
		leaves(node.left, out);
		leaves(node.right, out);
	} else out.push(node);
	return out;
}

/** Shared wall between two axis-aligned rooms, or null if they don't touch along an edge. */
export function sharedWall(
	a: Room,
	b: Room
): { orientation: 'vertical' | 'horizontal'; x: number; y: number } | null {
	// vertical wall: a's right edge == b's left edge (or vice versa), overlapping in y
	if (a.x + a.w === b.x || b.x + b.w === a.x) {
		const y0 = Math.max(a.y, b.y);
		const y1 = Math.min(a.y + a.h, b.y + b.h);
		if (y1 - y0 >= 1)
			return { orientation: 'vertical', x: a.x + a.w === b.x ? b.x : a.x, y: (y0 + y1) / 2 };
	}
	if (a.y + a.h === b.y || b.y + b.h === a.y) {
		const x0 = Math.max(a.x, b.x);
		const x1 = Math.min(a.x + a.w, b.x + b.w);
		if (x1 - x0 >= 1)
			return { orientation: 'horizontal', x: (x0 + x1) / 2, y: a.y + a.h === b.y ? b.y : a.y };
	}
	return null;
}

function assignRoomTypes(rng: Rng, rooms: Room[]): void {
	const byArea = [...rooms].sort((a, b) => b.w * b.h - a.w * a.h);
	if (byArea[0]) byArea[0].roomType = 'hall';
	const pool: RoomType[] = ['kitchen', 'store', 'cellar', 'bedroom', 'workshop', 'shrine', 'vault'];
	byArea.slice(1).forEach((r, i) => {
		r.roomType = i < pool.length ? pool[i] : rng.pick(['bedroom', 'store'] as const);
	});
}

export function generateBuildingMap(
	seed: number,
	rawParams: Partial<BuildingParams> = {}
): BuildingMapData {
	const params = buildingParamsSchema.parse(rawParams);
	const rng = createRng(seed);
	const root: Node = { x: 0, y: 0, w: params.width, h: params.height };
	split(rng, root, 0, params.minRoomSize, params.maxDepth);
	const rooms: Room[] = leaves(root).map((n, i) => ({
		id: `room${i + 1}`,
		x: n.x,
		y: n.y,
		w: n.w,
		h: n.h,
		roomType: 'store'
	}));
	assignRoomTypes(rng, rooms);
	const doors = connectRooms(rooms);
	return { width: params.width, height: params.height, rooms, doors };
}

/**
 * Doors: build the adjacency graph over shared walls, keep a spanning tree so
 * every room is reachable, then add a few extra doors for loops.
 */
export function connectRooms(rooms: Room[], extraRatio = 0.25): Door[] {
	const doors: Door[] = [];
	const adj: Array<{ a: number; b: number; wall: NonNullable<ReturnType<typeof sharedWall>> }> = [];
	for (let i = 0; i < rooms.length; i++) {
		for (let j = i + 1; j < rooms.length; j++) {
			const wall = sharedWall(rooms[i], rooms[j]);
			if (wall) adj.push({ a: i, b: j, wall });
		}
	}
	const parent = rooms.map((_, i) => i);
	const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
	// Deterministic order: sort by wall length desc so big rooms connect first.
	adj.sort((p, q) => q.a - p.a || q.b - p.b);
	let extras = Math.round(adj.length * extraRatio);
	for (const e of adj) {
		const ra = find(e.a);
		const rb = find(e.b);
		const isTree = ra !== rb;
		if (isTree) parent[ra] = rb;
		else if (extras <= 0) continue;
		else extras--;
		doors.push({
			id: `d${doors.length + 1}`,
			roomA: rooms[e.a].id,
			roomB: rooms[e.b].id,
			x: e.wall.x,
			y: e.wall.y,
			orientation: e.wall.orientation
		});
	}
	return doors;
}

export { ROOM_TYPES };
