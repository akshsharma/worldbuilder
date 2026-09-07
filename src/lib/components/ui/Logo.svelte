<!-- Hollowmark brand mark. `icon` = ink tile with paper ring and amber blade (works on any theme); `mono` = flat mark in currentColor. -->
<script lang="ts">
	let {
		size = 22,
		variant = 'icon',
		class: cls = ''
	}: { size?: number; variant?: 'icon' | 'mono'; class?: string } = $props();
</script>

<svg
	viewBox="0 0 100 100"
	width={size}
	height={size}
	class={cls}
	aria-hidden="true"
	style="flex: none; border-radius: {variant === 'icon' ? size * 0.22 : 0}px"
>
	{#if variant === 'icon'}
		<rect width="100" height="100" rx="22" fill="#1b1f2b" />
		<circle cx="50" cy="50" r="41.5" fill="none" stroke="#eae5dd" stroke-width="9" />
		<path d="M50 22 59 50 50 78 41 50Z" fill="#eae5dd" />
		<path d="M22 50 50 42.5 78 50 50 57.5Z" fill="#d1893c" />
	{:else}
		<circle cx="50" cy="50" r="41.5" fill="none" stroke="currentColor" stroke-width="9" />
		<path d="M50 22 59 50 50 78 41 50Z" fill="currentColor" />
		<path d="M22 50 50 42.5 78 50 50 57.5Z" fill="currentColor" />
	{/if}
</svg>
