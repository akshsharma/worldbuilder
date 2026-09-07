<script lang="ts">
	import LandingHex from '$lib/components/LandingHex.svelte';
	import Logo from '$lib/components/ui/Logo.svelte';
	import { CHAIN } from '$lib/domain/entities';

	const features = [
		{
			eyebrow: 'Context-aware generation',
			title: 'Every NPC knows whose town it lives in.',
			body: 'Generation never happens in isolation. A faction is prompted with the kingdoms and gods that already exist; an NPC with its town’s dominant faction; an encounter with the NPC whose secret seeds the hook.'
		},
		{
			eyebrow: 'You stay the author',
			title: 'Fill the blanks, lock what you like.',
			body: 'Every entity is an ordinary form first. Type what you know, lock it, and generate only the empty fields. Candidates are shown side by side and nothing is written until you accept one.'
		},
		{
			eyebrow: 'Procedural maps',
			title: 'World to building, as editable data.',
			body: 'Hex-grid continents with rivers that flow downhill, organic or planned town layouts, and room-by-room building interiors. Deterministic from a seed, repaintable tile by tile, never a flat image.'
		},
		{
			eyebrow: 'Encounter builder',
			title: 'Balanced by the book, not by vibes.',
			body: 'XP budgets and multipliers come straight from the DMG tables. Pull creatures from the SRD catalog, attach an NPC as the boss, and watch the difficulty land in real time.'
		}
	];
	const steps = [
		[
			'1',
			'Name a world',
			'Genre tags and a line of tone are enough. The generator asks for more only when it needs it.'
		],
		[
			'2',
			'Seed the chain',
			'Start with the pantheon; everything downstream reads from it. Or build by hand in any order.'
		],
		[
			'3',
			'Run the table',
			'Voice notes, secrets, stat blocks and maps are one click apart when the session is live.'
		]
	];
</script>

<svelte:head>
	<title>Hollowmark · consistent 5e world building</title>
	<meta
		name="description"
		content="A 5e world-building assistant whose generated content stays consistent with itself — plus procedural maps at every scale."
	/>
</svelte:head>

<div class="flex-1 overflow-y-auto">
	<main
		class="mx-auto flex w-full max-w-[1120px] flex-col gap-[72px] px-6 pt-[64px] pb-[80px] max-[640px]:gap-[48px] max-[640px]:pt-[36px]"
	>
		<!-- Hero -->
		<section class="grid grid-cols-[1.05fr_1fr] items-center gap-[40px] max-[900px]:grid-cols-1">
			<div class="flex flex-col gap-[22px]">
				<div class="flex items-center gap-[12px]">
					<Logo size={40} /><span class="eyebrow"
						>Hollowmark · 5e world building · consistency first</span
					>
				</div>
				<h1 class="font-heading text-[54px] leading-[1.02] max-[640px]:text-[38px]">
					A world that remembers what it already said.
				</h1>
				<p class="max-w-[46ch] text-[15px] leading-[1.65] text-text-muted">
					Hollowmark is an AI-assisted setting generator for fifth-edition campaigns. Gods,
					calendars, history, kingdoms, factions, towns, NPCs and encounters are generated in
					dependency order, so every new piece fits the ones before it.
				</p>
				<div class="flex flex-wrap items-center gap-[10px]">
					<a
						href="/login?mode=signup"
						class="btn btn-primary !px-[18px] !py-[12px] !text-[13px] no-underline"
						>Create an account</a
					>
					<a href="/login" class="btn !px-[18px] !py-[12px] !text-[13px] no-underline">Sign in</a>
					<span class="mono text-[10.5px] text-text-dim">Free · your worlds are private to you</span
					>
				</div>
			</div>
			<div class="glass overflow-hidden p-[12px]" style="background: var(--color-map-canvas)">
				<LandingHex />
				<div class="mt-[10px] flex items-center justify-between px-[4px]">
					<span class="mono text-[10.5px] text-text-muted"
						>world map · seed 8241097 · 34×20 hexes</span
					>
					<span class="mono text-[10.5px]" style="color: var(--color-accent-2)"
						>procedural · no model calls</span
					>
				</div>
			</div>
		</section>

		<!-- Chain -->
		<section class="glass flex flex-col gap-[18px] p-[24px]">
			<div class="flex flex-wrap items-baseline justify-between gap-3">
				<span class="eyebrow">The dependency chain · context flows left to right</span>
				<span class="mono text-[10.5px] text-text-muted"
					>each module is prompted with everything to its left</span
				>
			</div>
			<div
				class="flex items-stretch gap-0 max-[900px]:grid max-[900px]:grid-cols-4 max-[640px]:grid-cols-2"
			>
				{#each CHAIN as c, i (c.key)}
					<div class="flex flex-1 flex-col gap-[6px] rounded-[var(--radius-row)] p-[10px]">
						<span class="text-[12.5px] font-medium">{c.label}</span>
						<span class="h-[3px] overflow-hidden rounded-[2px] bg-surface-hover"
							><span
								class="block h-full rounded-[2px]"
								style="width: {100 -
									i *
										9}%; background: linear-gradient(90deg, var(--color-accent-2), var(--color-accent))"
							></span></span
						>
					</div>
					{#if i < CHAIN.length - 1}<span
							class="mono flex w-[22px] items-center justify-center text-[10px] text-text-faint max-[900px]:hidden"
							>→</span
						>{/if}
				{/each}
			</div>
			<p class="max-w-[72ch] text-[12.5px] leading-[1.6] text-text-muted">
				A kingdom’s founding year lands inside a real era of your calendar. A faction’s patron is a
				god from your pantheon. A town’s notable tavern becomes the building you map room by room.
				The dashboard flags what’s inconsistent, and the next generation fixes it.
			</p>
		</section>

		<!-- Features -->
		<section class="grid grid-cols-2 gap-[16px] max-[900px]:grid-cols-1">
			{#each features as f (f.eyebrow)}
				<div class="glass-card flex flex-col gap-[10px] p-[22px]">
					<span class="eyebrow">{f.eyebrow}</span>
					<h2 class="font-heading text-[24px] leading-[1.2]">{f.title}</h2>
					<p class="text-[12.5px] leading-[1.65] text-text-muted">{f.body}</p>
				</div>
			{/each}
		</section>

		<!-- How it works -->
		<section class="flex flex-col gap-[18px]">
			<div class="flex flex-col gap-2">
				<span class="eyebrow">How it works</span>
				<h2 class="font-heading text-[30px] leading-[1.1]">Three steps to a table-ready setting</h2>
			</div>
			<div class="grid grid-cols-3 gap-[14px] max-[900px]:grid-cols-1">
				{#each steps as [n, title, body] (n)}
					<div class="glass-card flex flex-col gap-[8px] p-[18px]">
						<span class="font-heading text-[28px] leading-none" style="color: var(--color-accent)"
							>{n}</span
						>
						<span class="text-[13.5px] font-medium">{title}</span>
						<p class="text-[12.5px] leading-[1.6] text-text-muted">{body}</p>
					</div>
				{/each}
			</div>
		</section>

		<!-- Closing CTA -->
		<section
			class="glass flex flex-col items-start gap-[14px] p-[28px]"
			style="border-color: var(--color-accent-border); background: linear-gradient(135deg, var(--color-accent-tint), var(--color-surface-2))"
		>
			<span class="eyebrow">Private by default</span>
			<h2 class="font-heading text-[28px] leading-[1.15]">
				Your worlds belong to your account and no one else’s.
			</h2>
			<p class="max-w-[60ch] text-[12.5px] leading-[1.6] text-text-muted">
				Sign in with email, GitHub or Google. Generation is optional throughout: a DM with no
				interest in AI assistance can build an entire setting by hand and still get the maps, the XP
				math and the cross-links.
			</p>
			<div class="flex flex-wrap gap-[10px]">
				<a href="/login?mode=signup" class="btn btn-primary no-underline">Create an account</a>
				<a href="/login" class="btn btn-ghost no-underline">I already have one</a>
			</div>
		</section>

		<footer
			class="flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-[18px]"
		>
			<span class="mono text-[10.5px] text-text-dim"
				>Hollowmark · fifth-edition SRD content under its open license · not affiliated with Wizards
				of the Coast</span
			>
			<span class="mono text-[10.5px] text-text-dim">glass · light · fantasy themes ↑</span>
		</footer>
	</main>
</div>
