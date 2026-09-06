<!-- Search the imported SRD creature catalog and hand picks back to the caller. -->
<script lang="ts">
	import { api, fmt } from '$lib/api';
	import { CR_OPTIONS } from '$lib/domain/xp';
	import StatBlockCard from './StatBlockCard.svelte';

	type Row = {
		id: number;
		name: string;
		source: string;
		srdVersion: string;
		size: string;
		creatureType: string;
		alignment: string | null;
		challengeRating: string | null;
		xp: number;
		statBlockId: number;
		armorClass: number | null;
		hitPoints: number | null;
	};
	type Action = { name: string; description: string };
	type Full = Row & {
		page: number | null;
		resist: string[];
		immune: string[];
		vulnerable: string[];
		conditionImmune: string[];
		bonusActions: Action[];
		reactions: Action[];
		acNote: string | null;
		statBlock: {
			challengeRating: string | null;
			armorClass: number | null;
			hitPoints: number | null;
			hitDice: string | null;
			speed: Record<string, number> | null;
			abilityScores: {
				str: number;
				dex: number;
				con: number;
				int: number;
				wis: number;
				cha: number;
			};
			savingThrows: Record<string, number> | null;
			skills: Record<string, number> | null;
			senses: string | null;
			languages: string | null;
			traits: Action[] | null;
			actions: Action[] | null;
			legendaryActions: Action[] | null;
		};
	};
	const crNumber = (c: string | null) =>
		c == null
			? null
			: c.includes('/')
				? Number(c.split('/')[0]) / Number(c.split('/')[1])
				: Number(c);

	let {
		onPick,
		suggestedCr = null,
		busy = false
	}: {
		onPick: (row: Row, qty: number) => void | Promise<void>;
		suggestedCr?: number | null;
		busy?: boolean;
	} = $props();

	let q = $state('');
	let cr = $state('');
	let type = $state('');
	let version = $state('');
	let rows = $state<Row[]>([]);
	let total = $state<number | null>(null);
	let types = $state<{ type: string; n: number }[]>([]);
	let loading = $state(false);
	let error = $state('');
	let open = $state<Full | null>(null);
	let qty = $state<Record<number, number>>({});
	const CR_LABEL: Record<string, string> = { '0.125': '1/8', '0.25': '1/4', '0.5': '1/2' };
	const crDisplay = (c: string) => CR_LABEL[c] ?? c;

	let timer: ReturnType<typeof setTimeout> | undefined;
	async function search() {
		loading = true;
		error = '';
		try {
			const p = new URLSearchParams();
			if (q) p.set('q', q);
			if (cr) p.set('cr', cr);
			if (type) p.set('type', type);
			if (version) p.set('version', version);
			p.set('limit', '80');
			rows = await api<Row[]>(`/api/srd/creatures?${p}`);
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			loading = false;
		}
	}
	function debounced() {
		clearTimeout(timer);
		timer = setTimeout(search, 180);
	}
	$effect(() => {
		api<{ total: number; types: { type: string; n: number }[] }>('/api/srd/creatures?stats=1')
			.then((s) => {
				total = s.total;
				types = s.types;
			})
			.catch(() => (total = 0));
		search();
	});
	async function inspect(r: Row) {
		open = open?.id === r.id ? null : await api<Full>(`/api/srd/creatures/${r.id}`);
	}
	const versionLabel = (v: string) => (v === '5.2' ? "SRD 5.2 · '24" : "SRD 5.1 · '14");
</script>

<div class="flex flex-col gap-[10px]">
	{#if total === 0}
		<div class="glass-card p-[12px] text-[12px] text-text-muted">
			No SRD creatures imported yet. Run <span class="mono"
				>pnpm srd:import /path/to/5etools-src/data</span
			> once to load the catalog.
		</div>
	{:else}
		<div class="grid grid-cols-[1fr_110px_150px_130px] gap-[6px] max-[640px]:grid-cols-2">
			<input
				class="field-input"
				placeholder="Search {total ?? ''} creatures by name or type…"
				bind:value={q}
				oninput={debounced}
			/>
			<select class="field-input" bind:value={cr} onchange={search}
				><option value="">any CR</option>{#each CR_OPTIONS as c (c)}<option value={crDisplay(c)}
						>CR {crDisplay(c)}</option
					>{/each}</select
			>
			<select class="field-input" bind:value={type} onchange={search}
				><option value="">any type</option>{#each types as t (t.type)}<option value={t.type}
						>{t.type} · {t.n}</option
					>{/each}</select
			>
			<select class="field-input" bind:value={version} onchange={search}
				><option value="">both SRDs</option><option value="5.2">2024 (5.2)</option><option
					value="5.1">2014 (5.1)</option
				></select
			>
		</div>
		{#if error}<p class="text-[12px]" style="color: var(--color-danger)">{error}</p>{/if}
		<div
			class="flex max-h-[380px] flex-col overflow-y-auto rounded-[var(--radius-row)] border border-border-soft"
		>
			{#each rows as r (r.id)}
				<div class="border-b border-border-soft last:border-0">
					<div
						class="grid grid-cols-[1fr_auto_60px_70px_56px_auto] items-center gap-[8px] px-[10px] py-[6px] max-[640px]:grid-cols-[1fr_auto]"
					>
						<button type="button" class="min-w-0 text-left" onclick={() => inspect(r)}>
							<span class="block truncate text-[12.5px] font-medium">{r.name}</span>
							<span class="block truncate text-[11px] text-text-muted"
								>{r.size} {r.creatureType}{r.alignment ? ` · ${r.alignment}` : ''}</span
							>
						</button>
						<span
							class="chip !text-[9.5px]"
							class:chip-teal={r.srdVersion === '5.2'}
							title={versionLabel(r.srdVersion)}>{r.source}</span
						>
						<span
							class="mono text-[11px] max-[640px]:hidden"
							class:text-accent={suggestedCr != null &&
								crNumber(r.challengeRating) != null &&
								Math.abs((crNumber(r.challengeRating) ?? 0) - suggestedCr) < 0.01}
							>CR {r.challengeRating ?? '—'}</span
						>
						<span class="mono text-[11px] text-text-faint max-[640px]:hidden">{fmt(r.xp)} xp</span>
						<input
							class="field-input !py-[3px] max-[640px]:hidden"
							type="number"
							min="1"
							value={qty[r.id] ?? 1}
							oninput={(e) =>
								(qty = { ...qty, [r.id]: Math.max(1, Number(e.currentTarget.value) || 1) })}
						/>
						<button
							type="button"
							class="btn btn-sm btn-teal"
							disabled={busy}
							onclick={() => onPick(r, qty[r.id] ?? 1)}>+ add</button
						>
					</div>
					{#if open?.id === r.id}
						<div class="glass-card m-[8px] p-[12px]">
							<StatBlockCard
								block={open.statBlock}
								title={open.name}
								subtitle="{open.size} {open.creatureType}, {open.alignment} · {open.source} p.{open.page ??
									'?'}"
								extras={{
									resist: open.resist,
									immune: open.immune,
									vulnerable: open.vulnerable,
									conditionImmune: open.conditionImmune,
									bonusActions: open.bonusActions,
									reactions: open.reactions,
									acNote: open.acNote
								}}
							/>
						</div>
					{/if}
				</div>
			{/each}
			{#if rows.length === 0 && !loading}<p class="p-[10px] text-[12px] text-text-dim">
					No matches.
				</p>{/if}
		</div>
	{/if}
</div>
