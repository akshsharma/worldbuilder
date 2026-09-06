<!-- Read-only 5e stat block. Used for SRD creatures in the encounter builder and NPC stat blocks. -->
<script lang="ts">
	import { abilityModifier, formatModifier } from '$lib/domain/xp';
	type Action = { name: string; description: string };
	type Block = {
		challengeRating: string | null;
		armorClass: number | null;
		hitPoints: number | null;
		hitDice: string | null;
		speed: Record<string, number> | null;
		abilityScores: { str: number; dex: number; con: number; int: number; wis: number; cha: number };
		savingThrows: Record<string, number> | null;
		skills: Record<string, number> | null;
		senses: string | null;
		languages: string | null;
		traits: Action[] | null;
		actions: Action[] | null;
		legendaryActions: Action[] | null;
	};
	let {
		block,
		title,
		subtitle,
		extras = {}
	}: {
		block: Block;
		title?: string;
		subtitle?: string;
		extras?: {
			resist?: string[];
			immune?: string[];
			vulnerable?: string[];
			conditionImmune?: string[];
			bonusActions?: Action[];
			reactions?: Action[];
			acNote?: string | null;
		};
	} = $props();
	const ABIL = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
	const kv = (o: Record<string, number> | null | undefined) =>
		Object.entries(o ?? {})
			.map(([k, v]) => `${k} ${formatModifier(v)}`)
			.join(', ');
	const speed = $derived(
		Object.entries(block.speed ?? {})
			.map(([k, v]) => `${k === 'walk' ? '' : `${k} `}${v} ft.`)
			.join(', ')
	);
	const sections = $derived<Array<[string, Action[] | null | undefined]>>([
		['Traits', block.traits],
		['Actions', block.actions],
		['Bonus actions', extras.bonusActions],
		['Reactions', extras.reactions],
		['Legendary actions', block.legendaryActions]
	]);
	const crLabel = (cr: string | null) =>
		cr === '0.125' ? '1/8' : cr === '0.25' ? '1/4' : cr === '0.5' ? '1/2' : (cr ?? '—');
</script>

<div class="flex flex-col gap-[10px] text-[12px] leading-[1.55]">
	{#if title}
		<div class="flex flex-col gap-[2px]">
			<span class="font-heading text-[18px] leading-[1.2]">{title}</span>
			{#if subtitle}<span class="text-[11.5px] text-text-muted italic">{subtitle}</span>{/if}
		</div>
	{/if}
	<div class="mono flex flex-wrap gap-x-[14px] gap-y-[2px] text-[10.5px] text-text-muted">
		<span>AC {block.armorClass ?? '—'}{extras.acNote ? ` (${extras.acNote})` : ''}</span>
		<span>HP {block.hitPoints ?? '—'}{block.hitDice ? ` (${block.hitDice})` : ''}</span>
		{#if speed}<span>Speed {speed}</span>{/if}
		<span>CR {crLabel(block.challengeRating)}</span>
	</div>
	<div class="grid grid-cols-6 gap-[6px]">
		{#each ABIL as a (a)}
			<div class="glass-card flex flex-col items-center gap-[1px] p-[6px]">
				<span class="eyebrow">{a}</span>
				<span class="font-heading text-[17px] leading-none">{block.abilityScores[a]}</span>
				<span class="mono text-[10px] text-text-muted"
					>{formatModifier(abilityModifier(block.abilityScores[a]))}</span
				>
			</div>
		{/each}
	</div>
	<div class="flex flex-col gap-[2px] text-[11.5px] text-text-muted">
		{#if kv(block.savingThrows)}<span
				><span class="text-text-primary">Saves</span> {kv(block.savingThrows)}</span
			>{/if}
		{#if kv(block.skills)}<span
				><span class="text-text-primary">Skills</span> {kv(block.skills)}</span
			>{/if}
		{#if extras.vulnerable?.length}<span
				><span class="text-text-primary">Vulnerabilities</span> {extras.vulnerable.join(', ')}</span
			>{/if}
		{#if extras.resist?.length}<span
				><span class="text-text-primary">Resistances</span> {extras.resist.join(', ')}</span
			>{/if}
		{#if extras.immune?.length}<span
				><span class="text-text-primary">Immunities</span> {extras.immune.join(', ')}</span
			>{/if}
		{#if extras.conditionImmune?.length}<span
				><span class="text-text-primary">Condition immunities</span>
				{extras.conditionImmune.join(', ')}</span
			>{/if}
		{#if block.senses}<span><span class="text-text-primary">Senses</span> {block.senses}</span>{/if}
		{#if block.languages}<span
				><span class="text-text-primary">Languages</span> {block.languages}</span
			>{/if}
	</div>
	{#each sections as [label, list] (label)}
		{#if list?.length}
			<div class="flex flex-col gap-[6px] border-t border-border-soft pt-[8px]">
				<span class="eyebrow">{label}</span>
				{#each list as a (a.name + a.description.slice(0, 20))}
					<p class="whitespace-pre-line">
						<span class="font-medium italic">{a.name}.</span>
						{a.description}
					</p>
				{/each}
			</div>
		{/if}
	{/each}
</div>
