<script lang="ts">
	import { goto } from '$app/navigation';
	import { api } from '$lib/api';

	const GENRES = [
		'high fantasy',
		'grimdark',
		'sword & sorcery',
		'planar',
		'seafaring',
		'post-cataclysm',
		'political',
		'wilderness'
	];
	let step = $state(0);
	let name = $state('');
	let tags = $state<string[]>([]);
	let tone = $state('');
	let error = $state('');
	let busy = $state(false);

	function toggle(t: string) {
		tags = tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t];
	}
	async function create(next: 'pantheon' | 'dashboard') {
		if (!name.trim()) {
			error = 'Give the world a name.';
			step = 0;
			return;
		}
		busy = true;
		error = '';
		try {
			const w = await api<{ id: number }>('/api/worlds', {
				method: 'POST',
				body: { name: name.trim(), genreTags: tags, toneNotes: tone || null }
			});
			await goto(next === 'pantheon' ? `/worlds/${w.id}/pantheon/new` : `/worlds/${w.id}`, {
				invalidateAll: true
			});
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}
	const steps = ['identity', 'tone', 'seed the chain'];
</script>

<div class="flex-1 overflow-y-auto">
	<div class="mx-auto flex w-[820px] max-w-[94vw] flex-col gap-[22px] py-[48px]">
		<div class="flex items-center gap-3">
			{#each steps as s, i (s)}
				<button
					type="button"
					class="chip !px-[11px] !py-[5px] !text-[11px]"
					style={i === step
						? 'background: var(--color-surface-hover); color: var(--color-text-primary)'
						: ''}
					onclick={() => (step = i)}>{i + 1} · {s}</button
				>
				{#if i < steps.length - 1}<span class="h-px flex-1 bg-border"></span>{/if}
			{/each}
		</div>

		<section
			class="glass flex flex-col gap-[20px] p-[28px]"
			style="border-radius: 16px; backdrop-filter: blur(20px)"
		>
			{#if step === 0}
				<div class="flex flex-col gap-2">
					<h1 class="font-heading text-[30px] leading-[1.1]">Name your world</h1>
					<p class="text-[12.5px] text-text-muted">
						Everything else is optional — the generator will ask for what it needs when it needs it.
					</p>
				</div>
				<!-- svelte-ignore a11y_autofocus -->
				<input
					class="field-input !px-[14px] !py-[12px] font-heading !text-[18px] !font-normal"
					placeholder="World name…"
					bind:value={name}
					autofocus
					onkeydown={(e) => e.key === 'Enter' && (step = 1)}
				/>
				<div class="flex flex-col gap-[8px]">
					<span class="eyebrow">Genre tags</span>
					<div class="flex flex-wrap gap-[7px]">
						{#each GENRES as g (g)}
							<button
								type="button"
								class="chip !px-[11px] !py-[5px] font-body !text-[11.5px]"
								class:chip-violet={tags.includes(g)}
								onclick={() => toggle(g)}>{g}</button
							>
						{/each}
					</div>
				</div>
				<div class="flex justify-end">
					<button type="button" class="btn btn-primary" onclick={() => (step = 1)}
						>Next · tone</button
					>
				</div>
			{:else if step === 1}
				<div class="flex flex-col gap-2">
					<h1 class="font-heading text-[30px] leading-[1.1]">Set the tone</h1>
					<p class="text-[12.5px] text-text-muted">
						Free text. This is folded into every prompt: "grim, low-magic, Slavic-inspired" changes
						every deity, town and NPC downstream.
					</p>
				</div>
				<textarea class="field-input min-h-[66px]" placeholder="Tone notes…" bind:value={tone}
				></textarea>
				<div class="flex justify-between">
					<button type="button" class="btn btn-ghost" onclick={() => (step = 0)}>Back</button>
					<button type="button" class="btn btn-primary" onclick={() => (step = 2)}
						>Next · seed the chain</button
					>
				</div>
			{:else}
				<div class="flex flex-col gap-2">
					<h1 class="font-heading text-[30px] leading-[1.1]">Seed the chain</h1>
					<p class="max-w-[52ch] text-[12.5px] text-text-muted">
						The pantheon is the root: every calendar holy day, kingdom patron and faction creed
						pulls from it. Start there, or skip and build in any order by hand.
					</p>
				</div>
				<div class="glass-card flex flex-col gap-1 p-[14px]">
					<span class="text-[13px] font-medium">{name || 'Unnamed world'}</span>
					<span class="text-[11.5px] text-text-muted"
						>{tags.join(' · ') || 'no genre tags'}{tone ? ` — ${tone}` : ''}</span
					>
				</div>
				{#if error}<p class="text-[12px]" style="color: var(--color-danger)">{error}</p>{/if}
				<div class="flex flex-wrap items-center justify-between gap-2">
					<button type="button" class="btn btn-ghost" onclick={() => (step = 1)}>Back</button>
					<div class="flex gap-2">
						<button
							type="button"
							class="btn btn-ghost"
							disabled={busy}
							onclick={() => create('dashboard')}>Skip — I'll build by hand</button
						>
						<button
							type="button"
							class="btn btn-gradient"
							disabled={busy}
							onclick={() => create('pantheon')}
							>{busy ? 'Creating…' : 'Create world & start with the pantheon'}</button
						>
					</div>
				</div>
			{/if}
		</section>
	</div>
</div>
