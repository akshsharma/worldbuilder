<script lang="ts">
	import Panel from '$lib/components/ui/Panel.svelte';
	import { CHAIN } from '$lib/domain/entities';
	import { relativeTime, fmt } from '$lib/api';

	let { data } = $props();
	const base = $derived(`/worlds/${data.world.id}`);
	const nextText = $derived.by(() => {
		if (!data.next) return null;
		const ctx = data.upstream.filter((u) => u.count > 0).map((u) => `${u.label} · ${u.count}`);
		const verb = data.next.state === 'empty' ? 'Generate' : 'Extend';
		return {
			title: `${verb} ${data.next.label.toLowerCase()}`,
			body: ctx.length
				? `Each ${data.next.label.toLowerCase()} candidate will be prompted with ${ctx.map((c) => c.split(' · ')[0]).join(', ')} so names, dates and allegiances line up with what already exists.`
				: `${data.next.label} is the root of the chain: it pulls only the world's genre tags and tone notes.`,
			chips: ctx
		};
	});
	const monthName = $derived(data.calendar?.months?.[0]?.name ?? null);
</script>

<header class="flex flex-wrap items-start justify-between gap-4">
	<div class="flex min-w-0 flex-col gap-[10px]">
		<div class="flex flex-wrap items-baseline gap-3">
			<h1 class="font-heading text-[34px] leading-[1.1] max-[640px]:text-[27px]">
				{data.world.name}
			</h1>
			<span class="chip">world_id {data.world.id}</span>
		</div>
		<div class="flex flex-wrap items-center gap-[8px]">
			{#each data.world.genreTags ?? [] as t (t)}<span class="chip font-body !text-[11.5px]"
					>{t}</span
				>{/each}
			{#if data.world.toneNotes}<span class="text-[12px] text-text-muted"
					>{data.world.toneNotes}</span
				>{/if}
			{#if !(data.world.genreTags?.length || data.world.toneNotes)}<span
					class="text-[12px] text-text-dim">No genre tags or tone notes yet.</span
				>{/if}
		</div>
	</div>
	<div class="flex flex-col items-end gap-[8px]">
		<span class="eyebrow">Current date</span>
		<span class="font-heading text-[17px] !font-normal"
			>{data.calendar
				? `Year ${fmt(data.calendar.currentYear)}${monthName ? ` · ${monthName}` : ''}`
				: 'No calendar yet'}</span
		>
		<a href="{base}/calendar" class="btn btn-sm no-underline">Open calendar</a>
	</div>
</header>

<Panel eyebrow="Dependency chain · context flows left to right">
	{#snippet right()}<span class="mono text-[10.5px] text-text-muted"
			>{data.populated} of 8 modules populated</span
		>{/snippet}
	<div
		class="flex items-stretch gap-0 max-[1100px]:grid max-[1100px]:grid-cols-4 max-[640px]:grid-cols-2"
	>
		{#each CHAIN as c, i (c.key)}
			<a
				href="{base}/{c.route}"
				class="flex min-w-0 flex-1 flex-col gap-[6px] rounded-[var(--radius-row)] p-[10px] text-text-primary no-underline transition-colors hover:bg-surface-hover"
			>
				<span class="text-[12px] font-medium" class:text-text-dim={data.counts[c.key] === 0}
					>{c.label}</span
				>
				<span class="font-heading text-[24px] leading-none">{data.counts[c.key]}</span>
				<span class="h-[3px] overflow-hidden rounded-[2px] bg-surface-hover"
					><span
						class="block h-full rounded-[2px]"
						style="width: {data.fills[c.key]}%; background: {data.states[c.key] === 'complete'
							? 'var(--color-accent-2)'
							: 'var(--color-accent)'}"
					></span></span
				>
			</a>
			{#if i < CHAIN.length - 1}<span
					class="mono flex w-[22px] items-center justify-center text-[10px] text-text-faint max-[1100px]:hidden"
					>→</span
				>{/if}
		{/each}
	</div>
</Panel>

<div class="grid grid-cols-[1.15fr_0.85fr] gap-5 max-[1100px]:grid-cols-1">
	<Panel tint="violet" eyebrow="Suggested next step">
		{#if nextText && data.next}
			<h2 class="font-heading text-[24px] leading-[1.2] !font-normal">{nextText.title}</h2>
			<p class="max-w-[52ch] text-[12.5px] leading-[1.6] text-text-muted">{nextText.body}</p>
			<div class="flex flex-wrap gap-[6px]">
				{#each nextText.chips as c (c)}<span class="chip">{c}</span>{/each}
			</div>
			<div class="mt-1 flex gap-2">
				<a
					href="{base}/{data.next.route}{data.next.key === 'calendar' ? '' : '/new'}"
					class="btn btn-primary no-underline">{nextText.title}</a
				>
				<a href="{base}/{data.next.route}" class="btn no-underline">Review context first</a>
			</div>
		{:else}
			<h2 class="font-heading text-[24px] leading-[1.2] !font-normal">Every module is populated</h2>
			<p class="max-w-[52ch] text-[12.5px] leading-[1.6] text-text-muted">
				Deepen what exists: regenerate a thin description, add faction stances, or build an
				encounter from an NPC's secret.
			</p>
		{/if}
	</Panel>

	<Panel eyebrow="Maps · 5 scales">
		{#snippet right()}<span class="mono text-[10.5px]" style="color: var(--color-accent-2)"
				>procedural</span
			>{/snippet}
		<div class="grid grid-cols-2 gap-[10px] max-[640px]:grid-cols-1">
			<a
				href="{base}/maps/hex"
				class="relative col-span-2 h-[132px] overflow-hidden rounded-[var(--radius-card)] border border-border no-underline hover:brightness-110"
				style="background: repeating-linear-gradient(60deg, #16233d 0 14px, #1d3255 14px 16px), #16233d"
			>
				<span
					class="absolute inset-0"
					style="background: radial-gradient(ellipse at 55% 45%, #3e4c30 0 22%, #294032 23% 36%, transparent 60%)"
				></span>
				<span
					class="overlay mono absolute bottom-3 left-3 rounded-full px-[10px] py-[4px] text-[10.5px] text-text-primary"
					>World · {data.maps.world + data.maps.continent + data.maps.region} map{data.maps.world +
						data.maps.continent +
						data.maps.region ===
					1
						? ''
						: 's'}</span
				>
			</a>
			<a
				href="{base}/maps/town"
				class="relative h-[92px] overflow-hidden rounded-[var(--radius-card)] border border-border no-underline hover:brightness-110"
				style="background: #141721"
			>
				<span
					class="absolute inset-0 opacity-70"
					style="background: linear-gradient(90deg, transparent 48%, rgba(233,235,244,.16) 48% 52%, transparent 52%), linear-gradient(0deg, transparent 58%, rgba(233,235,244,.16) 58% 62%, transparent 62%)"
				></span>
				<span
					class="overlay mono absolute bottom-3 left-3 rounded-full px-[10px] py-[4px] text-[10.5px] text-text-primary"
					>Towns · {data.maps.town}</span
				>
			</a>
			<a
				href="{base}/maps/building"
				class="relative h-[92px] overflow-hidden rounded-[var(--radius-card)] border border-border no-underline hover:brightness-110"
				style="background: #171a24"
			>
				<span class="absolute inset-[12px] rounded-[3px] border border-[rgba(233,235,244,.28)]"
				></span>
				<span class="absolute top-[12px] bottom-[12px] left-[46%] w-px bg-[rgba(233,235,244,.28)]"
				></span>
				<span
					class="overlay mono absolute bottom-3 left-3 rounded-full px-[10px] py-[4px] text-[10.5px] text-text-primary"
					>Buildings · {data.maps.buildingsTotal}</span
				>
			</a>
		</div>
	</Panel>
</div>

<div class="grid grid-cols-2 gap-5 max-[1100px]:grid-cols-1">
	<Panel eyebrow="Generation log">
		{#if data.log.length === 0}
			<p class="text-[12px] text-text-dim">
				Nothing generated yet. Accepted candidates land here with the context they were built from.
			</p>
		{/if}
		<div class="flex flex-col">
			{#each data.log as row (row.id)}
				<a
					href="{base}/{row.href}"
					class="grid grid-cols-[64px_1fr_auto_56px] items-center gap-3 rounded-[6px] border-b border-border-soft px-1 py-[8px] text-text-primary no-underline last:border-0 hover:bg-surface-hover"
				>
					<span class="mono truncate text-[10.5px] text-text-faint"
						>{row.entityType.replace('historical_', '')}</span
					>
					<span class="truncate text-[12.5px]">{row.name}</span>
					<span
						class="chip !px-[7px] !py-[1px] !text-[9.5px]"
						class:chip-teal={row.userEdited}
						class:chip-violet={!row.userEdited}>{row.userEdited ? 'edited' : 'ai'}</span
					>
					<span class="mono text-right text-[10.5px] text-text-faint"
						>{relativeTime(row.generatedAt)}</span
					>
				</a>
			{/each}
		</div>
	</Panel>
	<Panel eyebrow="Jump back in">
		{#if data.recents.length === 0}
			<p class="text-[12px] text-text-dim">
				Recent NPCs, encounters, eras and maps will appear here.
			</p>
		{/if}
		<div class="grid grid-cols-2 gap-[10px] max-[640px]:grid-cols-1">
			{#each data.recents as r (r.href)}
				<a
					href="{base}/{r.href}"
					class="glass-card flex flex-col gap-[3px] p-[12px] text-text-primary no-underline transition-colors hover:bg-surface-hover"
				>
					<span class="truncate text-[12.5px] font-medium">{r.title}</span>
					<span class="text-[11px] text-text-muted">{r.sub}</span>
				</a>
			{/each}
		</div>
	</Panel>
</div>
