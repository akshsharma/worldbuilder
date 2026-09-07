<script lang="ts">
	import './layout.css';
	import favicon from '$lib/assets/favicon.svg';
	import Blobs from '$lib/components/shell/Blobs.svelte';
	import TopRail from '$lib/components/shell/TopRail.svelte';
	import { page } from '$app/state';

	let { data, children } = $props();
	const activeWorldId = $derived(page.params.worldId ? Number(page.params.worldId) : null);
</script>

<svelte:head><link rel="icon" href={favicon} /><title>World Builder</title></svelte:head>

<Blobs />
<div
	class="relative z-[1] grid h-full min-h-0 w-full min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[54px_1fr]"
>
	<TopRail worlds={data.worlds} {activeWorldId} user={data.user} />
	<div class="flex min-h-0 min-w-0 flex-col">
		{@render children()}
	</div>
</div>
