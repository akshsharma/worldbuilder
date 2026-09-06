<script lang="ts">
	import { PLOT_COLORS, PLOT_SIZES, isJunction } from '$lib/domain/maps/town';
	import type { TownMapData, TownPlot } from '$lib/domain/maps/schemas';

	let {
		data = $bindable(),
		tool = 'select',
		selectedId = $bindable<string | null>(null),
		onchange
	}: {
		data: TownMapData;
		tool?: string;
		selectedId?: string | null;
		onchange?: () => void;
	} = $props();

	let svgEl: SVGSVGElement | undefined = $state();
	let dragging = $state<string | null>(null);
	let roadFrom = $state<string | null>(null);
	let hint = $state('');

	const byId = $derived(new Map(data.plots.map((p) => [p.id, p])));
	const selected = $derived(selectedId ? (byId.get(selectedId) ?? null) : null);

	function toSvg(e: PointerEvent | MouseEvent): { x: number; y: number } {
		if (!svgEl) return { x: 0, y: 0 };
		const pt = svgEl.createSVGPoint();
		pt.x = e.clientX;
		pt.y = e.clientY;
		const m = svgEl.getScreenCTM();
		if (!m) return { x: 0, y: 0 };
		const p = pt.matrixTransform(m.inverse());
		return { x: p.x, y: p.y };
	}
	function nextId(prefix: string) {
		let n = 1;
		const ids = new Set([...data.plots.map((p) => p.id), ...data.roads.map((r) => r.id)]);
		while (ids.has(`${prefix}${n}`)) n++;
		return `${prefix}${n}`;
	}
	function plotDown(p: TownPlot, e: PointerEvent) {
		if (e.altKey || tool === 'erase') return removePlot(p.id);
		if (tool === 'add-road') {
			if (!roadFrom) {
				roadFrom = p.id;
				hint = `road from ${p.id} — click another plot`;
			} else if (roadFrom !== p.id) {
				data.roads = [
					...data.roads,
					{ id: nextId('r'), from: roadFrom, to: p.id, roadType: 'street' }
				];
				roadFrom = null;
				hint = '';
				onchange?.();
			}
			return;
		}
		selectedId = p.id;
		if (tool === 'select') {
			dragging = p.id;
			(e.currentTarget as Element).setPointerCapture?.(e.pointerId);
		}
	}
	function move(e: PointerEvent) {
		if (!dragging) return;
		const { x, y } = toSvg(e);
		const i = data.plots.findIndex((p) => p.id === dragging);
		if (i < 0) return;
		data.plots[i] = {
			...data.plots[i],
			x: Math.round(Math.max(8, Math.min(data.width - 8, x))),
			y: Math.round(Math.max(8, Math.min(data.height - 8, y)))
		};
		onchange?.();
	}
	function up() {
		dragging = null;
	}
	function canvasClick(e: MouseEvent) {
		if (tool !== 'add-plot') {
			if (e.target === svgEl) selectedId = null;
			return;
		}
		const { x, y } = toSvg(e);
		const id = nextId('p');
		data.plots = [
			...data.plots,
			{ id, x: Math.round(x), y: Math.round(y), buildingType: 'residence', buildingId: null }
		];
		selectedId = id;
		onchange?.();
	}
	function removePlot(id: string) {
		data.plots = data.plots.filter((p) => p.id !== id);
		data.roads = data.roads.filter((r) => r.from !== id && r.to !== id);
		if (selectedId === id) selectedId = null;
		onchange?.();
	}
	function roadClick(id: string, e: MouseEvent) {
		if (e.altKey || tool === 'erase') {
			data.roads = data.roads.filter((r) => r.id !== id);
			onchange?.();
		}
	}
	const roadStyle = (t: string) =>
		t === 'main'
			? { w: 7, c: 'rgba(233,235,244,.30)' }
			: t === 'lane'
				? { w: 1.5, c: 'rgba(233,235,244,.12)' }
				: { w: 2.5, c: 'rgba(233,235,244,.16)' };
	const riverPath = $derived(
		data.river.length ? 'M ' + data.river.map(([x, y]) => `${x} ${y}`).join(' L ') : ''
	);
</script>

<div
	class="relative rounded-[var(--radius-base)] border border-border p-[12px]"
	style="background: var(--color-map-canvas)"
>
	<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions a11y_no_noninteractive_element_interactions -->
	<svg
		bind:this={svgEl}
		viewBox="0 0 {data.width} {data.height}"
		width="100%"
		style="display:block; background: var(--color-map-bg); border-radius: 8px; max-height: 70vh; cursor: {tool ===
		'add-plot'
			? 'copy'
			: 'default'}"
		onpointermove={move}
		onpointerup={up}
		onpointerleave={up}
		onclick={canvasClick}
		role="presentation"
		aria-label="Town map"
	>
		{#if riverPath}<path
				d={riverPath}
				fill="none"
				stroke="rgba(111,178,216,.5)"
				stroke-width="14"
				stroke-linecap="round"
				stroke-linejoin="round"
				pointer-events="none"
			/>{/if}
		{#each data.roads as r (r.id)}
			{@const a = byId.get(r.from)}
			{@const b = byId.get(r.to)}
			{#if a && b}
				{@const st = roadStyle(r.roadType)}
				<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions a11y_no_noninteractive_element_interactions -->
				<line
					role="button"
					tabindex="-1"
					x1={a.x}
					y1={a.y}
					x2={b.x}
					y2={b.y}
					stroke={st.c}
					stroke-width={st.w}
					stroke-linecap="round"
					style="cursor: pointer"
					onclick={(e) => {
						e.stopPropagation();
						roadClick(r.id, e);
					}}
				/>
			{/if}
		{/each}
		{#each data.plots as p (p.id)}
			{#if !isJunction(p)}
				{@const s = PLOT_SIZES[p.buildingType]}
				<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions a11y_no_noninteractive_element_interactions -->
				<g
					role="button"
					tabindex="-1"
					onpointerdown={(e) => {
						e.stopPropagation();
						plotDown(p, e);
					}}
					onclick={(e) => e.stopPropagation()}
					style="cursor: {tool === 'select' ? 'grab' : 'pointer'}"
				>
					<rect
						x={p.x - s.w / 2}
						y={p.y - s.h / 2}
						width={s.w}
						height={s.h}
						rx="2"
						fill={PLOT_COLORS[p.buildingType]}
						stroke="rgba(0,0,0,.35)"
						stroke-width="1"
					/>
					{#if selectedId === p.id}
						<rect
							x={p.x - s.w / 2 - 3}
							y={p.y - s.h / 2 - 3}
							width={s.w + 6}
							height={s.h + 6}
							fill="none"
							stroke="#fff"
							stroke-width="1"
							stroke-dasharray="4 3"
						/>
						{#each [[-1, -1], [1, -1], [1, 1], [-1, 1]] as [dx, dy], i (i)}
							<rect
								x={p.x + (dx * (s.w + 6)) / 2 - 2.5}
								y={p.y + (dy * (s.h + 6)) / 2 - 2.5}
								width="5"
								height="5"
								fill="#fff"
							/>
						{/each}
					{/if}
				</g>
			{:else}
				<circle cx={p.x} cy={p.y} r="1.5" fill="rgba(233,235,244,.2)" pointer-events="none" />
			{/if}
		{/each}
		{#if roadFrom}
			{@const a = byId.get(roadFrom)}
			{#if a}<circle
					cx={a.x}
					cy={a.y}
					r="10"
					fill="none"
					stroke="var(--color-accent-2)"
					stroke-width="1.5"
					pointer-events="none"
				/>{/if}
		{/if}
	</svg>
	<div class="absolute bottom-[20px] left-[20px] flex gap-[6px]">
		<span class="overlay mono rounded-full px-[10px] py-[4px] text-[10.5px]"
			>{hint ||
				(tool === 'select'
					? 'drag plot to move'
					: tool === 'add-plot'
						? 'click empty ground to add a plot'
						: tool === 'add-road'
							? 'click two plots to connect them'
							: 'click a plot or road to delete')}</span
		>
		<span class="overlay mono rounded-full px-[10px] py-[4px] text-[10.5px]"
			>alt-click road to delete</span
		>
	</div>
</div>
