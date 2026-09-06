<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { api } from '$lib/api';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Panel from '$lib/components/ui/Panel.svelte';

	let { data } = $props();
	const base = $derived(`/worlds/${data.world.id}`);
	let eraDraft = $state({ name: '', startYear: '', endYear: '', description: '' });
	let editingEra = $state<number | null>(null);
	let eraEdit = $state({ name: '', startYear: '', endYear: '', description: '' });
	let err = $state('');

	const spans = $derived.by(() => {
		const maxYear = Math.max(
			data.currentYear ?? 0,
			...data.eras.map((e) => e.endYear ?? e.startYear ?? 0),
			...data.events.map((e) => e.year ?? 0)
		);
		return data.eras.map((e) => {
			const start = e.startYear ?? 0;
			const end = e.endYear ?? maxYear;
			return { ...e, flex: Math.max(1, end - start), current: e.endYear == null };
		});
	});
	function refLabel(e: (typeof data.events)[number]): { label: string; href: string } | null {
		if (e.kingdomId)
			return {
				label: data.refs.kingdom.find((k) => k.id === e.kingdomId)?.name ?? 'Kingdom',
				href: `${base}/kingdoms/${e.kingdomId}`
			};
		if (e.factionId)
			return {
				label: data.refs.faction.find((k) => k.id === e.factionId)?.name ?? 'Faction',
				href: `${base}/factions/${e.factionId}`
			};
		if (e.deityId)
			return {
				label: data.refs.deity.find((k) => k.id === e.deityId)?.name ?? 'Deity',
				href: `${base}/pantheon/${e.deityId}`
			};
		if (e.eraId)
			return {
				label: data.refs.era.find((k) => k.id === e.eraId)?.name ?? 'Era',
				href: `${base}/history`
			};
		return null;
	}
	async function addEra() {
		err = '';
		try {
			await api(`/api/worlds/${data.world.id}/era`, {
				method: 'POST',
				body: {
					name: eraDraft.name,
					startYear: eraDraft.startYear === '' ? null : Number(eraDraft.startYear),
					endYear: eraDraft.endYear === '' ? null : Number(eraDraft.endYear),
					orderIndex: data.eras.length,
					description: eraDraft.description || null
				}
			});
			eraDraft = { name: '', startYear: '', endYear: '', description: '' };
			await invalidateAll();
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		}
	}
	function startEdit(e: (typeof data.eras)[number]) {
		editingEra = e.id;
		eraEdit = {
			name: e.name,
			startYear: e.startYear == null ? '' : String(e.startYear),
			endYear: e.endYear == null ? '' : String(e.endYear),
			description: e.description ?? ''
		};
	}
	async function saveEra(id: number) {
		err = '';
		try {
			await api(`/api/worlds/${data.world.id}/era/${id}`, {
				method: 'PATCH',
				body: {
					name: eraEdit.name,
					startYear: eraEdit.startYear === '' ? null : Number(eraEdit.startYear),
					endYear: eraEdit.endYear === '' ? null : Number(eraEdit.endYear),
					description: eraEdit.description || null
				}
			});
			editingEra = null;
			await invalidateAll();
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		}
	}
	async function deleteEra(id: number) {
		if (!confirm('Delete this era? Its events stay, with era unset.')) return;
		await api(`/api/worlds/${data.world.id}/era/${id}`, { method: 'DELETE' });
		await invalidateAll();
	}
</script>

<PageHeader
	title="History"
	sub="{data.eras.length} eras · {data.events.length} events · {data.currentYear != null
		? `every year validated against the calendar (current year ${data.currentYear.toLocaleString()})`
		: 'no calendar yet — years are unvalidated'}"
>
	<a href="{base}/history/new?manual=1" class="btn no-underline">Add event manually</a>
	<a href="{base}/history/new" class="btn btn-gradient no-underline">Generate event</a>
</PageHeader>

<Panel>
	{#if spans.length}
		<div class="flex gap-[6px]">
			{#each spans as e (e.id)}
				<button
					type="button"
					class="glass-card flex min-w-0 flex-col gap-[3px] p-[10px] text-left hover:bg-surface-hover"
					style="flex: {e.flex} 1 0; {e.current
						? 'background: var(--color-accent-tint); border-color: var(--color-accent-border)'
						: ''}"
					onclick={() => startEdit(e)}
				>
					<span class="truncate text-[12.5px] font-medium">{e.name}</span>
					<span class="mono text-[10.5px] text-text-faint"
						>{e.startYear ?? '?'} – {e.endYear ?? 'now'}</span
					>
				</button>
			{/each}
		</div>
	{:else}
		<p class="text-[12px] text-text-dim">
			No eras yet. Add one below — events can still be dated without an era.
		</p>
	{/if}

	{#if editingEra !== null}
		<div
			class="glass-card grid grid-cols-[1fr_90px_90px_2fr_auto_auto_auto] items-center gap-[8px] p-[12px] max-[1100px]:grid-cols-2 max-[640px]:grid-cols-1"
		>
			<input class="field-input" bind:value={eraEdit.name} placeholder="Era name" />
			<input class="field-input" type="number" bind:value={eraEdit.startYear} placeholder="start" />
			<input class="field-input" type="number" bind:value={eraEdit.endYear} placeholder="end" />
			<input class="field-input" bind:value={eraEdit.description} placeholder="Description" />
			<button type="button" class="btn btn-sm btn-primary" onclick={() => saveEra(editingEra!)}
				>Save</button
			>
			<button type="button" class="btn btn-sm btn-ghost" onclick={() => (editingEra = null)}
				>Cancel</button
			>
			<button
				type="button"
				class="btn btn-sm btn-ghost"
				style="color: var(--color-danger)"
				onclick={() => deleteEra(editingEra!)}>Delete</button
			>
		</div>
	{/if}

	<div class="mt-1 ml-[4px] flex flex-col gap-[18px] border-l border-border pl-[18px]">
		{#each data.events as e, i (e.id)}
			{@const ref = refLabel(e)}
			{@const late = data.currentYear != null && e.year != null && e.year > data.currentYear}
			<div class="relative">
				<span
					class="absolute top-[5px] -left-[25px] h-[9px] w-[9px] rounded-full"
					style="background: {i % 2 === 0
						? 'var(--color-accent)'
						: 'var(--color-accent-2)'}; box-shadow: 0 0 0 2px var(--color-bg)"
				></span>
				<div class="flex flex-wrap items-baseline gap-3">
					<span
						class="mono w-[78px] text-[11px] text-text-muted"
						style={late ? 'color: var(--color-danger)' : ''}>{e.year ?? '—'}{late ? ' !' : ''}</span
					>
					<a
						href="{base}/history/{e.id}"
						class="text-[13.5px] font-medium text-text-primary no-underline hover:underline"
						>{e.name}</a
					>
					{#if ref}<a href={ref.href} class="chip no-underline hover:brightness-110"
							>{ref.label} ↗</a
						>{/if}
					{#if e.generated}<span class="chip chip-violet">ctx ✓</span>{/if}
				</div>
				{#if e.description}<p
						class="mt-[4px] ml-[90px] max-w-[74ch] text-[12px] leading-[1.6] text-text-muted"
					>
						{e.description}
					</p>{/if}
			</div>
		{/each}
		{#if data.events.length === 0}<p class="text-[12px] text-text-dim">No events yet.</p>{/if}
	</div>
</Panel>

<Panel eyebrow="Add era">
	<div
		class="grid grid-cols-[1fr_90px_90px_2fr_auto] items-center gap-[8px] max-[1100px]:grid-cols-2 max-[640px]:grid-cols-1"
	>
		<input class="field-input" bind:value={eraDraft.name} placeholder="Era name" />
		<input class="field-input" type="number" bind:value={eraDraft.startYear} placeholder="start" />
		<input
			class="field-input"
			type="number"
			bind:value={eraDraft.endYear}
			placeholder="end (blank = ongoing)"
		/>
		<input
			class="field-input"
			bind:value={eraDraft.description}
			placeholder="One line on what defined this age"
		/>
		<button type="button" class="btn btn-primary" disabled={!eraDraft.name} onclick={addEra}
			>Add era</button
		>
	</div>
	{#if err}<p class="text-[12px]" style="color: var(--color-danger)">{err}</p>{/if}
</Panel>
