<!-- Read-only view of an entity with cross-link chips for every ref field (spec build step 8). -->
<script lang="ts">
	import { ENTITIES, type EntityType, type RefTarget } from '$lib/domain/entities';
	import Chip from './Chip.svelte';

	type RefOption = { id: number; name: string };
	let {
		type,
		row,
		refs,
		worldId,
		hideKeys = []
	}: {
		type: EntityType;
		row: Record<string, unknown>;
		refs: Partial<Record<RefTarget, RefOption[]>>;
		worldId: number;
		hideKeys?: string[];
	} = $props();
	const def = $derived(ENTITIES[type]);
	const ROUTE: Record<RefTarget, string> = {
		deity: 'pantheon',
		era: 'history',
		kingdom: 'kingdoms',
		faction: 'factions',
		town: 'towns',
		npc: 'npcs',
		building: 'buildings'
	};
	const TONE: Partial<Record<RefTarget, 'teal' | 'violet' | 'neutral'>> = {
		town: 'teal',
		faction: 'violet',
		kingdom: 'teal',
		deity: 'neutral',
		npc: 'violet',
		era: 'neutral'
	};
	const LABEL: Record<string, string> = {
		patronDeityId: 'worships',
		deityId: 'deity',
		townId: 'town',
		kingdomId: 'kingdom',
		factionId: 'faction',
		eraId: 'era',
		npcId: 'npc',
		capitalTownId: 'capital',
		headquartersTownId: 'hq'
	};

	const refFields = $derived(
		def.fields.filter((f) => f.kind === 'ref' && row[f.key] != null && !hideKeys.includes(f.key))
	);
	const textFields = $derived(
		def.fields.filter(
			(f) =>
				(f.kind === 'text' || f.kind === 'select' || f.kind === 'number') &&
				f.key !== 'name' &&
				row[f.key] != null &&
				row[f.key] !== '' &&
				!hideKeys.includes(f.key)
		)
	);
	const longFields = $derived(
		def.fields.filter(
			(f) => f.kind === 'textarea' && !f.dmOnly && row[f.key] && !hideKeys.includes(f.key)
		)
	);
	const listFields = $derived(
		def.fields.filter(
			(f) =>
				(f.kind === 'tags' || f.kind === 'locations') &&
				Array.isArray(row[f.key]) &&
				(row[f.key] as unknown[]).length &&
				!hideKeys.includes(f.key)
		)
	);
	const secretFields = $derived(def.fields.filter((f) => f.dmOnly && !hideKeys.includes(f.key)));
	let revealed = $state(false);
	const edited = $derived(new Set((row.userEditedFields as string[] | undefined) ?? []));
	function name(target: RefTarget, id: unknown) {
		return refs[target]?.find((r) => r.id === id)?.name ?? `${target} #${id}`;
	}
</script>

<div class="flex flex-col gap-[14px]">
	{#if refFields.length}
		<div class="flex flex-wrap gap-[7px]">
			{#each refFields as f (f.key)}
				<Chip
					tone={TONE[f.ref!] ?? 'neutral'}
					label={LABEL[f.key] ?? f.label.toLowerCase()}
					href="/worlds/{worldId}/{ROUTE[f.ref!]}/{row[f.key]}">{name(f.ref!, row[f.key])}</Chip
				>
			{/each}
		</div>
	{/if}
	{#if textFields.length}
		<div class="flex flex-wrap gap-x-[18px] gap-y-[6px]">
			{#each textFields as f (f.key)}
				<span class="text-[12px]"
					><span class="eyebrow mr-[6px]">{f.label}</span>{row[f.key]}{#if edited.has(f.key)}<span
							class="dot ml-[5px] inline-block align-middle"
							style="background: var(--color-accent-2)"
						></span>{/if}</span
				>
			{/each}
		</div>
	{/if}
	{#each listFields as f (f.key)}
		<div class="flex flex-col gap-[6px]">
			<span class="eyebrow">{f.label}</span>
			<div class="flex flex-wrap gap-[6px]">
				{#each row[f.key] as unknown[] as item, i (i)}
					<span class="chip font-body !text-[11.5px]"
						>{typeof item === 'object' && item && 'name' in item
							? `${(item as { name: string; type: string }).name} · ${(item as { name: string; type: string }).type}`
							: String(item)}</span
					>
				{/each}
			</div>
		</div>
	{/each}
	{#if longFields.length}
		<div class="grid gap-[14px]" class:grid-cols-2={longFields.length > 1}>
			{#each longFields as f (f.key)}
				<div
					class="flex flex-col gap-[6px]"
					class:col-span-2={f.key === 'description' &&
						longFields.length > 1 &&
						longFields.length % 2 === 1}
				>
					<span class="eyebrow"
						>{f.label}{#if edited.has(f.key)}
							· edited{/if}</span
					>
					<p class="text-[12.5px] leading-[1.6] whitespace-pre-line text-text-muted">
						{row[f.key]}
					</p>
				</div>
			{/each}
		</div>
	{/if}
	{#each secretFields as f (f.key)}
		<button
			type="button"
			class="flex flex-col gap-[8px] rounded-[var(--radius-row)] border border-dashed border-border p-[12px] text-left"
			onclick={() => (revealed = !revealed)}
		>
			<span class="flex w-full items-center justify-between"
				><span class="eyebrow">{f.label}</span><span
					class="mono text-[10px] text-accent-ink"
					style="color: var(--color-accent)">{revealed ? 'hide' : 'reveal'}</span
				></span
			>
			{#if revealed}
				<span class="text-[12.5px] leading-[1.6]">{row[f.key] ?? '—'}</span>
			{:else}
				<span class="masked-bar w-[92%]"></span><span class="masked-bar w-[66%]"></span>
			{/if}
		</button>
	{/each}
</div>
