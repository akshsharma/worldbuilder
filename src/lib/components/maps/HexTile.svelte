<!-- One hex tile. Its own component so hover/click editing is plain reactivity, not hit-testing. -->
<script lang="ts">
	import { BIOME_COLORS } from '$lib/domain/maps/hex';
	import type { HexTile } from '$lib/domain/maps/schemas';
	let {
		tile,
		points,
		selected = false,
		onhover,
		onclick
	}: {
		tile: HexTile;
		points: string;
		selected?: boolean;
		onhover: (t: HexTile | null) => void;
		onclick: (t: HexTile, e: MouseEvent) => void;
	} = $props();
</script>

<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions a11y_no_noninteractive_element_interactions -->
<polygon
	role="button"
	tabindex="-1"
	{points}
	fill={BIOME_COLORS[tile.biome]}
	fill-opacity={0.72 + tile.elevation * 0.28}
	stroke={selected ? '#e9ebf4' : 'rgba(255,255,255,.05)'}
	stroke-width={selected ? 2 : 0.6}
	style="cursor: crosshair"
	onmouseenter={() => onhover(tile)}
	onmouseleave={() => onhover(null)}
	onclick={(e) => onclick(tile, e)}
/>
