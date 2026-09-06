<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import { api } from '$lib/api';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Panel from '$lib/components/ui/Panel.svelte';
	import EntityForm from '$lib/components/ui/EntityForm.svelte';
	import DetailView from '$lib/components/ui/DetailView.svelte';
	import { STANCES, PRESENCE_LEVELS } from '$lib/domain/types';

	let { data } = $props();
	const base = $derived(`/worlds/${data.world.id}`);
	const apiBase = $derived(`/api/worlds/${data.world.id}/${data.def.type}/${data.row.id}`);
	let editing = $state(page.url.searchParams.get('edit') === '1');
	let busy = $state('');
	let err = $state('');

	type Stance = { kingdomId: number; factionId: number; stance: string; notes: string | null };
	type Presence = {
		townId: number;
		factionId: number;
		presenceLevel: string;
		notes: string | null;
	};
	const stances = $derived((data.extras.stances as Stance[] | undefined) ?? []);
	const presence = $derived((data.extras.presence as Presence[] | undefined) ?? []);

	async function run(label: string, fn: () => Promise<unknown>) {
		busy = label;
		err = '';
		try {
			await fn();
			await invalidateAll();
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		} finally {
			busy = '';
		}
	}
	async function remove() {
		if (
			!confirm(
				`Delete ${data.row.name}? Linked rows keep working — their reference is set to null.`
			)
		)
			return;
		await run('delete', () => api(apiBase, { method: 'DELETE' }));
		goto(`${base}/${data.def.route}`);
	}
	const sub = $derived.by(() => {
		const r = data.row as Record<string, unknown>;
		const bits = data.def.fields
			.filter(
				(f) =>
					f.summary &&
					f.key !== 'name' &&
					f.key !== 'description' &&
					r[f.key] != null &&
					r[f.key] !== '' &&
					!Array.isArray(r[f.key])
			)
			.map((f) => String(r[f.key]));
		return bits.join(' · ');
	});
</script>

<PageHeader
	title={data.row.name}
	sub={sub || data.def.label}
	eyebrow="{data.def.label} · {data.def.type}_{data.row.id}"
>
	<button type="button" class="btn" onclick={() => (editing = !editing)}
		>{editing ? 'View' : 'Edit'}</button
	>
	<button
		type="button"
		class="btn btn-ghost"
		style="color: var(--color-danger)"
		onclick={remove}
		disabled={busy === 'delete'}>Delete</button
	>
</PageHeader>

{#if editing}
	{#key data.row.id}
		<section class="glass p-[20px]">
			<EntityForm
				type={data.def.type}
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
		</section>
	{/key}
{:else}
	<Panel>
		<DetailView type={data.def.type} row={data.row} refs={data.refs} worldId={data.world.id} />
	</Panel>
{/if}

{#if err}<p class="text-[12px]" style="color: var(--color-danger)">{err}</p>{/if}

{#if data.def.type === 'faction'}
	<div class="grid grid-cols-2 gap-5 max-[1100px]:grid-cols-1">
		<Panel eyebrow="Stance per kingdom">
			{#if data.refs.kingdom.length === 0}<p class="text-[12px] text-text-dim">
					No kingdoms yet.
				</p>{/if}
			<div class="flex flex-col gap-[8px]">
				{#each data.refs.kingdom as k (k.id)}
					{@const st = stances.find((x) => x.kingdomId === k.id)}
					<div class="flex items-center gap-3">
						<a
							href="{base}/kingdoms/{k.id}"
							class="flex-1 text-[12.5px] text-text-primary no-underline hover:underline"
							>{k.name}</a
						>
						<select
							class="field-input !w-[150px]"
							value={st?.stance ?? ''}
							onchange={(e) => {
								const v = e.currentTarget.value;
								run('stance', () =>
									v
										? api(`${apiBase}/stances`, {
												method: 'PUT',
												body: { kingdomId: k.id, stance: v }
											})
										: api(`${apiBase}/stances`, { method: 'DELETE', body: { kingdomId: k.id } })
								);
							}}
						>
							<option value="">— unset —</option>
							{#each STANCES as s (s)}<option value={s}>{s}</option>{/each}
						</select>
					</div>
				{/each}
			</div>
		</Panel>
		<Panel eyebrow="Presence · members">
			<div class="flex flex-col gap-[6px]">
				{#each presence as p (p.townId)}
					<a
						href="{base}/towns/{p.townId}"
						class="flex justify-between text-[12.5px] text-text-primary no-underline hover:underline"
						><span>{data.refs.town.find((t) => t.id === p.townId)?.name ?? `Town ${p.townId}`}</span
						><span class="chip chip-teal">{p.presenceLevel}</span></a
					>
				{/each}
				{#if presence.length === 0}<p class="text-[12px] text-text-dim">
						Not present in any town yet — set presence from a town's page.
					</p>{/if}
			</div>
			<div class="flex flex-col gap-[6px] border-t border-border-soft pt-3">
				<span class="eyebrow">Members</span>
				{#each data.extras.members as { id: number; name: string; role: string | null }[] as m (m.id)}
					<a
						href="{base}/npcs/{m.id}"
						class="text-[12.5px] text-text-primary no-underline hover:underline"
						>{m.name} <span class="text-text-dim">· {m.role ?? '—'}</span></a
					>
				{/each}
			</div>
		</Panel>
	</div>
{:else if data.def.type === 'town'}
	<div class="grid grid-cols-2 gap-5 max-[1100px]:grid-cols-1">
		<Panel eyebrow="Faction presence">
			{#if data.refs.faction.length === 0}<p class="text-[12px] text-text-dim">
					No factions yet.
				</p>{/if}
			<div class="flex flex-col gap-[8px]">
				{#each data.refs.faction as f (f.id)}
					{@const p = presence.find((x) => x.factionId === f.id)}
					<div class="flex items-center gap-3">
						<a
							href="{base}/factions/{f.id}"
							class="flex-1 text-[12.5px] text-text-primary no-underline hover:underline"
							>{f.name}</a
						>
						<select
							class="field-input !w-[150px]"
							value={p?.presenceLevel ?? ''}
							onchange={(e) => {
								const v = e.currentTarget.value;
								run('presence', () =>
									v
										? api(`${apiBase}/presence`, {
												method: 'PUT',
												body: { factionId: f.id, presenceLevel: v }
											})
										: api(`${apiBase}/presence`, { method: 'DELETE', body: { factionId: f.id } })
								);
							}}
						>
							<option value="">— none —</option>
							{#each PRESENCE_LEVELS as l (l)}<option value={l}>{l}</option>{/each}
						</select>
					</div>
				{/each}
			</div>
		</Panel>
		<Panel eyebrow="NPCs · buildings · maps">
			{#snippet right()}<a href="{base}/npcs/new?town={data.row.id}" class="btn btn-sm no-underline"
					>+ NPC here</a
				>{/snippet}
			<div class="flex flex-col gap-[6px]">
				{#each data.extras.npcs as { id: number; name: string; role: string | null }[] as n (n.id)}
					<a
						href="{base}/npcs/{n.id}"
						class="text-[12.5px] text-text-primary no-underline hover:underline"
						>{n.name} <span class="text-text-dim">· {n.role ?? '—'}</span></a
					>
				{/each}
				{#if (data.extras.npcs as unknown[]).length === 0}<p class="text-[12px] text-text-dim">
						No NPCs live here yet.
					</p>{/if}
			</div>
			<div class="flex flex-col gap-[6px] border-t border-border-soft pt-3">
				<span class="eyebrow">Buildings</span>
				{#each data.extras.buildings as { id: number; name: string; buildingType: string | null }[] as b (b.id)}
					<a
						href="{base}/maps/building?building={b.id}"
						class="text-[12.5px] text-text-primary no-underline hover:underline"
						>{b.name} <span class="text-text-dim">· {b.buildingType ?? 'building'} ↗</span></a
					>
				{/each}
				{#if (data.extras.buildings as unknown[]).length === 0}<p class="text-[12px] text-text-dim">
						Buildings are created from the town map by assigning a plot.
					</p>{/if}
			</div>
			<div class="flex gap-2 border-t border-border-soft pt-3">
				{#each data.extras.maps as { id: number }[] as m (m.id)}
					<a href="{base}/maps/town?map={m.id}" class="btn btn-teal btn-sm no-underline"
						>Open town map ↗</a
					>
				{/each}
				{#if (data.extras.maps as unknown[]).length === 0}<a
						href="{base}/maps/town?town={data.row.id}"
						class="btn btn-teal btn-sm no-underline">Generate town map ↗</a
					>{/if}
			</div>
		</Panel>
	</div>
{:else if data.def.type === 'kingdom'}
	<div class="grid grid-cols-2 gap-5 max-[1100px]:grid-cols-1">
		<Panel eyebrow="Towns">
			{#snippet right()}<a
					href="{base}/towns/new?kingdom={data.row.id}"
					class="btn btn-sm no-underline">+ Town</a
				>{/snippet}
			{#each data.extras.towns as { id: number; name: string; size: string | null }[] as t (t.id)}
				<a
					href="{base}/towns/{t.id}"
					class="flex justify-between text-[12.5px] text-text-primary no-underline hover:underline"
					><span>{t.name}</span><span class="mono text-[10.5px] text-text-faint"
						>{t.size ?? ''}{data.row.capitalTownId === t.id ? ' · capital' : ''}</span
					></a
				>
			{/each}
			{#if (data.extras.towns as unknown[]).length === 0}<p class="text-[12px] text-text-dim">
					No towns in this kingdom yet.
				</p>{/if}
		</Panel>
		<Panel eyebrow="Factions · events">
			{#each stances as st (st.factionId)}
				<a
					href="{base}/factions/{st.factionId}"
					class="flex justify-between text-[12.5px] text-text-primary no-underline hover:underline"
					><span
						>{data.refs.faction.find((f) => f.id === st.factionId)?.name ??
							`Faction ${st.factionId}`}</span
					><span class="chip chip-violet">{st.stance}</span></a
				>
			{/each}
			{#if stances.length === 0}<p class="text-[12px] text-text-dim">
					No faction stances set — set them from a faction's page.
				</p>{/if}
			<div class="flex flex-col gap-[6px] border-t border-border-soft pt-3">
				<span class="eyebrow">History</span>
				{#each data.extras.events as { id: number; name: string; year: number | null }[] as e (e.id)}
					<a
						href="{base}/history/{e.id}"
						class="text-[12.5px] text-text-primary no-underline hover:underline"
						><span class="mono mr-2 text-text-faint">{e.year ?? '—'}</span>{e.name}</a
					>
				{/each}
			</div>
		</Panel>
	</div>
{:else if data.def.type === 'deity'}
	<Panel eyebrow="Linked · kingdoms, factions, holy days, events">
		<div class="grid grid-cols-2 gap-x-6 gap-y-[6px] max-[1100px]:grid-cols-1">
			{#each data.extras.kingdoms as { id: number; name: string }[] as k (k.id)}<a
					href="{base}/kingdoms/{k.id}"
					class="text-[12.5px] text-text-primary no-underline hover:underline"
					>Patron of kingdom · {k.name}</a
				>{/each}
			{#each data.extras.factions as { id: number; name: string }[] as f (f.id)}<a
					href="{base}/factions/{f.id}"
					class="text-[12.5px] text-text-primary no-underline hover:underline"
					>Patron of faction · {f.name}</a
				>{/each}
			{#each data.extras.holyDays as { id: number; name: string; month: string; day: number }[] as h (h.id)}<a
					href="{base}/calendar"
					class="text-[12.5px] text-text-primary no-underline hover:underline"
					>Holy day · {h.name} · {h.month} {h.day}</a
				>{/each}
			{#each data.extras.events as { id: number; name: string; year: number | null }[] as e (e.id)}<a
					href="{base}/history/{e.id}"
					class="text-[12.5px] text-text-primary no-underline hover:underline"
					>Event · {e.year ?? '—'} · {e.name}</a
				>{/each}
		</div>
		{#if [data.extras.kingdoms, data.extras.factions, data.extras.holyDays, data.extras.events].every((x) => (x as unknown[]).length === 0)}<p
				class="text-[12px] text-text-dim"
			>
				Nothing references this deity yet.
			</p>{/if}
	</Panel>
{/if}
