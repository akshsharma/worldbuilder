<script lang="ts">
	import { goto, invalidateAll, beforeNavigate } from '$app/navigation';
	import { api } from '$lib/api';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Panel from '$lib/components/ui/Panel.svelte';
	import TownMap from '$lib/components/maps/TownMap.svelte';
	import { mapEditor, resetMapEditor } from '$lib/stores/mapEditor.svelte';
	import { randomSeed } from '$lib/domain/maps/rng';
	import { PLOT_COLORS, PLOT_TYPES, isJunction } from '$lib/domain/maps/town';
	import type { TownMapData, PlotType } from '$lib/domain/maps/schemas';

	let { data } = $props();
	const base = $derived(`/worlds/${data.world.id}`);
	const apiBase = $derived(`/api/worlds/${data.world.id}/maps`);
	let mapData = $state<TownMapData | null>(null);
	let selectedId = $state<string | null>(null);
	let busy = $state('');
	let err = $state('');
	let newTown = $state('');

	$effect(() => {
		const m = data.map;
		mapData = m ? structuredClone(m.mapData as TownMapData) : null;
		selectedId = null;
		const p = (m?.generationParams ?? {}) as Record<string, number | string | boolean>;
		resetMapEditor({
			tool: 'select',
			seed: m?.seed ?? 0,
			params: {
				plotCount: Number(p.plotCount ?? 34),
				layoutStyle: String(p.layoutStyle ?? 'organic'),
				hasRiver: p.hasRiver !== false
			},
			onReroll: () => regenerate(randomSeed()),
			onSave: save
		});
		newTown = data.townId ? String(data.townId) : '';
	});
	beforeNavigate((nav) => {
		if (mapEditor.dirty && !confirm('Unsaved map edits will be lost. Leave anyway?')) nav.cancel();
	});
	const selected = $derived(mapData?.plots.find((p) => p.id === selectedId) ?? null);
	const plotCount = $derived(mapData ? mapData.plots.filter((p) => !isJunction(p)).length : 0);
	const townName = $derived(data.towns.find((t) => t.id === data.townId)?.name ?? null);
	const linkedBuilding = $derived(
		selected?.buildingId && selected.buildingId > 0
			? (data.buildings.find((b) => b.id === selected.buildingId) ?? null)
			: null
	);

	async function save() {
		if (!data.map || !mapData) return;
		busy = 'save';
		err = '';
		try {
			await api(`${apiBase}/${data.map.id}`, { method: 'PUT', body: { mapData } });
			mapEditor.dirty = false;
			await invalidateAll();
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		} finally {
			busy = '';
		}
	}
	async function regenerate(seed: number, layoutStyle?: string) {
		if (mapEditor.dirty && !confirm('Regenerating discards unsaved edits. Continue?')) return;
		busy = 'gen';
		err = '';
		try {
			const params = { ...mapEditor.params, ...(layoutStyle ? { layoutStyle } : {}) };
			const townId = data.map?.townId ?? (newTown ? Number(newTown) : null);
			const m = await api<{ id: number }>(apiBase, {
				method: 'POST',
				body: { scale: 'town', mapId: data.map?.id, seed, params, townId }
			});
			mapEditor.dirty = false;
			await goto(`${base}/maps/town?map=${m.id}`, { invalidateAll: true });
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		} finally {
			busy = '';
		}
	}
	function setPlotType(t: PlotType) {
		if (!mapData || !selected) return;
		const i = mapData.plots.findIndex((p) => p.id === selected.id);
		mapData.plots[i] = { ...mapData.plots[i], buildingType: t };
		mapEditor.dirty = true;
	}
	/** Plot → buildings row → building map: create the building if the plot has none, save, then hop. */
	async function openBuilding() {
		if (!mapData || !selected) return;
		busy = 'bld';
		err = '';
		try {
			let id = linkedBuilding?.id ?? null;
			if (!id) {
				const b = await api<{ id: number }>(`/api/worlds/${data.world.id}/building`, {
					method: 'POST',
					body: {
						name: `${townName ?? 'Town'} · ${selected.buildingType} ${selected.id}`,
						buildingType: selected.buildingType,
						townId: data.townId ?? null
					}
				});
				id = b.id;
				const i = mapData.plots.findIndex((p) => p.id === selected.id);
				mapData.plots[i] = { ...mapData.plots[i], buildingId: id };
				if (data.map) await api(`${apiBase}/${data.map.id}`, { method: 'PUT', body: { mapData } });
				mapEditor.dirty = false;
			}
			await goto(`${base}/maps/building?building=${id}`, { invalidateAll: true });
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		} finally {
			busy = '';
		}
	}
	// Heuristic from the spec: derive layout from government (planned capitals → grid).
	const suggestedLayout = $derived.by(() => {
		const g = (
			data.towns.find((t) => t.id === (data.townId ?? Number(newTown)))?.government ?? ''
		).toLowerCase();
		return /republic|council|planned|imperial|colony|magistrate/.test(g) ? 'grid' : 'organic';
	});
</script>

<PageHeader
	title={townName ? `${townName} · map` : 'Town map'}
	sub={mapData
		? `${mapData.layoutStyle} layout · ${plotCount} plots · ${mapData.roads.length} road segments · derived from government & founding era`
		: 'Pick a town and generate its plot + road graph.'}
>
	{#if mapData}
		<div
			class="flex items-center gap-[4px] rounded-[var(--radius-control)] border border-border bg-surface-2 p-[3px]"
		>
			{#each ['organic', 'grid'] as ls (ls)}
				<button
					type="button"
					class="mono rounded-[6px] px-[9px] py-[4px] text-[11px]"
					class:bg-surface-hover={mapData.layoutStyle === ls}
					class:text-text-dim={mapData.layoutStyle !== ls}
					onclick={() => regenerate(data.map?.seed ?? randomSeed(), ls)}>{ls}</button
				>
			{/each}
		</div>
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

{#if mapData}
	<div class="grid grid-cols-[1fr_268px] items-start gap-5 max-[1100px]:grid-cols-1">
		<TownMap
			bind:data={mapData}
			bind:selectedId
			tool={mapEditor.tool}
			onchange={() => (mapEditor.dirty = true)}
		/>
		<div class="flex flex-col gap-[14px]">
			<Panel eyebrow="Selected plot">
				{#if selected}
					<h3 class="font-heading text-[19px] !font-normal">Plot {selected.id}</h3>
					<div class="flex flex-col gap-[6px] text-[12px]">
						<div class="flex justify-between">
							<span class="text-text-dim">building type</span><span class="mono"
								>{selected.buildingType}</span
							>
						</div>
						<div class="flex justify-between">
							<span class="text-text-dim">position</span><span class="mono"
								>x {selected.x} · y {selected.y}</span
							>
						</div>
						<div class="flex justify-between">
							<span class="text-text-dim">building_id</span><span class="mono"
								>{linkedBuilding ? linkedBuilding.id : '—'}</span
							>
						</div>
					</div>
					<div class="flex flex-wrap gap-[5px]">
						{#each PLOT_TYPES as t (t)}<button
								type="button"
								class="chip"
								class:chip-violet={selected.buildingType === t}
								onclick={() => setPlotType(t)}>{t}</button
							>{/each}
					</div>
					<button
						type="button"
						class="btn btn-teal w-full"
						disabled={busy !== ''}
						onclick={openBuilding}
						>{linkedBuilding ? 'Open building map ↗' : 'Create building & open map ↗'}</button
					>
					{#if !data.map}<p class="text-[11px] text-text-dim">
							Save the map first so the plot can keep its building link.
						</p>{/if}
				{:else}
					<p class="text-[12px] text-text-dim">
						Click a plot to inspect it. Drag to move. Alt-click a road to delete it.
					</p>
				{/if}
			</Panel>
			<Panel eyebrow="Legend">
				<div class="grid grid-cols-2 gap-[6px]">
					{#each PLOT_TYPES as t (t)}<div class="mono flex items-center gap-[7px] text-[11px]">
							<span class="h-[10px] w-[12px] rounded-[2px]" style="background: {PLOT_COLORS[t]}"
							></span>{t}
						</div>{/each}
				</div>
			</Panel>
		</div>
	</div>
{/if}

<Panel eyebrow={data.map ? 'Other town maps · generate for another town' : 'Generate a town map'}>
	<div class="flex flex-wrap items-end gap-[8px]">
		<label class="flex flex-col gap-1"
			><span class="text-[11.5px] font-medium">Town</span>
			<select class="field-input" bind:value={newTown}
				><option value="">— unlinked map —</option>{#each data.towns as t (t.id)}<option
						value={String(t.id)}>{t.name}</option
					>{/each}</select
			>
		</label>
		<button
			type="button"
			class="btn btn-teal"
			disabled={busy !== ''}
			onclick={async () => {
				const townId = newTown ? Number(newTown) : null;
				if (data.map && townId === data.map.townId) return regenerate(randomSeed());
				busy = 'gen';
				try {
					const m = await api<{ id: number }>(apiBase, {
						method: 'POST',
						body: {
							scale: 'town',
							seed: randomSeed(),
							params: {
								...mapEditor.params,
								layoutStyle: mapEditor.params.layoutStyle ?? suggestedLayout
							},
							townId
						}
					});
					await goto(`${base}/maps/town?map=${m.id}`, { invalidateAll: true });
				} catch (e) {
					err = e instanceof Error ? e.message : String(e);
				} finally {
					busy = '';
				}
			}}>{busy === 'gen' ? 'Generating…' : 'Generate town map'}</button
		>
		<span class="text-[11px] text-text-dim"
			>suggested layout for this town: <span class="mono">{suggestedLayout}</span></span
		>
	</div>
	<div class="flex flex-wrap gap-[6px]">
		{#each data.maps as m (m.id)}<a
				href="{base}/maps/town?map={m.id}"
				class="chip no-underline hover:brightness-110"
				class:chip-teal={data.map?.id === m.id}>{m.label}</a
			>{/each}
	</div>
</Panel>
