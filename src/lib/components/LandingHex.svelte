<!-- Decorative hero map: the real hex generator with a fixed seed, so what visitors see is what the app makes. -->
<script lang="ts">
	import {
		generateHexMap,
		hexToPixel,
		hexCorners,
		BIOME_COLORS,
		tileKey
	} from '$lib/domain/maps/hex';
	const map = generateHexMap(
		8241097,
		{ width: 34, height: 20, seaLevel: 0.36, mountainRatio: 0.16, riverCount: 6 },
		undefined,
		[
			{ townId: null, label: 'Harrowgate' },
			{ townId: null, label: 'Saltmere' }
		]
	);
	const size = 14;
	const px = (q: number, r: number) => hexToPixel(q, r, size);
	const w = Math.sqrt(3) * size * (map.width + 0.5) + 8;
	const h = 1.5 * size * (map.height - 1) + 2 * size + 8;
</script>

<svg
	viewBox="0 0 {w} {h}"
	width="100%"
	role="img"
	aria-label="Procedurally generated world map"
	style="display:block"
>
	<g transform="translate({(size * Math.sqrt(3)) / 2 + 4},{size + 4})">
		{#each map.tiles as t (tileKey(t.q, t.r))}
			{@const c = px(t.q, t.r)}
			<polygon
				points={hexCorners(c.x, c.y, size)}
				fill={BIOME_COLORS[t.biome]}
				fill-opacity={0.72 + t.elevation * 0.28}
				stroke="rgba(255,255,255,.05)"
				stroke-width="0.6"
			/>
		{/each}
		{#each map.rivers as river, i (i)}
			<polyline
				points={river
					.map(([q, r]) => {
						const p = px(q, r);
						return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
					})
					.join(' ')}
				fill="none"
				stroke="#6fb2d8"
				stroke-width="1.6"
				stroke-linecap="round"
				stroke-linejoin="round"
				opacity="0.75"
			/>
		{/each}
		{#each map.settlements as s, i (i)}
			{@const p = px(s.q, s.r)}
			<circle cx={p.x} cy={p.y} r="3.5" fill="#fff" stroke="#0a0b11" stroke-width="1.2" />
			<text
				x={p.x + 6}
				y={p.y + 3.5}
				font-family="IBM Plex Mono, monospace"
				font-size="9"
				font-weight="500"
				fill="#e9ebf4"
				stroke="rgba(10,11,17,.85)"
				stroke-width="2.5"
				paint-order="stroke">{s.label}</text
			>
		{/each}
	</g>
</svg>
