<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import { api } from '$lib/api';
	import Panel from '$lib/components/ui/Panel.svelte';
	import EntityForm from '$lib/components/ui/EntityForm.svelte';
	import DetailView from '$lib/components/ui/DetailView.svelte';
	import { abilityModifier, formatModifier, CR_OPTIONS } from '$lib/domain/xp';
	import type { loadNpcScreen } from '$lib/server/services/npcScreen';

	type Data = Awaited<ReturnType<typeof loadNpcScreen>> & {
		world: { id: number };
		llmEnabled: boolean;
	};
	let { data }: { data: Data } = $props();
	const base = $derived(`/worlds/${data.world.id}`);
	const npc = $derived(data.selected);
	let editing = $state(page.url.searchParams.get('edit') === '1');
	let statEditing = $state(false);
	let err = $state('');
	let sb = $state({
		challengeRating: '',
		armorClass: 10,
		hitPoints: 10,
		hitDice: '',
		str: 10,
		dex: 10,
		con: 10,
		int: 10,
		wis: 10,
		cha: 10
	});
	let relDraft = $state({ relatedNpcId: '', relationshipType: '' });

	const ABIL = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
	function openStatEditor() {
		const s = npc?.statBlock;
		sb = {
			challengeRating: s?.challengeRating ?? '',
			armorClass: s?.armorClass ?? 10,
			hitPoints: s?.hitPoints ?? 10,
			hitDice: s?.hitDice ?? '',
			str: s?.abilityScores.str ?? 10,
			dex: s?.abilityScores.dex ?? 10,
			con: s?.abilityScores.con ?? 10,
			int: s?.abilityScores.int ?? 10,
			wis: s?.abilityScores.wis ?? 10,
			cha: s?.abilityScores.cha ?? 10
		};
		statEditing = true;
	}
	async function saveStat() {
		if (!npc) return;
		err = '';
		try {
			await api(`/api/worlds/${data.world.id}/npc/${npc.id}/stat-block`, {
				method: 'PUT',
				body: {
					challengeRating: sb.challengeRating || null,
					armorClass: sb.armorClass,
					hitPoints: sb.hitPoints,
					hitDice: sb.hitDice || null,
					abilityScores: {
						str: sb.str,
						dex: sb.dex,
						con: sb.con,
						int: sb.int,
						wis: sb.wis,
						cha: sb.cha
					}
				}
			});
			statEditing = false;
			await invalidateAll();
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		}
	}
	async function addRel() {
		if (!npc || !relDraft.relatedNpcId) return;
		await api(`/api/worlds/${data.world.id}/npc/${npc.id}/relationships`, {
			method: 'PUT',
			body: {
				relatedNpcId: Number(relDraft.relatedNpcId),
				relationshipType: relDraft.relationshipType || null
			}
		});
		relDraft = { relatedNpcId: '', relationshipType: '' };
		await invalidateAll();
	}
	async function removeRel(otherId: number) {
		if (!npc) return;
		await api(`/api/worlds/${data.world.id}/npc/${npc.id}/relationships`, {
			method: 'DELETE',
			body: { relatedNpcId: otherId }
		});
		await invalidateAll();
	}
	async function remove() {
		if (!npc || !confirm(`Delete ${npc.name}?`)) return;
		await api(`/api/worlds/${data.world.id}/npc/${npc.id}`, { method: 'DELETE' });
		await goto(`${base}/npcs`, { invalidateAll: true });
	}
	const sub = $derived(
		npc
			? [
					npc.race,
					npc.npcClass ? `${npc.npcClass}${npc.level ? `, level ${npc.level}` : ''}` : null,
					npc.alignment,
					npc.role
				]
					.filter(Boolean)
					.join(' · ')
			: ''
	);
	const townName = $derived(
		npc?.townId ? data.refs.town.find((t) => t.id === npc.townId)?.name : null
	);
	const factionName = $derived(
		npc?.factionId ? data.refs.faction.find((f) => f.id === npc.factionId)?.name : null
	);
</script>

<div class="grid grid-cols-[1fr_1.05fr] items-start gap-5 max-[1100px]:grid-cols-1">
	<Panel padding="p-0">
		<header class="flex items-center justify-between px-4 pt-4">
			<span class="text-[13px] font-medium">NPCs · {data.rows.length}</span>
			<span class="mono text-[10.5px] text-text-faint">{data.filterLabel} · sorted by role</span>
		</header>
		<div class="flex flex-col pb-2">
			{#each data.rows as r (r.id)}
				<a
					href="{base}/npcs/{r.id}{page.url.search}"
					class="grid grid-cols-[26px_1fr_auto] items-center gap-3 border-b border-border-soft px-4 py-3 text-text-primary no-underline transition-colors last:border-0"
					style={npc?.id === r.id ? 'background: var(--color-accent-tint)' : ''}
					class:hover:bg-surface-hover={npc?.id !== r.id}
				>
					<span class="h-[26px] w-[26px] rounded-[8px] bg-surface-hover"></span>
					<span class="flex min-w-0 flex-col"
						><span class="truncate text-[12.5px] font-medium">{r.name}</span><span
							class="truncate text-[11px] text-text-muted"
							>{[
								r.role,
								r.factionId ? data.refs.faction.find((f) => f.id === r.factionId)?.name : null
							]
								.filter(Boolean)
								.join(' · ') ||
								r.race ||
								'—'}</span
						></span
					>
					<span class="mono text-[10.5px] text-text-faint">{r.cr ? `CR ${r.cr}` : ''}</span>
				</a>
			{/each}
			{#if data.rows.length === 0}
				<div class="flex flex-col gap-2 px-4 py-6">
					<p class="text-[12px] text-text-dim">
						No NPCs match. Generate one from a town so it inherits the town's factions, or add one
						manually.
					</p>
					<a href="{base}/npcs/new" class="btn btn-gradient self-start no-underline">Generate NPC</a
					>
				</div>
			{/if}
		</div>
	</Panel>

	{#if npc}
		<div class="flex flex-col gap-[14px]">
			<Panel>
				{#snippet right()}
					<a
						href="{base}/npcs/{npc.id}?edit=1"
						class="btn btn-sm no-underline"
						onclick={(e) => {
							e.preventDefault();
							editing = true;
						}}>Regenerate</a
					>
					<button type="button" class="btn btn-sm" onclick={() => (editing = !editing)}
						>{editing ? 'View' : 'Edit'}</button
					>
					<button
						type="button"
						class="btn btn-sm btn-ghost"
						style="color: var(--color-danger)"
						onclick={remove}>Delete</button
					>
				{/snippet}
				<div class="-mt-[10px] flex flex-col gap-[4px]">
					<h2 class="font-heading text-[28px] leading-[1.1]">{npc.name}</h2>
					<p class="text-[12.5px] text-text-muted">{sub || 'No details yet'}</p>
				</div>
				{#if editing}
					{#key npc.id}<EntityForm
							type="npc"
							worldId={data.world.id}
							row={npc as unknown as Record<string, unknown>}
							refs={data.refs}
							llmEnabled={data.llmEnabled}
							onCancel={() => (editing = false)}
							afterSave={async () => {
								editing = false;
								await invalidateAll();
							}}
						/>{/key}
				{:else}
					{#key npc.id}<DetailView
							type="npc"
							row={npc as unknown as Record<string, unknown>}
							refs={data.refs}
							worldId={data.world.id}
							hideKeys={['race', 'npcClass', 'level', 'alignment', 'role']}
						/>{/key}
				{/if}
			</Panel>

			<Panel eyebrow="Stat block">
				{#snippet right()}
					{#if npc.statBlock}<span class="mono text-[10.5px] text-text-muted"
							>CR {npc.statBlock.challengeRating ?? '—'} · AC {npc.statBlock.armorClass ?? '—'} · HP {npc
								.statBlock.hitPoints ?? '—'}{npc.statBlock.hitDice
								? ` (${npc.statBlock.hitDice})`
								: ''}</span
						>{/if}
					<button
						type="button"
						class="btn btn-sm"
						onclick={() => (statEditing ? (statEditing = false) : openStatEditor())}
						>{statEditing ? 'Cancel' : npc.statBlock ? 'Edit' : 'Add stat block'}</button
					>
				{/snippet}
				{#if statEditing}
					<div class="grid grid-cols-4 gap-[8px]">
						<label class="flex flex-col gap-1"
							><span class="eyebrow">CR</span><select
								class="field-input"
								bind:value={sb.challengeRating}
								><option value="">—</option>{#each CR_OPTIONS as cr (cr)}<option value={cr}
										>{cr}</option
									>{/each}</select
							></label
						>
						<label class="flex flex-col gap-1"
							><span class="eyebrow">AC</span><input
								class="field-input"
								type="number"
								bind:value={sb.armorClass}
							/></label
						>
						<label class="flex flex-col gap-1"
							><span class="eyebrow">HP</span><input
								class="field-input"
								type="number"
								bind:value={sb.hitPoints}
							/></label
						>
						<label class="flex flex-col gap-1"
							><span class="eyebrow">Hit dice</span><input
								class="field-input"
								bind:value={sb.hitDice}
								placeholder="8d8+8"
							/></label
						>
					</div>
					<div class="grid grid-cols-6 gap-[8px]">
						{#each ABIL as a (a)}<label class="flex flex-col gap-1"
								><span class="eyebrow">{a}</span><input
									class="field-input text-center"
									type="number"
									bind:value={sb[a]}
								/></label
							>{/each}
					</div>
					{#if err}<p class="text-[12px]" style="color: var(--color-danger)">{err}</p>{/if}
					<div class="flex justify-end">
						<button type="button" class="btn btn-primary btn-sm" onclick={saveStat}
							>Save stat block</button
						>
					</div>
				{:else if npc.statBlock}
					<div class="grid grid-cols-6 gap-[8px]">
						{#each ABIL as a (a)}
							<div class="glass-card flex flex-col items-center gap-[2px] p-[10px]">
								<span class="eyebrow">{a}</span>
								<span class="font-heading text-[20px] leading-none"
									>{npc.statBlock.abilityScores[a]}</span
								>
								<span class="mono text-[10.5px] text-text-muted"
									>{formatModifier(abilityModifier(npc.statBlock.abilityScores[a]))}</span
								>
							</div>
						{/each}
					</div>
				{:else}
					<p class="text-[12px] text-text-dim">
						No stat block. Add one to use this NPC as an encounter boss with real XP.
					</p>
				{/if}
				<div class="flex gap-2 border-t border-border-soft pt-3">
					<a
						href="{base}/encounters/new?npc={npc.id}{npc.townId
							? `&town=${npc.townId}`
							: ''}{npc.factionId ? `&faction=${npc.factionId}` : ''}"
						class="btn btn-sm no-underline">Use in encounter</a
					>
					<span class="btn btn-sm btn-ghost">Relationships · {npc.relationships.length}</span>
				</div>
			</Panel>

			<Panel eyebrow="Relationships">
				<div class="flex flex-col gap-[6px]">
					{#each npc.relationships as r (r.otherId)}
						<div class="flex items-center gap-2 text-[12.5px]">
							<a
								href="{base}/npcs/{r.otherId}"
								class="text-text-primary no-underline hover:underline">{r.otherName}</a
							>
							<span class="chip">{r.relationshipType ?? 'linked'}</span>
							<span class="flex-1 text-[11px] text-text-dim">{r.otherRole ?? ''}</span>
							<button
								type="button"
								class="opacity-50 hover:opacity-100"
								onclick={() => removeRel(r.otherId)}
								aria-label="Remove">×</button
							>
						</div>
					{/each}
				</div>
				<div class="grid grid-cols-[1fr_1fr_auto] gap-[6px]">
					<select class="field-input" bind:value={relDraft.relatedNpcId}
						><option value="">— NPC —</option
						>{#each data.refs.npc.filter((n) => n.id !== npc.id) as n (n.id)}<option
								value={String(n.id)}>{n.name}</option
							>{/each}</select
					>
					<input
						class="field-input"
						bind:value={relDraft.relationshipType}
						placeholder="rival, sibling, mentor…"
					/>
					<button
						type="button"
						class="btn btn-sm"
						disabled={!relDraft.relatedNpcId}
						onclick={addRel}>Link</button
					>
				</div>
			</Panel>
		</div>
	{:else}
		<Panel><p class="text-[12px] text-text-dim">Select an NPC.</p></Panel>
	{/if}
</div>
