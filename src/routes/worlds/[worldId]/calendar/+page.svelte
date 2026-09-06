<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { api } from '$lib/api';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Panel from '$lib/components/ui/Panel.svelte';

	let { data } = $props();
	type Month = { name: string; days: number; season?: string };
	// Drafts are seeded from the loaded calendar once; saving reloads the page data.
	// svelte-ignore state_referenced_locally
	let editing = $state(!data.calendar);
	// svelte-ignore state_referenced_locally
	let name = $state(data.calendar?.name ?? 'Common Reckoning');
	// svelte-ignore state_referenced_locally
	let daysPerWeek = $state(data.calendar?.daysPerWeek ?? 7);
	// svelte-ignore state_referenced_locally
	let weekDayNames = $state<string>((data.calendar?.weekDayNames ?? []).join(', '));
	// svelte-ignore state_referenced_locally
	let currentYear = $state(data.calendar?.currentYear ?? 1);
	// svelte-ignore state_referenced_locally
	let months = $state<Month[]>(
		data.calendar?.months?.length ? structuredClone(data.calendar.months) : defaultMonths()
	);
	// svelte-ignore state_referenced_locally
	let notes = $state(data.calendar?.notes ?? '');
	let err = $state('');
	let busy = $state(false);
	let hd = $state({ name: '', deityId: '', monthIndex: 0, day: 1, description: '' });

	function defaultMonths(): Month[] {
		return [
			'Frostwane',
			'Thawmarch',
			'Seedtide',
			'Greening',
			'Highsun',
			'Harvestmoon',
			'Fallowfall',
			'Deepwinter'
		].map((n, i) => ({
			name: n,
			days: [30, 30, 31, 30, 31, 30, 30, 28][i],
			season: ['winter', 'spring', 'spring', 'summer', 'summer', 'autumn', 'autumn', 'winter'][i]
		}));
	}
	async function save() {
		busy = true;
		err = '';
		try {
			await api(`/api/worlds/${data.world.id}/calendar`, {
				method: 'PUT',
				body: {
					name,
					daysPerWeek,
					weekDayNames: weekDayNames
						.split(',')
						.map((s) => s.trim())
						.filter(Boolean),
					months,
					currentYear,
					notes: notes || null
				}
			});
			editing = false;
			await invalidateAll();
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}
	async function addHolyDay() {
		err = '';
		try {
			await api(`/api/worlds/${data.world.id}/calendar/holy-days`, {
				method: 'POST',
				body: {
					...hd,
					deityId: hd.deityId ? Number(hd.deityId) : null,
					description: hd.description || null
				}
			});
			hd = { name: '', deityId: '', monthIndex: 0, day: 1, description: '' };
			await invalidateAll();
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		}
	}
	async function removeHolyDay(id: number) {
		await api(`/api/worlds/${data.world.id}/calendar/holy-days/${id}`, { method: 'DELETE' });
		await invalidateAll();
	}
	const totalDays = $derived(months.reduce((n, m) => n + (Number(m.days) || 0), 0));
	const deityName = (id: number | null) => data.deities.find((d) => d.id === id)?.name ?? null;
</script>

<PageHeader
	title={data.calendar?.name ?? 'Calendar'}
	sub={data.calendar
		? `${data.calendar.months.length} months · ${data.calendar.daysPerWeek}-day weeks · current year ${data.calendar.currentYear?.toLocaleString()} · ${data.calendar.holyDays.filter((h) => h.deityId).length} holy days linked to deities`
		: 'No calendar yet. Define months so history events and holy days have real dates to validate against.'}
>
	<button type="button" class="btn" onclick={() => (editing = !editing)}
		>{editing ? 'Cancel' : 'Edit months'}</button
	>
</PageHeader>

{#if editing}
	<Panel eyebrow="Calendar definition">
		<div class="grid grid-cols-4 gap-[12px] max-[1100px]:grid-cols-2 max-[640px]:grid-cols-1">
			<label class="col-span-2 flex flex-col gap-1"
				><span class="text-[11.5px] font-medium">Name</span><input
					class="field-input"
					bind:value={name}
				/></label
			>
			<label class="flex flex-col gap-1"
				><span class="text-[11.5px] font-medium">Days per week</span><input
					class="field-input"
					type="number"
					min="1"
					bind:value={daysPerWeek}
				/></label
			>
			<label class="flex flex-col gap-1"
				><span class="text-[11.5px] font-medium">Current year</span><input
					class="field-input"
					type="number"
					bind:value={currentYear}
				/></label
			>
			<label class="col-span-2 flex flex-col gap-1"
				><span class="text-[11.5px] font-medium">Week day names (comma separated)</span><input
					class="field-input"
					bind:value={weekDayNames}
					placeholder="Sunsday, Moonsday, …"
				/></label
			>
			<label class="col-span-2 flex flex-col gap-1"
				><span class="text-[11.5px] font-medium">Notes</span><input
					class="field-input"
					bind:value={notes}
				/></label
			>
		</div>
		<div class="flex flex-col gap-[6px]">
			<span class="eyebrow">Months · {totalDays} days / year</span>
			{#each months as m, i (i)}
				<div class="grid grid-cols-[1fr_90px_120px_auto] gap-[6px]">
					<input class="field-input" bind:value={m.name} placeholder="Month name" />
					<input class="field-input" type="number" min="1" bind:value={m.days} />
					<input class="field-input" bind:value={m.season} placeholder="season" />
					<button
						type="button"
						class="btn btn-sm btn-ghost"
						onclick={() => (months = months.filter((_, k) => k !== i))}>×</button
					>
				</div>
			{/each}
			<button
				type="button"
				class="btn btn-sm btn-dashed self-start"
				onclick={() => (months = [...months, { name: '', days: 30 }])}>+ Add month</button
			>
		</div>
		{#if err}<p class="text-[12px]" style="color: var(--color-danger)">{err}</p>{/if}
		<div class="flex justify-end">
			<button type="button" class="btn btn-primary" disabled={busy} onclick={save}
				>{busy ? 'Saving…' : 'Save calendar'}</button
			>
		</div>
	</Panel>
{/if}

{#if data.calendar}
	<div class="grid grid-cols-4 gap-[14px] max-[1100px]:grid-cols-2 max-[640px]:grid-cols-1">
		{#each data.calendar.months as m, mi (mi)}
			{@const hds = data.calendar.holyDays.filter((h) => h.monthIndex === mi)}
			<div class="glass-card flex flex-col gap-[10px] p-[14px]">
				<div class="flex items-baseline justify-between">
					<span class="font-heading text-[15px] !font-normal">{m.name}</span><span
						class="mono text-[10.5px] text-text-faint"
						>{m.days}d{m.season ? ` · ${m.season}` : ''}</span
					>
				</div>
				<div
					class="grid gap-[3px]"
					style="grid-template-columns: repeat({data.calendar.daysPerWeek ?? 7}, minmax(0, 1fr))"
				>
					{#each Array.from({ length: m.days }, (_, d) => d + 1) as d (d)}
						{@const h = hds.find((x) => x.day === d)}
						<span
							class="aspect-square rounded-[4px] bg-surface-hover"
							style={h
								? 'background: oklch(0.72 0.14 290 / .55); border: 1px solid var(--color-accent)'
								: ''}
							title={h
								? `${h.name}${h.deityId ? ` · ${deityName(h.deityId)}` : ''}`
								: `${m.name} ${d}`}
						></span>
					{/each}
				</div>
				<div class="flex flex-col gap-[3px] text-[11px] text-text-muted">
					{#if hds.length === 0}<span>no holy days</span>{/if}
					{#each hds as h (h.id)}
						<span class="flex justify-between gap-2"
							><span
								>{h.name}{h.deityId ? ` · ${deityName(h.deityId)}` : ''}
								<span class="mono text-text-faint">d{h.day}</span></span
							><button
								type="button"
								class="opacity-50 hover:opacity-100"
								onclick={() => removeHolyDay(h.id)}
								aria-label="Remove">×</button
							></span
						>
					{/each}
				</div>
			</div>
		{/each}
	</div>

	<Panel eyebrow="Add holy day">
		<div
			class="grid grid-cols-[1fr_1fr_140px_90px_auto] items-end gap-[8px] max-[1100px]:grid-cols-2 max-[640px]:grid-cols-1"
		>
			<label class="flex flex-col gap-1"
				><span class="text-[11.5px] font-medium">Name</span><input
					class="field-input"
					bind:value={hd.name}
					placeholder="Feast of Embers"
				/></label
			>
			<label class="flex flex-col gap-1"
				><span class="text-[11.5px] font-medium">Deity</span><select
					class="field-input"
					bind:value={hd.deityId}
					><option value="">— none —</option>{#each data.deities as d (d.id)}<option
							value={String(d.id)}>{d.name}</option
						>{/each}</select
				></label
			>
			<label class="flex flex-col gap-1"
				><span class="text-[11.5px] font-medium">Month</span><select
					class="field-input"
					bind:value={hd.monthIndex}
					>{#each data.calendar.months as m, i (i)}<option value={i}>{m.name}</option
						>{/each}</select
				></label
			>
			<label class="flex flex-col gap-1"
				><span class="text-[11.5px] font-medium">Day</span><input
					class="field-input"
					type="number"
					min="1"
					bind:value={hd.day}
				/></label
			>
			<button type="button" class="btn btn-primary" disabled={!hd.name} onclick={addHolyDay}
				>Add</button
			>
		</div>
		{#if err && !editing}<p class="text-[12px]" style="color: var(--color-danger)">{err}</p>{/if}
	</Panel>
{/if}
