<script lang="ts">
	import { page } from '$app/state';
	import { CHAIN, type ChainKey } from '$lib/domain/entities';
	import type { ModuleState } from '$lib/server/services/dashboard';

	let {
		worldId,
		counts,
		states
	}: { worldId: number; counts: Record<ChainKey, number>; states: Record<ChainKey, ModuleState> } =
		$props();
	const base = $derived(`/worlds/${worldId}`);
	const path = $derived(page.url.pathname);
	const isActive = (route: string) =>
		path === `${base}/${route}` || path.startsWith(`${base}/${route}/`);
	const dotColor: Record<ModuleState, string> = {
		complete: 'var(--color-accent-2)',
		partial: 'var(--color-accent)',
		empty: 'var(--color-empty-dot)'
	};
</script>

<nav
	class="chrome-2 relative z-10 flex h-[56px] w-full min-w-0 items-center gap-[14px] overflow-x-auto border-b border-border px-5"
>
	<a href={base} class="flex flex-col gap-[5px] px-[2px] py-[6px] text-text-primary no-underline">
		<span class="text-[12.5px] font-medium">Dashboard</span>
		<span
			class="h-[2px] rounded-[2px]"
			style="background: {path === base ? 'var(--color-accent)' : 'transparent'}"
		></span>
	</a>
	<span class="divider-v shrink-0"></span>
	<div class="flex items-center gap-[2px]">
		{#each CHAIN as c, i (c.key)}
			<a
				href="{base}/{c.route}"
				class="flex flex-col gap-[4px] rounded-[8px] px-[9px] py-[6px] text-text-primary no-underline transition-colors hover:bg-surface-hover"
			>
				<span class="flex items-center gap-[6px]">
					<span class="dot" style="background: {dotColor[states[c.key]]}"></span>
					<span class="text-[12px] font-medium" class:text-text-dim={states[c.key] === 'empty'}
						>{c.label}</span
					>
					<span class="mono text-[10px] text-text-faint">{counts[c.key]}</span>
				</span>
				<span
					class="h-[2px] rounded-[2px]"
					style="background: {isActive(c.route) ? 'var(--color-accent)' : 'transparent'}"
				></span>
			</a>
			{#if i < CHAIN.length - 1}<span class="mono text-[10px] text-text-faint opacity-60">→</span
				>{/if}
		{/each}
	</div>
	<span class="flex-1"></span>
	<div
		class="flex shrink-0 items-center gap-2 rounded-[10px] border border-border bg-surface-2 py-[4px] pr-[5px] pl-[11px]"
	>
		<span class="eyebrow">Maps</span>
		<span class="h-4 w-px bg-border"></span>
		{#each [['hex', 'World / Region'], ['town', 'Town'], ['building', 'Building']] as [key, label] (key)}
			<a
				href="{base}/maps/{key}"
				class="flex flex-col gap-[4px] rounded-[7px] px-2 py-1 text-text-primary no-underline transition-colors hover:bg-surface-hover"
			>
				<span class="text-[12px] font-medium">{label}</span>
				<span
					class="h-[2px] rounded-[2px]"
					style="background: {isActive(`maps/${key}`) ? 'var(--color-accent-2)' : 'transparent'}"
				></span>
			</a>
		{/each}
	</div>
	<a href="/new" class="btn btn-dashed shrink-0 !px-[11px] !py-[6px] !text-[11.5px] no-underline"
		>+ New world</a
	>
</nav>
