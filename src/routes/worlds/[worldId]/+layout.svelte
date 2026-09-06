<script lang="ts">
	import { page } from '$app/state';
	import ChainRail from '$lib/components/shell/ChainRail.svelte';
	import Sidebar from '$lib/components/shell/Sidebar.svelte';
	import type { SidebarSpec } from '$lib/sidebar';

	let { data, children } = $props();
	const sidebar = $derived(
		((page.data as { sidebar?: SidebarSpec }).sidebar ?? {
			title: data.world.name,
			sub: '',
			block: { kind: 'none' }
		}) as SidebarSpec
	);
</script>

<svelte:head><title>{sidebar.title} · {data.world.name}</title></svelte:head>

<ChainRail worldId={data.world.id} counts={data.counts} states={data.states} />
<div class="grid min-h-0 flex-1 grid-cols-[264px_1fr] max-[1100px]:grid-cols-1">
	<div class="flex min-h-0 flex-col max-[1100px]:hidden">
		<Sidebar spec={sidebar} worldId={data.world.id} />
	</div>
	<main class="min-h-0 overflow-y-auto px-7 pt-6 pb-8">
		<div class="flex max-w-[1400px] flex-col gap-5">
			{@render children()}
		</div>
	</main>
</div>
