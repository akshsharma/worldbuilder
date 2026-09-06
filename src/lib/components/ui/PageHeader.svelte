<script lang="ts">
	import type { Snippet } from 'svelte';
	let {
		title,
		sub,
		children,
		eyebrow
	}: { title: string; sub?: string; eyebrow?: string; children?: Snippet } = $props();
</script>

<header class="flex flex-wrap items-end justify-between gap-4">
	<div class="flex min-w-0 flex-col gap-1">
		{#if eyebrow}<span class="eyebrow">{eyebrow}</span>{/if}
		<h1 class="font-heading text-[30px] leading-[1.1] max-[640px]:text-[25px]">{title}</h1>
		{#if sub}<p class="text-[12.5px] leading-[1.5] text-text-muted">{sub}</p>{/if}
	</div>
	{#if children}<div class="flex flex-wrap items-center gap-2">{@render children()}</div>{/if}
</header>
