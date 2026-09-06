<script lang="ts">
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import NpcScreen from '$lib/components/NpcScreen.svelte';
	let { data } = $props();
</script>

<PageHeader
	title="NPCs"
	sub="Each NPC knows its town's dominant faction, its own faction's goals, and which god it swears by."
>
	<a href="/worlds/{data.world.id}/npcs/new?manual=1" class="btn no-underline">Add manually</a>
	<a href="/worlds/{data.world.id}/npcs/new" class="btn btn-gradient no-underline">Generate</a>
</PageHeader>
<NpcScreen {data} />
