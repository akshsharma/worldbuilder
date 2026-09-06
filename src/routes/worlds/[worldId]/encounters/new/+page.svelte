<script lang="ts">
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import EntityForm from '$lib/components/ui/EntityForm.svelte';
	let { data } = $props();
</script>

<PageHeader
	title="New encounter"
	sub="Party level, size and difficulty set the XP budget. Creatures are added in the builder after saving."
>
	<a href="/worlds/{data.world.id}/encounters" class="btn btn-ghost no-underline"
		>Back to encounters</a
	>
</PageHeader>
<section class="glass p-[20px]">
	<EntityForm
		type="encounter"
		worldId={data.world.id}
		row={data.prefill}
		refs={data.refs}
		llmEnabled={data.llmEnabled}
	/>
</section>
