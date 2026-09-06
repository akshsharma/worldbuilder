<script lang="ts">
	import type { Snippet } from 'svelte';
	let {
		eyebrow,
		title,
		right,
		children,
		class: cls = '',
		padding = 'p-[18px]',
		tint = 'none'
	}: {
		eyebrow?: string;
		title?: string;
		right?: Snippet;
		children?: Snippet;
		class?: string;
		padding?: string;
		tint?: 'none' | 'violet' | 'teal';
	} = $props();
</script>

<section
	class="glass {padding} {cls} flex flex-col gap-[14px]"
	class:panel-violet={tint === 'violet'}
	class:panel-teal={tint === 'teal'}
>
	{#if eyebrow || title || right}
		<header class="flex flex-wrap items-start justify-between gap-3">
			<div class="flex min-w-0 flex-col gap-[6px]">
				{#if eyebrow}<span class="eyebrow">{eyebrow}</span>{/if}
				{#if title}<h2 class="font-heading text-[25px] leading-[1.2]">{title}</h2>{/if}
			</div>
			{#if right}<div class="flex min-w-0 flex-wrap items-center gap-2">{@render right()}</div>{/if}
		</header>
	{/if}
	{@render children?.()}
</section>

<style>
	.panel-violet {
		border-color: var(--color-accent-border);
		background: linear-gradient(135deg, var(--color-accent-tint), var(--color-surface-2));
	}
	.panel-teal {
		border-color: var(--color-accent-2-border);
		background: linear-gradient(135deg, var(--color-accent-2-tint), var(--color-surface-2));
	}
</style>
