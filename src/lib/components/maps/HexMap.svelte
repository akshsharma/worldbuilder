<script lang="ts">
	import { hexToPixel, hexCorners, tileKey, HEX_DIRS, BIOME_COLORS } from '$lib/domain/maps/hex';
	import { BIOMES, type Biome, type HexMapData, type HexTile } from '$lib/domain/maps/schemas';
	import HexTileC from './HexTile.svelte';

	let {
		data = $bindable(),
		tool = 'select',
		paintBiome = 'forest',
		selected = $bindable<HexTile | null>(null),
		onchange,
		width = 980
	}: {
		data: HexMapData;
		tool?: string;
		paintBiome?: string;
		selected?: HexTile | null;
		onchange?: () => void;
		width?: number;
	} = $props();

	const size = $derived(Math.min(19, (width - 20) / (Math.sqrt(3) * (data.width + 0.5))));
	const px = (q: number, r: number) => hexToPixel(q, r, size);
	const svgW = $derived(Math.sqrt(3) * size * (data.width + 0.5) + 10);
	const svgH = $derived(1.5 * size * (data.height - 1) + 2 * size + 10);
	const offX = $derived((size * Math.sqrt(3)) / 2 + 5);
	const offY = $derived(size + 5);
	let hovered = $state<HexTile | null>(null);
	let measureFrom = $state<HexTile | null>(null);

	const index = $derived.by(() => {
		const m = new Map<string, number>();
		data.tiles.forEach((t, i) => m.set(tileKey(t.q, t.r), i));
		return m;
	});
	function hexDistance(a: HexTile, b: HexTile) {
		return Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
	}
	function mutate(t: HexTile, patch: Partial<HexTile>) {
		const i = index.get(tileKey(t.q, t.r));
		if (i === undefined) return;
		data.tiles[i] = { ...data.tiles[i], ...patch };
		onchange?.();
	}
	function traceRiver(from: HexTile) {
		// Downhill walk from the clicked tile until ocean or a local minimum.
		const path: Array<[number, number]> = [];
		const seen = new Set<string>();
		let cur: HexTile | undefined = from;
		while (cur && !seen.has(tileKey(cur.q, cur.r))) {
			seen.add(tileKey(cur.q, cur.r));
			path.push([cur.q, cur.r]);
			if (cur.biome === 'ocean' || cur.biome === 'shallow') break;
			let best: HexTile | undefined;
			for (const [dq, dr] of HEX_DIRS) {
				const i = index.get(tileKey(cur.q + dq, cur.r + dr));
				const n = i === undefined ? undefined : data.tiles[i];
				if (n && (!best || n.elevation < best.elevation)) best = n;
			}
			if (!best || best.elevation >= cur.elevation) break;
			cur = best;
		}
		if (path.length < 2) return;
		for (const [q, r] of path) {
			const i = index.get(tileKey(q, r))!;
			if (data.tiles[i].biome !== 'ocean' && data.tiles[i].biome !== 'shallow')
				data.tiles[i].hasRiver = true;
		}
		data.rivers = [...data.rivers, path];
		onchange?.();
	}
	function eraseAt(t: HexTile) {
		const k = tileKey(t.q, t.r);
		data.rivers = data.rivers.filter((r) => !r.some(([q, rr]) => tileKey(q, rr) === k));
		data.settlements = data.settlements.filter((s) => tileKey(s.q, s.r) !== k);
		mutate(t, { hasRiver: false });
	}
	function click(t: HexTile, e: MouseEvent) {
		if (e.altKey) return eraseAt(t);
		switch (tool) {
			case 'paint':
				mutate(t, { biome: paintBiome as Biome });
				selected = t;
				break;
			case 'river':
				traceRiver(t);
				break;
			case 'erase':
				eraseAt(t);
				break;
			case 'settlement': {
				const label = prompt('Settlement label', 'New settlement');
				if (!label) return;
				data.settlements = [...data.settlements, { q: t.q, r: t.r, townId: null, label }];
				onchange?.();
				break;
			}
			case 'measure':
				if (!measureFrom) measureFrom = t;
				else {
					selected = t;
					measureFrom = null;
				}
				break;
			default:
				selected = selected && selected.q === t.q && selected.r === t.r ? null : t;
		}
	}
	const inspectorTile = $derived(hovered ?? selected);
	const measureText = $derived(
		measureFrom && hovered
			? `${hexDistance(measureFrom, hovered)} hexes from ${measureFrom.q},${measureFrom.r}`
			: ''
	);
</script>

<div
	class="relative rounded-[var(--radius-base)] border border-border p-[14px]"
	style="background: var(--color-map-canvas)"
>
	<svg
		viewBox="0 0 {svgW} {svgH}"
		width="100%"
		style="display:block; max-height: 70vh"
		role="img"
		aria-label="Hex map"
	>
		<g transform="translate({offX},{offY})">
			{#each data.tiles as t (tileKey(t.q, t.r))}
				{@const c = px(t.q, t.r)}
				<HexTileC
					tile={t}
					points={hexCorners(c.x, c.y, size)}
					selected={selected?.q === t.q && selected?.r === t.r}
					onhover={(h) => (hovered = h)}
					onclick={click}
				/>
			{/each}
			{#each data.rivers as river, i (i)}
				<polyline
					points={river
						.map(([q, r]) => {
							const p = px(q, r);
							return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
						})
						.join(' ')}
					fill="none"
					stroke="#6fb2d8"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					opacity="0.75"
					pointer-events="none"
				/>
			{/each}
			{#each data.settlements as s, i (i)}
				{@const p = px(s.q, s.r)}
				<g pointer-events="none">
					<circle cx={p.x} cy={p.y} r="4.5" fill="#fff" stroke="#0a0b11" stroke-width="1.5" />
					<text
						x={p.x + 7}
						y={p.y + 4}
						font-family="IBM Plex Mono, monospace"
						font-size="11"
						font-weight="500"
						fill="#e9ebf4"
						stroke="rgba(10,11,17,.85)"
						stroke-width="3"
						paint-order="stroke">{s.label}</text
					>
				</g>
			{/each}
			{#if measureFrom && hovered}
				{@const a = px(measureFrom.q, measureFrom.r)}
				{@const b = px(hovered.q, hovered.r)}
				<line
					x1={a.x}
					y1={a.y}
					x2={b.x}
					y2={b.y}
					stroke="#e9ebf4"
					stroke-dasharray="4 3"
					stroke-width="1.5"
					pointer-events="none"
				/>
			{/if}
		</g>
	</svg>

	<div
		class="overlay absolute top-[22px] right-[22px] flex flex-col gap-[5px] rounded-[10px] p-[10px]"
	>
		{#each BIOMES as b (b)}
			<div class="mono flex items-center gap-[7px] text-[10.5px]">
				<span class="h-[10px] w-[10px] rounded-[3px]" style="background: {BIOME_COLORS[b]}"
				></span>{b}
			</div>
		{/each}
	</div>

	<div
		class="overlay mono absolute bottom-[22px] left-[22px] flex items-center gap-[10px] rounded-full px-[12px] py-[6px] text-[10.5px]"
	>
		{#if inspectorTile}
			<span
				>{hovered ? 'hovered' : 'selected'} tile · q {inspectorTile.q} · r {inspectorTile.r} · {inspectorTile.biome}
				· elev .{Math.round(inspectorTile.elevation * 100)
					.toString()
					.padStart(2, '0')} · moist .{Math.round(inspectorTile.moisture * 100)
					.toString()
					.padStart(2, '0')}{inspectorTile.hasRiver ? ' · river' : ''}</span
			>
			<span style="color: var(--color-accent)"
				>{measureText ||
					(tool === 'paint'
						? `click to paint ${paintBiome}`
						: tool === 'river'
							? 'click to trace a river downhill'
							: tool === 'select'
								? 'click to select · alt-click to erase'
								: `tool: ${tool}`)}</span
			>
		{:else}
			<span class="text-text-dim">hover a tile</span>
		{/if}
	</div>
</div>
