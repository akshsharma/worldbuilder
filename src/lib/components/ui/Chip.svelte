<script lang="ts">
	import type { Snippet } from 'svelte';
	let {
		tone = 'neutral',
		href,
		label,
		children,
		onclick
	}: {
		tone?: 'neutral' | 'violet' | 'teal';
		href?: string;
		label?: string;
		children?: Snippet;
		onclick?: () => void;
	} = $props();
	const cls = $derived(
		`chip ${tone === 'violet' ? 'chip-violet' : tone === 'teal' ? 'chip-teal' : ''}`
	);
</script>

{#if href}
	<a {href} class="{cls} no-underline hover:brightness-110">
		{#if label}<span class="opacity-70">{label}</span>{/if}
		<span class="font-body text-[11.5px] font-medium text-text-primary"
			>{@render children?.()} ↗</span
		>
	</a>
{:else if onclick}
	<button type="button" {onclick} class="{cls} cursor-pointer hover:brightness-110">
		{#if label}<span class="opacity-70">{label}</span>{/if}{@render children?.()}
	</button>
{:else}
	<span class={cls}>
		{#if label}<span class="opacity-70">{label}</span>{/if}{@render children?.()}
	</span>
{/if}
