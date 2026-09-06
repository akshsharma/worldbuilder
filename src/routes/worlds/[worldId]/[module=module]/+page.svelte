<script lang="ts">
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	let { data } = $props();
	const base = $derived(`/worlds/${data.world.id}/${data.def.route}`);
	const statField = $derived(
		data.def.fields.find((f) => f.summary && f.key !== 'name' && f.key !== 'description')
	);
	function statOf(row: Record<string, unknown>): string | null {
		if (!statField) return null;
		const v = row[statField.key];
		if (v == null || v === '') return null;
		if (statField.kind === 'ref' && statField.ref)
			return data.refs[statField.ref].find((r) => r.id === v)?.name ?? null;
		if (Array.isArray(v)) return v.slice(0, 2).join(', ');
		return String(v);
	}
</script>

<PageHeader title={data.def.plural} sub={data.def.pullsFrom}>
	<a href="{base}/new?manual=1" class="btn no-underline">Add manually</a>
	<a href="{base}/new" class="btn btn-gradient no-underline" class:opacity-50={!data.llmEnabled}
		>Generate</a
	>
</PageHeader>

{#if data.rows.length === 0}
	<section class="glass flex flex-col items-start gap-[12px] p-[28px]">
		<span class="eyebrow">Empty module</span>
		<h2 class="font-heading text-[24px]">No {data.def.plural.toLowerCase()} yet</h2>
		<p class="max-w-[52ch] text-[12.5px] text-text-muted">
			{data.def.pullsFrom}. Generate a first batch with the context in the sidebar, or add one by
			hand — nothing here requires the model.
		</p>
		<div class="flex gap-2">
			<a href="{base}/new" class="btn btn-gradient no-underline"
				>Generate {data.def.label.toLowerCase()}</a
			>
			<a href="{base}/new?manual=1" class="btn no-underline">Add manually</a>
		</div>
	</section>
{:else}
	<div class="grid grid-cols-3 gap-[14px] max-[1100px]:grid-cols-2 max-[640px]:grid-cols-1">
		{#each data.rows as row (row.id)}
			<a
				href="{base}/{row.id}"
				class="glass-card flex min-h-[128px] flex-col gap-[8px] p-[14px] text-text-primary no-underline transition-colors hover:bg-surface-hover"
			>
				<div class="flex items-baseline justify-between gap-2">
					<span class="truncate text-[14px] font-medium">{row.name}</span>
					<span class="mono shrink-0 text-[10px] text-text-faint">{data.def.type}_{row.id}</span>
				</div>
				<p class="truncate-2 flex-1 text-[12px] leading-[1.55] text-text-muted">
					{(row as Record<string, unknown>).description || 'No description yet.'}
				</p>
				<div class="flex flex-wrap gap-[6px]">
					{#if statOf(row)}<span class="chip">{statOf(row)}</span>{/if}
					{#if row.generated}<span class="chip chip-violet">ctx ✓</span>{/if}
					{#if (row.userEditedFields as string[] | undefined)?.length}<span class="chip chip-teal"
							>edited</span
						>{/if}
				</div>
			</a>
		{/each}
	</div>
{/if}
