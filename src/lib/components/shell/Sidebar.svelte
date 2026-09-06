<script lang="ts">
	import { page } from '$app/state';
	import type { SidebarSpec } from '$lib/sidebar';
	import { ENTITIES } from '$lib/domain/entities';
	import { mapEditor } from '$lib/stores/mapEditor.svelte';
	import { BIOMES } from '$lib/domain/maps/schemas';

	let { spec, worldId }: { spec: SidebarSpec; worldId: number } = $props();
	const base = $derived(`/worlds/${worldId}`);

	const TOOLS: Record<string, { id: string; label: string }[]> = {
		hex: [
			{ id: 'select', label: 'Select' },
			{ id: 'paint', label: 'Paint biome' },
			{ id: 'river', label: 'River' },
			{ id: 'erase', label: 'Erase' },
			{ id: 'settlement', label: 'Add pin' },
			{ id: 'measure', label: 'Measure' }
		],
		town: [
			{ id: 'select', label: 'Select / drag' },
			{ id: 'add-plot', label: 'Add plot' },
			{ id: 'add-road', label: 'Add road' },
			{ id: 'erase', label: 'Erase' }
		],
		building: [
			{ id: 'select', label: 'Select / resize' },
			{ id: 'add-door', label: 'Add door' },
			{ id: 'erase', label: 'Erase' }
		]
	};
	const SLIDERS: Record<
		string,
		{ key: string; label: string; min: number; max: number; step: number }[]
	> = {
		hex: [
			{ key: 'seaLevel', label: 'Sea level', min: 0.1, max: 0.7, step: 0.01 },
			{ key: 'mountainRatio', label: 'Mountain ratio', min: 0, max: 0.5, step: 0.01 },
			{ key: 'riverCount', label: 'River count', min: 0, max: 30, step: 1 }
		],
		town: [{ key: 'plotCount', label: 'Plot count', min: 6, max: 120, step: 1 }],
		building: [
			{ key: 'minRoomSize', label: 'Min room size', min: 3, max: 12, step: 1 },
			{ key: 'maxDepth', label: 'Split depth', min: 1, max: 7, step: 1 }
		]
	};

	function setParam(key: string, v: number) {
		mapEditor.params = { ...mapEditor.params, [key]: v };
		mapEditor.onParamsChange?.();
	}
	function withParam(key: string, v: string | number) {
		const u = new URL(page.url);
		if (v === '' || v === null) u.searchParams.delete(key);
		else u.searchParams.set(key, String(v));
		return u.pathname + u.search;
	}
</script>

<aside
	class="chrome-2 flex min-h-0 flex-col gap-4 overflow-y-auto border-r border-border p-[18px_16px]"
>
	<div class="glass-card p-[14px]">
		<div class="eyebrow">Current view</div>
		<div class="mt-2 font-heading text-[19px] leading-[1.25] !font-normal">{spec.title}</div>
		<div class="mt-[6px] text-[11.5px] leading-[1.5] text-text-muted">{spec.sub}</div>
	</div>

	{#if spec.block.kind === 'gaps'}
		<div class="flex flex-col gap-[10px]">
			<div class="eyebrow">Consistency gaps · {spec.block.gaps.length}</div>
			{#if spec.block.gaps.length === 0}
				<div class="glass-card p-[12px] text-[11.5px] text-text-muted">
					No gaps found. Every town has NPCs, every faction has a patron, every region maps to a
					kingdom.
				</div>
			{/if}
			{#each spec.block.gaps as g (g.title)}
				<a
					href="{base}/{g.href}"
					class="glass-card flex flex-col gap-[4px] p-[12px] text-text-primary no-underline transition-colors hover:bg-surface-hover"
				>
					<span class="text-[12px] font-medium">{g.title}</span>
					<span class="text-[11px] text-text-muted"
						>{g.rows.slice(0, 4).join(' · ')}{g.rows.length > 4
							? ` · +${g.rows.length - 4}`
							: ''}</span
					>
				</a>
			{/each}
		</div>
	{:else if spec.block.kind === 'context'}
		{@const def = ENTITIES[spec.block.entity]}
		<div class="flex flex-col gap-[10px]">
			<div class="eyebrow">Context this pulls</div>
			<div class="glass-card flex flex-col p-[6px]">
				{#each spec.block.rows as r (r.module)}
					<div class="flex items-center gap-[8px] px-[8px] py-[7px]">
						<span
							class="dot"
							style="background: {r.count > 0 ? 'var(--color-accent)' : 'var(--color-empty-dot)'}"
						></span>
						<span class="flex-1 text-[12px] font-medium">{r.module}</span>
						<span class="mono text-[10.5px] text-text-faint">{r.detail}</span>
					</div>
				{/each}
				{#if spec.block.rows.length === 0}<div
						class="px-[8px] py-[7px] text-[11.5px] text-text-muted"
					>
						Root of the chain — pulls only the world's tone.
					</div>{/if}
			</div>
			{#if def.generatable}
				<a href={spec.block.generateHref} class="btn btn-gradient w-full no-underline"
					>Generate with this context</a
				>
				<p class="mono text-[10px] leading-[1.5] text-text-dim">
					Output is zod-validated before it is written.
				</p>
			{/if}
		</div>
	{:else if spec.block.kind === 'filters'}
		{@const townId = page.url.searchParams.get('town')}
		{@const factionId = page.url.searchParams.get('faction')}
		{@const hasStat = page.url.searchParams.get('stat') ?? ''}
		<div class="flex flex-col gap-[14px]">
			<div class="flex flex-col gap-[8px]">
				<div class="eyebrow">Town</div>
				<div class="flex flex-wrap gap-[6px]">
					<a href={withParam('town', '')} class="chip no-underline" class:chip-violet={!townId}
						>all</a
					>
					{#each spec.block.towns as t (t.id)}
						<a
							href={withParam('town', t.id)}
							class="chip no-underline"
							class:chip-violet={townId === String(t.id)}
							>{t.name} <span class="opacity-60">{t.count}</span></a
						>
					{/each}
				</div>
			</div>
			<div class="flex flex-col gap-[8px]">
				<div class="eyebrow">Faction</div>
				<div class="glass-card flex flex-col p-[4px]">
					<a
						href={withParam('faction', '')}
						class="rounded-[7px] px-[8px] py-[6px] text-[12px] text-text-primary no-underline hover:bg-surface-hover"
						class:bg-surface-hover={!factionId}>All factions</a
					>
					{#each spec.block.factions as f (f.id)}
						<a
							href={withParam('faction', f.id)}
							class="flex justify-between rounded-[7px] px-[8px] py-[6px] text-[12px] text-text-primary no-underline hover:bg-surface-hover"
							class:bg-surface-hover={factionId === String(f.id)}
							>{f.name}<span class="mono text-[10.5px] text-text-faint">{f.count}</span></a
						>
					{/each}
				</div>
			</div>
			<div class="flex flex-col gap-[8px]">
				<div class="eyebrow">Has stat block</div>
				<div class="flex gap-[6px]">
					{#each [['', 'Any'], ['yes', 'Yes'], ['no', 'No']] as [v, l] (v)}
						<a
							href={withParam('stat', v)}
							class="chip no-underline"
							class:chip-violet={hasStat === v}>{l}</a
						>
					{/each}
				</div>
			</div>
		</div>
	{:else if spec.block.kind === 'tools'}
		{@const scale = spec.block.scale}
		<div class="flex flex-col gap-[14px]">
			<div class="flex flex-col gap-[8px]">
				<div class="eyebrow">Tools</div>
				<div class="grid grid-cols-2 gap-[6px]">
					{#each TOOLS[scale] as t (t.id)}
						<button
							type="button"
							class="btn btn-sm justify-start"
							class:chip-violet={mapEditor.tool === t.id}
							style={mapEditor.tool === t.id
								? 'background: var(--color-accent-tint); border-color: var(--color-accent-border)'
								: ''}
							onclick={() => (mapEditor.tool = t.id)}>{t.label}</button
						>
					{/each}
				</div>
				{#if scale === 'hex' && mapEditor.tool === 'paint'}
					<div class="flex flex-wrap gap-[5px]">
						{#each BIOMES as b (b)}
							<button
								type="button"
								class="chip"
								class:chip-violet={mapEditor.paintBiome === b}
								onclick={() => (mapEditor.paintBiome = b)}>{b}</button
							>
						{/each}
					</div>
				{/if}
			</div>
			<div class="flex flex-col gap-[10px]">
				<div class="eyebrow">Generation params</div>
				{#each SLIDERS[scale] as s (s.key)}
					{@const v = Number(mapEditor.params[s.key] ?? s.min)}
					<label class="flex flex-col gap-[5px]">
						<span class="flex justify-between text-[11.5px]"
							><span>{s.label}</span><span class="mono text-text-muted"
								>{s.step < 1 ? v.toFixed(2) : v}</span
							></span
						>
						<input
							type="range"
							min={s.min}
							max={s.max}
							step={s.step}
							value={v}
							class="w-full accent-[var(--color-accent)]"
							oninput={(e) => setParam(s.key, Number(e.currentTarget.value))}
						/>
					</label>
				{/each}
				{#if scale === 'town'}
					<div class="flex gap-[6px]">
						{#each ['organic', 'grid'] as ls (ls)}
							<button
								type="button"
								class="chip"
								class:chip-violet={mapEditor.params.layoutStyle === ls}
								onclick={() => setParam('layoutStyle', ls as never)}>{ls}</button
							>
						{/each}
					</div>
				{/if}
				<div class="flex gap-2">
					<button type="button" class="btn btn-sm flex-1" onclick={() => mapEditor.onReroll?.()}
						>Reroll seed</button
					>
					<button
						type="button"
						class="btn btn-sm btn-teal flex-1"
						disabled={!mapEditor.dirty}
						onclick={() => mapEditor.onSave?.()}>Save map_data</button
					>
				</div>
			</div>
			<p
				class="glass-card p-[10px] text-[11px] leading-[1.55] text-text-muted"
				style="border-color: var(--color-accent-2-border)"
			>
				<span style="color: var(--color-accent-2)">Procedural · no model calls.</span> Seed
				<span class="mono">{mapEditor.seed}</span> reproduces this map exactly. Edits are saved as data,
				not pixels.
			</p>
			{#if mapEditor.info}<p class="mono text-[10.5px] text-text-dim">{mapEditor.info}</p>{/if}
		</div>
	{/if}
</aside>
