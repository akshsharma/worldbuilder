<script lang="ts">
	import { page } from '$app/state';
	import ChainRail from '$lib/components/shell/ChainRail.svelte';
	import Sidebar from '$lib/components/shell/Sidebar.svelte';
	import MobileTabBar from '$lib/components/shell/MobileTabBar.svelte';
	import type { SidebarSpec } from '$lib/sidebar';
	import { CHAIN } from '$lib/domain/entities';

	let { data, children } = $props();
	const nextRoute = $derived(
		CHAIN.find((c) => data.states[c.key] !== 'complete')?.route ?? 'pantheon'
	);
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
<div
	class="grid min-h-0 min-w-0 flex-1 grid-cols-[264px_minmax(0,1fr)] max-[1100px]:grid-cols-[minmax(0,1fr)]"
>
	<div class="flex min-h-0 flex-col max-[1100px]:hidden">
		<Sidebar spec={sidebar} worldId={data.world.id} />
	</div>
	<main
		class="min-h-0 min-w-0 overflow-x-hidden overflow-y-auto px-7 pt-6 pb-8 max-[640px]:px-4 max-[640px]:pt-4 max-[640px]:pb-[84px]"
	>
		<div class="flex max-w-[1400px] min-w-0 flex-col gap-5">
			{@render children()}
		</div>
	</main>
</div>
<MobileTabBar worldId={data.world.id} {nextRoute} />
