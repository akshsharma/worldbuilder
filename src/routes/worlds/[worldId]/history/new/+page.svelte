<script lang="ts">
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import EntityForm from '$lib/components/ui/EntityForm.svelte';
	let { data } = $props();
</script>

<PageHeader title="New event" sub="Fill what you know, lock what you want kept, generate the rest.">
	<a href="/worlds/{data.world.id}/history" class="btn btn-ghost no-underline">Back to history</a>
</PageHeader>
<section class="glass p-[20px]">
	<EntityForm type="event" worldId={data.world.id} refs={data.refs} llmEnabled={data.llmEnabled} />
</section>
