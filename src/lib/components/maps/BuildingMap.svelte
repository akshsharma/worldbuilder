<script lang="ts">
	import { sharedWall } from '$lib/domain/maps/building';
	import type { BuildingMapData, Room } from '$lib/domain/maps/schemas';

	let {
		data = $bindable(),
		tool = 'select',
		selectedId = $bindable<string | null>(null),
		onchange
	}: {
		data: BuildingMapData;
		tool?: string;
		selectedId?: string | null;
		onchange?: () => void;
	} = $props();

	const cell = 24;
	const pad = 16;
	let svgEl: SVGSVGElement | undefined = $state();
	let resizing = $state<{ id: string; edge: 'e' | 's' } | null>(null);
	let hint = $state('');

	function toGrid(e: PointerEvent | MouseEvent): { x: number; y: number } {
		if (!svgEl) return { x: 0, y: 0 };
		const pt = svgEl.createSVGPoint();
		pt.x = e.clientX;
		pt.y = e.clientY;
		const m = svgEl.getScreenCTM();
		if (!m) return { x: 0, y: 0 };
		const p = pt.matrixTransform(m.inverse());
		return { x: (p.x - pad) / cell, y: (p.y - pad) / cell };
	}
	function roomClick(r: Room, e: MouseEvent) {
		e.stopPropagation();
		if (tool === 'add-door') {
			// Find the neighbor across the wall nearest to the click, and put a door there.
			const g = toGrid(e);
			const cand = data.rooms
				.filter((o) => o.id !== r.id)
				.map((o) => ({ o, wall: sharedWall(r, o) }))
				.filter((c) => c.wall);
			if (cand.length === 0) return (hint = 'no adjacent room');
			const best = cand.sort(
				(a, b) =>
					Math.hypot(a.wall!.x - g.x, a.wall!.y - g.y) -
					Math.hypot(b.wall!.x - g.x, b.wall!.y - g.y)
			)[0];
			const w = best.wall!;
			// Place the door at the click position projected onto the wall.
			const x =
				w.orientation === 'vertical'
					? w.x
					: Math.max(
							Math.max(r.x, best.o.x) + 0.5,
							Math.min(Math.min(r.x + r.w, best.o.x + best.o.w) - 0.5, g.x)
						);
			const y =
				w.orientation === 'horizontal'
					? w.y
					: Math.max(
							Math.max(r.y, best.o.y) + 0.5,
							Math.min(Math.min(r.y + r.h, best.o.y + best.o.h) - 0.5, g.y)
						);
			let n = 1;
			while (data.doors.some((d) => d.id === `d${n}`)) n++;
			data.doors = [
				...data.doors,
				{ id: `d${n}`, roomA: r.id, roomB: best.o.id, x, y, orientation: w.orientation }
			];
			hint = '';
			onchange?.();
			return;
		}
		selectedId = r.id;
	}
	function doorClick(id: string, e: MouseEvent) {
		e.stopPropagation();
		if (tool === 'erase' || e.altKey) {
			data.doors = data.doors.filter((d) => d.id !== id);
			onchange?.();
		}
	}
	function startResize(r: Room, edge: 'e' | 's', e: PointerEvent) {
		e.stopPropagation();
		resizing = { id: r.id, edge };
		(e.currentTarget as Element).setPointerCapture?.(e.pointerId);
	}
	function move(e: PointerEvent) {
		if (!resizing) return;
		const g = toGrid(e);
		const i = data.rooms.findIndex((r) => r.id === resizing!.id);
		if (i < 0) return;
		const r = data.rooms[i];
		if (resizing.edge === 'e')
			data.rooms[i] = { ...r, w: Math.max(2, Math.min(data.width - r.x, Math.round(g.x - r.x))) };
		else
			data.rooms[i] = { ...r, h: Math.max(2, Math.min(data.height - r.y, Math.round(g.y - r.y))) };
		// Doors on a wall that moved away are dropped.
		data.doors = data.doors.filter((d) => {
			const a = data.rooms.find((x) => x.id === d.roomA);
			const b = data.rooms.find((x) => x.id === d.roomB);
			return a && b && sharedWall(a, b);
		});
		onchange?.();
	}
	const W = $derived(data.width * cell + pad * 2);
	const H = $derived(data.height * cell + pad * 2);
</script>

<div
	class="relative rounded-[var(--radius-base)] border border-border p-[16px]"
	style="background: var(--color-map-canvas)"
>
	<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions a11y_no_noninteractive_element_interactions -->
	<svg
		bind:this={svgEl}
		viewBox="0 0 {W} {H}"
		width="100%"
		style="display:block; background: var(--color-map-plate); border-radius: 4px; max-height: 70vh"
		onpointermove={move}
		onpointerup={() => (resizing = null)}
		onpointerleave={() => (resizing = null)}
		onclick={() => (selectedId = null)}
		role="presentation"
		aria-label="Building map"
	>
		<g transform="translate({pad},{pad})">
			{#each data.rooms as r (r.id)}
				{@const sel = selectedId === r.id}
				<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions a11y_no_noninteractive_element_interactions -->
				<g role="button" tabindex="-1" onclick={(e) => roomClick(r, e)} style="cursor: pointer">
					<rect
						x={r.x * cell + 3}
						y={r.y * cell + 3}
						width={r.w * cell - 6}
						height={r.h * cell - 6}
						fill={sel ? 'rgba(139,123,255,.20)' : 'rgba(233,235,244,.055)'}
						stroke={sel ? '#8b7bff' : 'rgba(233,235,244,.28)'}
						stroke-width={sel ? 2.4 : 1.6}
					/>
					<text
						x={r.x * cell + 10}
						y={r.y * cell + 20}
						font-family="IBM Plex Mono, monospace"
						font-size="12"
						fill="#e9ebf4"
						pointer-events="none">{r.roomType}</text
					>
					<text
						x={r.x * cell + 10}
						y={r.y * cell + 33}
						font-family="IBM Plex Mono, monospace"
						font-size="10"
						fill="rgba(233,235,244,.5)"
						pointer-events="none">{r.w}×{r.h}</text
					>
					{#if sel && tool === 'select'}
						<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions a11y_no_noninteractive_element_interactions -->
						<rect
							role="button"
							tabindex="-1"
							x={(r.x + r.w) * cell - 6}
							y={(r.y + r.h / 2) * cell - 8}
							width="6"
							height="16"
							fill="#fff"
							style="cursor: ew-resize"
							onpointerdown={(e) => startResize(r, 'e', e)}
						/>
						<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions a11y_no_noninteractive_element_interactions -->
						<rect
							role="button"
							tabindex="-1"
							x={(r.x + r.w / 2) * cell - 8}
							y={(r.y + r.h) * cell - 6}
							width="16"
							height="6"
							fill="#fff"
							style="cursor: ns-resize"
							onpointerdown={(e) => startResize(r, 's', e)}
						/>
					{/if}
				</g>
			{/each}
			{#each data.doors as d (d.id)}
				<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions a11y_no_noninteractive_element_interactions -->
				<rect
					role="button"
					tabindex="-1"
					x={d.x * cell - (d.orientation === 'vertical' ? 3 : 11)}
					y={d.y * cell - (d.orientation === 'vertical' ? 11 : 3)}
					width={d.orientation === 'vertical' ? 6 : 22}
					height={d.orientation === 'vertical' ? 22 : 6}
					rx="2"
					fill="#0f1118"
					stroke="#4fd1c5"
					stroke-width="1.6"
					style="cursor: pointer"
					onclick={(e) => doorClick(d.id, e)}
				/>
			{/each}
		</g>
	</svg>
	<div
		class="overlay mono absolute bottom-[24px] left-[24px] rounded-full px-[10px] py-[4px] text-[10.5px]"
	>
		{hint ||
			(tool === 'select'
				? 'click a room · drag the white handles to resize'
				: tool === 'add-door'
					? 'click a room near a shared wall to add a door'
					: 'click a door to delete')}
	</div>
</div>
