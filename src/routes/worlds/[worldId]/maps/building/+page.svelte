<script lang="ts">
	import { goto, invalidateAll, beforeNavigate } from '$app/navigation';
	import { api } from '$lib/api';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Panel from '$lib/components/ui/Panel.svelte';
	import BuildingMap from '$lib/components/maps/BuildingMap.svelte';
	import { mapEditor, resetMapEditor } from '$lib/stores/mapEditor.svelte';
	import { randomSeed } from '$lib/domain/maps/rng';
	import { ROOM_TYPES } from '$lib/domain/maps/building';
	import type { BuildingMapData, RoomType } from '$lib/domain/maps/schemas';

	let { data } = $props();
	const base = $derived(`/worlds/${data.world.id}`);
	const apiBase = $derived(`/api/worlds/${data.world.id}/maps`);
	let mapData = $state<BuildingMapData | null>(null);
	let selectedId = $state<string | null>(null);
	let busy = $state('');
	let err = $state('');
	let newBuilding = $state('');
	let draft = $state({ name: '', buildingType: 'tavern', townId: '' });

	$effect(() => {
		const m = data.map;
		mapData = m ? structuredClone(m.mapData as BuildingMapData) : null;
		selectedId = null;
		const p = (m?.generationParams ?? {}) as Record<string, number | string | boolean>;
		resetMapEditor({
			tool: 'select',
			seed: m?.seed ?? 0,
			params: {
				minRoomSize: Number(p.minRoomSize ?? 5),
				maxDepth: Number(p.maxDepth ?? 4),
				width: Number(p.width ?? 30),
				height: Number(p.height ?? 20)
			},
			onReroll: () => regenerate(randomSeed()),
			onSave: save
		});
		newBuilding = data.building ? String(data.building.id) : '';
	});
	beforeNavigate((nav) => {
		if (mapEditor.dirty && !confirm('Unsaved map edits will be lost. Leave anyway?')) nav.cancel();
	});
	const selected = $derived(mapData?.rooms.find((r) => r.id === selectedId) ?? null);
	const doorsOf = (id: string) =>
		mapData?.doors.filter((d) => d.roomA === id || d.roomB === id).length ?? 0;
	const townName = $derived(data.towns.find((t) => t.id === data.building?.townId)?.name ?? null);

	async function save() {
		if (!data.map || !mapData) return;
		busy = 'save';
		err = '';
		try {
			await api(`${apiBase}/${data.map.id}`, { method: 'PUT', body: { mapData } });
			mapEditor.dirty = false;
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		} finally {
			busy = '';
		}
	}
	async function regenerate(seed: number) {
		if (mapEditor.dirty && !confirm('Regenerating discards unsaved edits. Continue?')) return;
		busy = 'gen';
		err = '';
		try {
			const buildingId = data.map?.buildingId ?? (newBuilding ? Number(newBuilding) : null);
			const m = await api<{ id: number }>(apiBase, {
				method: 'POST',
				body: { scale: 'building', mapId: data.map?.id, seed, params: mapEditor.params, buildingId }
			});
			mapEditor.dirty = false;
			await goto(`${base}/maps/building?map=${m.id}`, { invalidateAll: true });
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		} finally {
			busy = '';
		}
	}
	async function generateFor(buildingId: number | null) {
		busy = 'gen';
		err = '';
		try {
			const m = await api<{ id: number }>(apiBase, {
				method: 'POST',
				body: { scale: 'building', seed: randomSeed(), params: mapEditor.params, buildingId }
			});
			await goto(`${base}/maps/building?map=${m.id}`, { invalidateAll: true });
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		} finally {
			busy = '';
		}
	}
	async function createBuilding() {
		busy = 'bld';
		err = '';
		try {
			const b = await api<{ id: number }>(`/api/worlds/${data.world.id}/building`, {
				method: 'POST',
				body: {
					name: draft.name,
					buildingType: draft.buildingType || null,
					townId: draft.townId ? Number(draft.townId) : null
				}
			});
			draft = { name: '', buildingType: 'tavern', townId: '' };
			await generateFor(b.id);
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
			busy = '';
		}
	}
	function setRoomType(t: RoomType) {
		if (!mapData || !selected) return;
		const i = mapData.rooms.findIndex((r) => r.id === selected.id);
		mapData.rooms[i] = { ...mapData.rooms[i], roomType: t };
		mapEditor.dirty = true;
	}
</script>

<PageHeader
	title={data.building ? `${data.building.name} · interior` : 'Building map'}
	sub={mapData
		? `BSP rooms · ${mapData.width} × ${mapData.height} grid · ${mapData.rooms.length} rooms · ${mapData.doors.length} doors${townName ? ` · ${townName}` : ''}${data.plotRef ? ` · plot ${data.plotRef.plotId}` : ''}`
		: 'Pick a building (or create one) and generate its rooms.'}
>
	{#if data.plotRef}<a
			href="{base}/maps/town?map={data.plotRef.mapId}"
			class="btn btn-ghost no-underline">← Town map</a
		>{/if}
	{#if mapData}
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
		<BuildingMap
			bind:data={mapData}
			bind:selectedId
			tool={mapEditor.tool}
			onchange={() => (mapEditor.dirty = true)}
		/>
		<div class="flex flex-col gap-[14px]">
			<Panel eyebrow="Selected room">
				{#if selected}
					<h3 class="font-heading text-[19px] !font-normal">{selected.id} · {selected.roomType}</h3>
					<div class="flex flex-col gap-[6px] text-[12px]">
						<div class="flex justify-between">
							<span class="text-text-dim">rect</span><span class="mono"
								>x {selected.x} · y {selected.y} · {selected.w}×{selected.h}</span
							>
						</div>
						<div class="flex justify-between">
							<span class="text-text-dim">doors</span><span class="mono"
								>{doorsOf(selected.id)}</span
							>
						</div>
					</div>
					<div class="flex flex-wrap gap-[5px]">
						{#each ROOM_TYPES as t (t)}<button
								type="button"
								class="chip"
								class:chip-violet={selected.roomType === t}
								onclick={() => setRoomType(t)}>{t}</button
							>{/each}
					</div>
				{:else}
					<p class="text-[12px] text-text-dim">
						Click a room. Drag its white handles to resize; doors on walls that no longer touch are
						dropped.
					</p>
				{/if}
			</Panel>
			<Panel eyebrow="Occupants pulled in">
				{#each data.occupants.npcs as n (n.id)}<a
						href="{base}/npcs/{n.id}"
						class="flex justify-between text-[12.5px] text-text-primary no-underline hover:underline"
						><span>{n.name}</span><span class="mono text-[10.5px] text-text-faint">npc ↗</span></a
					>{/each}
				{#each data.occupants.encounters as e (e.id)}<a
						href="{base}/encounters/{e.id}"
						class="flex justify-between text-[12.5px] text-text-primary no-underline hover:underline"
						><span>{e.name}</span><span class="mono text-[10.5px] text-text-faint">encounter ↗</span
						></a
					>{/each}
				{#if data.occupants.npcs.length === 0 && data.occupants.encounters.length === 0}<p
						class="text-[12px] text-text-dim"
					>
						No NPCs or encounters in this building's town yet.
					</p>{/if}
			</Panel>
		</div>
	</div>
{/if}

<div class="grid grid-cols-2 gap-5 max-[1100px]:grid-cols-1">
	<Panel eyebrow="Buildings">
		<div class="flex flex-wrap items-end gap-[8px]">
			<label class="flex flex-1 flex-col gap-1"
				><span class="text-[11.5px] font-medium">Existing building</span>
				<select class="field-input" bind:value={newBuilding}
					><option value="">— unlinked map —</option>{#each data.buildings as b (b.id)}<option
							value={String(b.id)}>{b.name}{b.buildingType ? ` · ${b.buildingType}` : ''}</option
						>{/each}</select
				>
			</label>
			<button
				type="button"
				class="btn btn-teal"
				disabled={busy !== ''}
				onclick={() => generateFor(newBuilding ? Number(newBuilding) : null)}
				>{busy === 'gen' ? 'Generating…' : 'Generate interior'}</button
			>
		</div>
		<div class="flex flex-wrap gap-[6px]">
			{#each data.maps as m (m.id)}<a
					href="{base}/maps/building?map={m.id}"
					class="chip no-underline hover:brightness-110"
					class:chip-teal={data.map?.id === m.id}>{m.label}</a
				>{/each}
		</div>
	</Panel>
	<Panel eyebrow="New building">
		<div
			class="grid grid-cols-[1fr_120px_1fr_auto] items-end gap-[8px] max-[1100px]:grid-cols-2 max-[640px]:grid-cols-1"
		>
			<label class="flex flex-col gap-1"
				><span class="text-[11.5px] font-medium">Name</span><input
					class="field-input"
					bind:value={draft.name}
					placeholder="The Guttered Candle"
				/></label
			>
			<label class="flex flex-col gap-1"
				><span class="text-[11.5px] font-medium">Type</span><input
					class="field-input"
					bind:value={draft.buildingType}
					placeholder="tavern"
				/></label
			>
			<label class="flex flex-col gap-1"
				><span class="text-[11.5px] font-medium">Town</span><select
					class="field-input"
					bind:value={draft.townId}
					><option value="">— none —</option>{#each data.towns as t (t.id)}<option
							value={String(t.id)}>{t.name}</option
						>{/each}</select
				></label
			>
			<button
				type="button"
				class="btn btn-primary"
				disabled={!draft.name || busy !== ''}
				onclick={createBuilding}>Create & generate</button
			>
		</div>
	</Panel>
</div>
