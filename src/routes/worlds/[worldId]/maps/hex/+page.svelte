<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import { beforeNavigate } from '$app/navigation';
	import { api } from '$lib/api';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Panel from '$lib/components/ui/Panel.svelte';
	import HexMap from '$lib/components/maps/HexMap.svelte';
	import { mapEditor, resetMapEditor } from '$lib/stores/mapEditor.svelte';
	import { randomSeed } from '$lib/domain/maps/rng';
	import type { HexMapData, HexTile } from '$lib/domain/maps/schemas';

	let { data } = $props();
	const base = $derived(`/worlds/${data.world.id}`);
	const apiBase = $derived(`/api/worlds/${data.world.id}/maps`);
	let mapData = $state<HexMapData | null>(null);
	let selected = $state<HexTile | null>(null);
	let busy = $state('');
	let err = $state('');
	let newScale = $state<'world' | 'continent' | 'region'>('world');
	let areaName = $state('');
	let areaKingdom = $state('');

	$effect(() => {
		const m = data.map;
		mapData = m ? structuredClone(m.mapData as HexMapData) : null;
		selected = null;
		const p = (m?.generationParams ?? {}) as Record<string, number | string | boolean>;
		resetMapEditor({
			tool: 'select',
			seed: m?.seed ?? 0,
			params: {
				seaLevel: Number(p.seaLevel ?? 0.34),
				mountainRatio: Number(p.mountainRatio ?? 0.18),
				riverCount: Number(p.riverCount ?? 8),
				width: Number(p.width ?? 40),
				height: Number(p.height ?? 30)
			},
			onReroll: () => regenerate(randomSeed()),
			onSave: save,
			onParamsChange: () => (mapEditor.info = 'params changed — reroll or regenerate to apply')
		});
	});
	beforeNavigate((nav) => {
		if (mapEditor.dirty && !confirm('Unsaved map edits will be lost. Leave anyway?')) nav.cancel();
	});

	function markDirty() {
		mapEditor.dirty = true;
	}
	async function save() {
		if (!data.map || !mapData) return;
		busy = 'save';
		err = '';
		try {
			await api(`${apiBase}/${data.map.id}`, { method: 'PUT', body: { mapData } });
			mapEditor.dirty = false;
			mapEditor.info = 'saved';
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		} finally {
			busy = '';
		}
	}
	async function regenerate(seed: number) {
		if (!data.map) return;
		if (mapEditor.dirty && !confirm('Regenerating discards unsaved edits. Continue?')) return;
		busy = 'gen';
		err = '';
		try {
			const params = {
				...(data.map.generationParams as Record<string, unknown>),
				...mapEditor.params
			};
			await api(apiBase, {
				method: 'POST',
				body: {
					scale: data.map.scale,
					mapId: data.map.id,
					seed,
					params,
					mapAreaId: data.map.mapAreaId
				}
			});
			mapEditor.dirty = false;
			await invalidateAll();
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		} finally {
			busy = '';
		}
	}
	async function createMap() {
		busy = 'gen';
		err = '';
		try {
			let mapAreaId: number | null = null;
			if (newScale !== 'world') {
				const area = await api<{ id: number }>(`/api/worlds/${data.world.id}/map-areas`, {
					method: 'POST',
					body: {
						name: areaName || `${newScale} ${data.areas.length + 1}`,
						scale: newScale,
						kingdomId: areaKingdom ? Number(areaKingdom) : null,
						parentAreaId: data.map?.mapAreaId ?? null
					}
				});
				mapAreaId = area.id;
			}
			const params: Record<string, unknown> = { ...mapEditor.params };
			// Drill-in: reuse the selected parent's coastline around the selected tile (or its center).
			if (newScale !== 'world' && data.map && mapData) {
				const w = Math.max(6, Math.round(mapData.width / 3));
				const h = Math.max(6, Math.round(mapData.height / 3));
				const col = selected
					? selected.q + Math.floor(selected.r / 2)
					: Math.floor(mapData.width / 2);
				const row = selected ? selected.r : Math.floor(mapData.height / 2);
				params.parent = {
					mapId: data.map.id,
					q0: Math.max(0, Math.min(mapData.width - w, col - Math.floor(w / 2))),
					r0: Math.max(0, Math.min(mapData.height - h, row - Math.floor(h / 2))),
					width: w,
					height: h
				};
			}
			const m = await api<{ id: number }>(apiBase, {
				method: 'POST',
				body: { scale: newScale, seed: randomSeed(), params, mapAreaId }
			});
			areaName = '';
			await goto(`${base}/maps/hex?map=${m.id}`, { invalidateAll: true });
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		} finally {
			busy = '';
		}
	}
	const childScale = $derived(
		data.map?.scale === 'world' ? 'continent' : data.map?.scale === 'continent' ? 'region' : null
	);
	const parentWindow = $derived(
		(
			data.map?.generationParams as {
				parent?: { q0: number; r0: number; width: number; height: number };
			} | null
		)?.parent
	);
</script>

<PageHeader
	title={data.map
		? data.map.scale === 'world'
			? 'World map'
			: `${data.crumbs.at(-1)?.label ?? data.map.scale} map`
		: 'World / region maps'}
	sub={data.map
		? `${data.map.scale} · ${(data.map.mapData as HexMapData).width}×${(data.map.mapData as HexMapData).height} hexes · seed ${data.map.seed}`
		: 'No hex maps yet. Generate a world map, then drill into continents and regions.'}
>
	{#if data.crumbs.length}
		<nav class="mono flex items-center gap-[6px] text-[11px]">
			{#each data.crumbs as c, i (c.id)}
				<a
					href="{base}/maps/hex?map={c.id}"
					class="no-underline"
					class:text-text-primary={i === data.crumbs.length - 1}
					class:text-text-muted={i !== data.crumbs.length - 1}
					>{c.scale === 'world' ? 'world' : c.label}</a
				>
				{#if i < data.crumbs.length - 1}<span class="text-text-faint">→</span>{/if}
			{/each}
		</nav>
	{/if}
	{#if data.map}
		<button
			type="button"
			class="btn"
			disabled={busy !== ''}
			onclick={() => regenerate(randomSeed())}>Reroll seed</button
		>
		<button
			type="button"
			class="btn btn-teal"
			disabled={!mapEditor.dirty || busy !== ''}
			onclick={save}>{busy === 'save' ? 'Saving…' : 'Save map_data'}</button
		>
	{/if}
</PageHeader>

{#if err}<p class="text-[12px]" style="color: var(--color-danger)">{err}</p>{/if}

{#if data.map && mapData}
	<HexMap
		bind:data={mapData}
		bind:selected
		tool={mapEditor.tool}
		paintBiome={mapEditor.paintBiome}
		onchange={markDirty}
	/>
{/if}

<div class="grid grid-cols-[1fr_1fr] gap-5 max-[1100px]:grid-cols-1">
	<Panel eyebrow="Maps at this scale group">
		<div class="flex flex-wrap gap-[6px]">
			{#each data.maps as m (m.id)}
				<a
					href="{base}/maps/hex?map={m.id}"
					class="chip no-underline hover:brightness-110"
					class:chip-teal={data.map?.id === m.id}>{m.scale} · {m.label}</a
				>
			{/each}
			{#if data.maps.length === 0}<span class="text-[12px] text-text-dim">none yet</span>{/if}
		</div>
		{#if parentWindow}<p class="mono text-[10.5px] text-text-dim">
				refines parent window q0 {parentWindow.q0} · r0 {parentWindow.r0} · {parentWindow.width}×{parentWindow.height}
			</p>{/if}
		{#if selected}<p class="mono text-[10.5px] text-text-dim">
				selected q {selected.q} · r {selected.r} · {selected.biome}
			</p>{/if}
	</Panel>
	<Panel
		eyebrow={data.map
			? `Generate · ${childScale ? `drill into a ${childScale}` : 'new map'}`
			: 'Generate a world map'}
	>
		<div class="flex flex-wrap items-end gap-[8px]">
			<label class="flex flex-col gap-1"
				><span class="text-[11.5px] font-medium">Scale</span>
				<select class="field-input" bind:value={newScale}>
					<option value="world">world</option>
					{#if childScale === 'continent' || !data.map}<option value="continent"
							>continent (inside this world map)</option
						>{/if}
					{#if childScale === 'region'}<option value="region">region (inside this continent)</option
						>{/if}
				</select>
			</label>
			{#if newScale !== 'world'}
				<label class="flex flex-col gap-1"
					><span class="text-[11.5px] font-medium">Area name</span><input
						class="field-input"
						bind:value={areaName}
						placeholder="e.g. Northern Reach"
					/></label
				>
				{#if newScale === 'region'}
					<label class="flex flex-col gap-1"
						><span class="text-[11.5px] font-medium">Kingdom</span><select
							class="field-input"
							bind:value={areaKingdom}
							><option value="">— none —</option>{#each data.kingdoms as k (k.id)}<option
									value={String(k.id)}>{k.name}</option
								>{/each}</select
						></label
					>
				{/if}
			{/if}
			<button
				type="button"
				class="btn btn-teal"
				disabled={busy !== '' || (newScale !== 'world' && !data.map)}
				onclick={createMap}>{busy === 'gen' ? 'Generating…' : `Generate ${newScale}`}</button
			>
		</div>
		<p class="text-[11px] text-text-dim">
			{newScale === 'world'
				? 'A fresh world: radial falloff so land sits in ocean. Sliders in the sidebar apply.'
				: `Reuses the parent's elevation and coastline around the selected tile (or the center) as the base, then adds finer detail. Not regenerated from scratch.`}
		</p>
	</Panel>
</div>
