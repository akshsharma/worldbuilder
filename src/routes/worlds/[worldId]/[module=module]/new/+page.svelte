<script lang="ts">
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import EntityForm from '$lib/components/ui/EntityForm.svelte';
	let { data } = $props();
</script>

<PageHeader
	title="New {data.def.label.toLowerCase()}"
	sub={data.manual
		? 'Manual entry. Generation stays one click away for any field you leave blank.'
		: 'Fill what you know, lock what you want kept, generate the rest.'}
>
	<a href="/worlds/{data.world.id}/{data.def.route}" class="btn btn-ghost no-underline"
		>Back to {data.def.plural.toLowerCase()}</a
	>
</PageHeader>
<section class="glass p-[20px]">
	<EntityForm
		type={data.def.type}
		worldId={data.world.id}
		refs={data.refs}
		llmEnabled={data.llmEnabled}
	/>
</section>
