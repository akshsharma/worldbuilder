<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import { api, fmt } from '$lib/api';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Panel from '$lib/components/ui/Panel.svelte';
	import EntityForm from '$lib/components/ui/EntityForm.svelte';
	import DetailView from '$lib/components/ui/DetailView.svelte';
	import SrdPicker from '$lib/components/ui/SrdPicker.svelte';
	import StatBlockCard from '$lib/components/ui/StatBlockCard.svelte';
	import { CR_OPTIONS, computeEncounterXp } from '$lib/domain/xp';
	import { DIFFICULTIES, CREATURE_ROLES, type Difficulty } from '$lib/domain/types';

	let { data } = $props();
	const base = $derived(`/worlds/${data.world.id}`);
	const apiBase = $derived(`/api/worlds/${data.world.id}/encounter/${data.row.id}`);
	let editing = $state(page.url.searchParams.get('edit') === '1');
	let err = $state('');
	let busy = $state(false);
	let draft = $state({ name: '', quantity: 1, challengeRating: '1', role: 'minion' as string });
	let bossNpc = $state('');
	let showPicker = $state(true);
	let openStat = $state<number | null>(null);

	// Live XP math on the client mirrors the server's recompute (same pure function).
	const xp = $derived(
		computeEncounterXp(
			data.creatures.map((c) => ({
				challengeRating: c.challengeRating,
				quantity: c.quantity ?? 1,
				role: c.role
			})),
			data.row.partyLevel,
			data.row.partySize,
			(data.row.difficulty ?? 'medium') as Difficulty
		)
	);
	const maxXp = $derived(Math.max(xp.thresholds.deadly * 1.15, xp.adjustedXp * 1.05, 1));
	const pct = (v: number) => `${Math.min(100, (v / maxXp) * 100).toFixed(1)}%`;
	const statBlockOf = (id: number | null) => data.statBlocks.find((b) => b.id === id) ?? null;
	const remainingXp = $derived(Math.max(0, xp.budget - xp.adjustedXp));

	async function run(fn: () => Promise<unknown>) {
		err = '';
		busy = true;
		try {
			await fn();
			await invalidateAll();
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}
	const setDifficulty = (d: Difficulty) =>
		run(() => api(apiBase, { method: 'PATCH', body: { difficulty: d } }));
	const addCreature = () =>
		run(async () => {
			await api(`${apiBase}/creatures`, {
				method: 'POST',
				body: { ...draft, challengeRating: draft.challengeRating || null, role: draft.role || null }
			});
			draft = { name: '', quantity: 1, challengeRating: '1', role: 'minion' };
		});
	const addBoss = () =>
		run(async () => {
			const n = data.npcsWithStats.find((x) => x.id === Number(bossNpc));
			if (!n) return;
			await api(`${apiBase}/creatures`, {
				method: 'POST',
				body: {
					name: n.name,
					quantity: 1,
					role: 'boss',
					statBlockId: n.statBlockId,
					challengeRating: n.cr
				}
			});
			bossNpc = '';
		});
	const addSrd = (
		r: { name: string; statBlockId: number; challengeRating: string | null },
		qty: number
	) =>
		run(async () => {
			const crNum = r.challengeRating?.includes('/')
				? Number(r.challengeRating.split('/')[0]) / Number(r.challengeRating.split('/')[1])
				: Number(r.challengeRating);
			const role = crNum >= data.row.partyLevel ? 'boss' : 'minion';
			await api(`${apiBase}/creatures`, {
				method: 'POST',
				body: { name: r.name, quantity: qty, role, statBlockId: r.statBlockId }
			});
		});
	const patchCreature = (id: number, body: Record<string, unknown>) =>
		run(() => api(`${apiBase}/creatures/${id}`, { method: 'PATCH', body }));
	const removeCreature = (id: number) =>
		run(() => api(`${apiBase}/creatures/${id}`, { method: 'DELETE' }));
	async function remove() {
		if (!confirm(`Delete ${data.row.name}?`)) return;
		await api(apiBase, { method: 'DELETE' });
		goto(`${base}/encounters`);
	}
	const townName = $derived(
		data.row.townId ? data.refs.town.find((t) => t.id === data.row.townId)?.name : null
	);
	const factionName = $derived(
		data.row.factionId ? data.refs.faction.find((f) => f.id === data.row.factionId)?.name : null
	);
	const ROLE_TONE: Record<string, string> = { boss: 'chip-violet', minion: 'chip-teal' };
	const crLabel = (cr: string | null) =>
		cr === '0.125' ? '1/8' : cr === '0.25' ? '1/4' : cr === '0.5' ? '1/2' : (cr ?? '—');
</script>

<PageHeader
	title={data.row.name}
	eyebrow="Encounter · enc_{data.row.id}"
	sub={[
		townName,
		factionName,
		data.hookNpc ? `hook seeded from ${data.hookNpc.name}'s secret` : null
	]
		.filter(Boolean)
		.join(' · ') || 'No town, faction or NPC linked yet'}
>
	<span class="chip font-body !text-[11.5px]"
		>party {data.row.partySize} × level {data.row.partyLevel}</span
	>
	<div
		class="flex items-center gap-[4px] rounded-[var(--radius-control)] border border-border bg-surface-2 p-[3px]"
	>
		{#each DIFFICULTIES as d (d)}
			<button
				type="button"
				class="mono rounded-[6px] px-[9px] py-[4px] text-[11px]"
				class:bg-surface-hover={data.row.difficulty === d}
				class:text-text-dim={data.row.difficulty !== d}
				onclick={() => setDifficulty(d)}>{d}</button
			>
		{/each}
	</div>
	<button type="button" class="btn" onclick={() => (editing = !editing)}
		>{editing ? 'View' : 'Edit'}</button
	>
	<button type="button" class="btn btn-ghost" style="color: var(--color-danger)" onclick={remove}
		>Delete</button
	>
</PageHeader>

<Panel eyebrow="XP budget · DMG tables, computed not generated">
	{#snippet right()}<span class="mono text-[10.5px] text-text-muted"
			>{fmt(xp.adjustedXp)} / {fmt(xp.budget)} xp · ×{xp.multiplier} multiplier ({xp.monsterCount} creature{xp.monsterCount ===
			1
				? ''
				: 's'}){xp.actualDifficulty ? ` · lands ${xp.actualDifficulty}` : ' · trivial'}</span
		>{/snippet}
	<div class="relative h-[12px] overflow-visible rounded-[7px] bg-surface-hover">
		<div
			class="absolute inset-y-0 left-0 rounded-[7px]"
			style="width: {pct(
				xp.baseXp
			)}; background: linear-gradient(90deg, var(--color-accent-2), var(--color-accent))"
		></div>
		<div
			class="absolute inset-y-0"
			style="left: {pct(xp.baseXp)}; width: calc({pct(xp.adjustedXp)} - {pct(
				xp.baseXp
			)}); background: var(--color-accent-tint-strong)"
			title="multiplier contribution"
		></div>
		<div
			class="absolute -inset-y-[2px] w-[2px] bg-text-primary"
			style="left: {pct(xp.adjustedXp)}"
		></div>
		{#each DIFFICULTIES as d (d)}
			<div
				class="absolute -inset-y-[3px] w-px bg-border"
				style="left: {pct(xp.thresholds[d])}"
			></div>
		{/each}
	</div>
	<div class="relative h-[16px]">
		{#each DIFFICULTIES as d (d)}
			<span
				class="mono absolute -translate-x-1/2 text-[10px] whitespace-nowrap text-text-dim"
				style="left: {pct(xp.thresholds[d])}"
				class:text-text-primary={data.row.difficulty === d}>{d} {fmt(xp.thresholds[d])}</span
			>
		{/each}
	</div>
	<p class="text-[11px] text-text-dim">
		Solid bar = raw creature XP. Tinted band = the encounter multiplier's contribution. The marker
		is the adjusted total compared against the thresholds. {remainingXp > 0
			? `${fmt(remainingXp)} xp of budget left before the multiplier.`
			: 'Budget spent.'}
	</p>
</Panel>

<div class="grid grid-cols-[1.3fr_0.7fr] gap-5 max-[1100px]:grid-cols-1">
	<Panel eyebrow="Creatures">
		<div class="min-w-0 overflow-x-auto">
			<div class="flex min-w-[560px] flex-col gap-[8px]">
				<div class="eyebrow grid grid-cols-[1fr_70px_80px_90px_60px_30px] gap-2 px-1">
					<span>creature</span><span>qty</span><span>cr</span><span>role</span><span
						class="text-right">xp</span
					><span></span>
				</div>
				{#each data.creatures as c (c.id)}
					{@const sb = statBlockOf(c.statBlockId)}
					<div class="border-b border-border-soft">
						<div
							class="grid grid-cols-[1fr_70px_80px_90px_60px_30px] items-center gap-2 px-1 py-[6px]"
						>
							<div class="flex min-w-0 items-center gap-[6px]">
								<input
									class="field-input min-w-0 !py-[5px]"
									value={c.name}
									onchange={(e) => patchCreature(c.id, { name: e.currentTarget.value })}
								/>
								{#if sb}<button
										type="button"
										class="chip shrink-0 !text-[9.5px]"
										class:chip-teal={openStat === c.id}
										title="Show stat block"
										onclick={() => (openStat = openStat === c.id ? null : c.id)}>stat</button
									>{/if}
							</div>
							<input
								class="field-input !py-[5px]"
								type="number"
								min="1"
								value={c.quantity}
								onchange={(e) => patchCreature(c.id, { quantity: Number(e.currentTarget.value) })}
							/>
							<select
								class="field-input !py-[5px]"
								value={c.challengeRating ?? ''}
								onchange={(e) =>
									patchCreature(c.id, { challengeRating: e.currentTarget.value || null })}
								><option value="">—</option>{#each CR_OPTIONS as cr (cr)}<option value={cr}
										>{crLabel(cr)}</option
									>{/each}</select
							>
							<select
								class="field-input !py-[5px] {ROLE_TONE[c.role ?? ''] ?? ''}"
								value={c.role ?? ''}
								onchange={(e) => patchCreature(c.id, { role: e.currentTarget.value || null })}
								><option value="">—</option>{#each CREATURE_ROLES as r (r)}<option value={r}
										>{r}</option
									>{/each}</select
							>
							<span class="mono text-right text-[11px]"
								>{c.role === 'ally' || c.role === 'hazard'
									? '—'
									: fmt(
											computeEncounterXp(
												[{ challengeRating: c.challengeRating, quantity: c.quantity ?? 1 }],
												1,
												1,
												'easy'
											).baseXp
										)}</span
							>
							<button
								type="button"
								class="opacity-50 hover:opacity-100"
								onclick={() => removeCreature(c.id)}
								aria-label="Remove">×</button
							>
						</div>
						{#if sb && openStat === c.id}
							<div class="glass-card mx-1 mb-[8px] p-[12px]">
								<StatBlockCard block={sb} title={c.name} />
							</div>
						{/if}
					</div>
				{/each}
				<div class="grid grid-cols-[1fr_70px_80px_90px_auto] items-center gap-2 px-1">
					<input
						class="field-input !py-[5px]"
						placeholder="Custom creature name"
						bind:value={draft.name}
					/>
					<input class="field-input !py-[5px]" type="number" min="1" bind:value={draft.quantity} />
					<select class="field-input !py-[5px]" bind:value={draft.challengeRating}
						>{#each CR_OPTIONS as cr (cr)}<option value={cr}>{crLabel(cr)}</option>{/each}</select
					>
					<select class="field-input !py-[5px]" bind:value={draft.role}
						>{#each CREATURE_ROLES as r (r)}<option value={r}>{r}</option>{/each}</select
					>
					<button
						type="button"
						class="btn btn-dashed btn-sm"
						disabled={!draft.name || busy}
						onclick={addCreature}>+ Add creature</button
					>
				</div>
				<div class="flex items-center gap-2 px-1">
					<select class="field-input flex-1 !py-[5px]" bind:value={bossNpc}
						><option value="">— NPC with a stat block —</option
						>{#each data.npcsWithStats as n (n.id)}<option value={String(n.id)}
								>{n.name} · CR {crLabel(n.cr)}</option
							>{/each}</select
					>
					<button
						type="button"
						class="btn btn-dashed btn-sm"
						disabled={!bossNpc || busy}
						onclick={addBoss}>+ Add NPC as boss</button
					>
				</div>
			</div>
		</div>
		{#if err}<p class="text-[12px]" style="color: var(--color-danger)">{err}</p>{/if}
	</Panel>

	<div class="flex flex-col gap-[14px]">
		{#if editing}
			{#key data.row.id}<Panel eyebrow="Edit · regenerate hook and location"
					><EntityForm
						type="encounter"
						worldId={data.world.id}
						row={data.row as unknown as Record<string, unknown>}
						refs={data.refs}
						llmEnabled={data.llmEnabled}
						compact
						onCancel={() => (editing = false)}
						afterSave={async () => {
							editing = false;
							await invalidateAll();
						}}
					/></Panel
				>{/key}
		{:else}
			<Panel eyebrow="Narrative hook">
				<p class="text-[12.5px] leading-[1.6] whitespace-pre-line text-text-muted">
					{data.row.narrativeHook || 'No hook yet — Edit to write or generate one.'}
				</p>
				<DetailView
					type="encounter"
					row={data.row as unknown as Record<string, unknown>}
					refs={data.refs}
					worldId={data.world.id}
					hideKeys={[
						'narrativeHook',
						'locationDescription',
						'partyLevel',
						'partySize',
						'difficulty'
					]}
				/>
			</Panel>
			<Panel eyebrow="Location">
				<p class="text-[12.5px] leading-[1.6] whitespace-pre-line text-text-muted">
					{data.row.locationDescription || 'No location description yet.'}
				</p>
				{#if data.buildings.length}
					<a
						href="{base}/maps/building?building={data.buildings[0].id}"
						class="relative h-[110px] overflow-hidden rounded-[var(--radius-card)] border border-border no-underline hover:brightness-110"
						style="background: var(--color-map-plate)"
					>
						<span class="absolute inset-[10px] rounded-[3px] border border-[rgba(233,235,244,.28)]"
						></span>
						<span
							class="absolute top-[10px] bottom-[10px] left-[40%] w-px bg-[rgba(233,235,244,.28)]"
						></span>
						<span class="mono absolute bottom-3 left-3 text-[10.5px] text-text-primary"
							>{data.buildings[0].name} · open building map ↗</span
						>
					</a>
				{:else if data.row.townId}
					<a
						href="{base}/maps/town?town={data.row.townId}"
						class="btn btn-teal btn-sm self-start no-underline">Open town map ↗</a
					>
				{/if}
			</Panel>
		{/if}
	</div>
</div>

<Panel eyebrow="Add from the SRD · 2014 + 2024 creature catalog">
	{#snippet right()}
		<span class="mono text-[10.5px] text-text-muted"
			>picks at or above party level default to boss</span
		>
		<button type="button" class="btn btn-sm" onclick={() => (showPicker = !showPicker)}
			>{showPicker ? 'Hide' : 'Show'}</button
		>
	{/snippet}
	{#if showPicker}
		<SrdPicker onPick={addSrd} suggestedCr={data.row.partyLevel} {busy} />
	{/if}
</Panel>
