<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import { api } from '$lib/api';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Panel from '$lib/components/ui/Panel.svelte';
	import EntityForm from '$lib/components/ui/EntityForm.svelte';
	import DetailView from '$lib/components/ui/DetailView.svelte';
	let { data } = $props();
	let editing = $state(page.url.searchParams.get('edit') === '1');
	async function remove() {
		if (!confirm(`Delete ${data.row.name}?`)) return;
		await api(`/api/worlds/${data.world.id}/event/${data.row.id}`, { method: 'DELETE' });
		goto(`/worlds/${data.world.id}/history`);
	}
</script>

<PageHeader title={data.row.name} eyebrow="Event · year {data.row.year ?? '—'}">
	<a href="/worlds/{data.world.id}/history" class="btn btn-ghost no-underline">Timeline</a>
	<button type="button" class="btn" onclick={() => (editing = !editing)}
		>{editing ? 'View' : 'Edit'}</button
	>
	<button type="button" class="btn btn-ghost" style="color: var(--color-danger)" onclick={remove}
		>Delete</button
	>
</PageHeader>
{#if editing}
	{#key data.row.id}<section class="glass p-[20px]">
			<EntityForm
				type="event"
				worldId={data.world.id}
				row={data.row}
				refs={data.refs}
				llmEnabled={data.llmEnabled}
				onCancel={() => (editing = false)}
				afterSave={async () => {
					editing = false;
					await invalidateAll();
				}}
			/>
		</section>{/key}
{:else}
	<Panel><DetailView type="event" row={data.row} refs={data.refs} worldId={data.world.id} /></Panel>
{/if}
