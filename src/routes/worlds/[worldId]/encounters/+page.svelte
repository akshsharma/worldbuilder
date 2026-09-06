<script lang="ts">
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import { fmt } from '$lib/api';
	let { data } = $props();
	const base = $derived(`/worlds/${data.world.id}`);
</script>

<PageHeader
	title="Encounters"
	sub="Balanced against party level and size with the DMG tables — computed, not generated."
>
	<a href="{base}/encounters/new?manual=1" class="btn no-underline">Add manually</a>
	<a href="{base}/encounters/new" class="btn btn-gradient no-underline">Generate</a>
</PageHeader>
{#if data.rows.length === 0}
	<section class="glass flex flex-col items-start gap-[12px] p-[28px]">
		<span class="eyebrow">Empty module</span>
		<h2 class="font-heading text-[24px]">No encounters yet</h2>
		<p class="max-w-[52ch] text-[12.5px] text-text-muted">
			Start one from an NPC's page ("Use in encounter") so the hook is seeded from their secret, or
			build one here.
		</p>
		<a href="{base}/encounters/new" class="btn btn-gradient no-underline">New encounter</a>
	</section>
{:else}
	<div class="grid grid-cols-3 gap-[14px] max-[1100px]:grid-cols-2 max-[640px]:grid-cols-1">
		{#each data.rows as e (e.id)}
			<a
				href="{base}/encounters/{e.id}"
				class="glass-card flex min-h-[128px] flex-col gap-[8px] p-[14px] text-text-primary no-underline transition-colors hover:bg-surface-hover"
			>
				<div class="flex items-baseline justify-between gap-2">
					<span class="truncate text-[14px] font-medium">{e.name}</span><span
						class="mono text-[10px] text-text-faint">enc_{e.id}</span
					>
				</div>
				<p class="truncate-2 flex-1 text-[12px] leading-[1.55] text-text-muted">
					{e.narrativeHook || 'No hook yet.'}
				</p>
				<div class="flex flex-wrap gap-[6px]">
					<span class="chip">party {e.partySize} × L{e.partyLevel}</span>
					{#if e.difficulty}<span class="chip chip-violet">{e.difficulty}</span>{/if}
					<span class="chip">{fmt(e.xpActual)} / {fmt(e.xpBudget)} xp</span>
					{#if e.generated}<span class="chip chip-violet">ctx ✓</span>{/if}
				</div>
			</a>
		{/each}
	</div>
{/if}
