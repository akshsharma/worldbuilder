<script lang="ts">
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import EntityForm from '$lib/components/ui/EntityForm.svelte';
	let { data } = $props();
</script>

<PageHeader
	title="New NPC"
	sub="Pick a town first if you can — the generator will pull that town's factions and neighbors."
>
	<a href="/worlds/{data.world.id}/npcs" class="btn btn-ghost no-underline">Back to NPCs</a>
</PageHeader>
<section class="glass p-[20px]">
	<EntityForm
		type="npc"
		worldId={data.world.id}
		row={data.prefill}
		refs={data.refs}
		llmEnabled={data.llmEnabled}
	/>
</section>
