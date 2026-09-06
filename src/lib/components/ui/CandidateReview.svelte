<!--
  Whole-entity generation review step: candidates side by side, accept a whole
  candidate or cherry-pick fields. Nothing is written until the form is saved.
-->
<script lang="ts">
	import type { EntityDef } from '$lib/domain/entities';

	let {
		def,
		candidates,
		openFields,
		onAccept,
		onPickField,
		onDiscard,
		onMore,
		busy = false
	}: {
		def: EntityDef;
		candidates: Record<string, unknown>[];
		openFields: string[];
		onAccept: (c: Record<string, unknown>) => void;
		onPickField: (key: string, value: unknown) => void;
		onDiscard: () => void;
		onMore: () => void;
		busy?: boolean;
	} = $props();

	const fields = $derived(def.fields.filter((f) => openFields.includes(f.key)));
	function display(v: unknown): string {
		if (v === null || v === undefined) return '—';
		if (Array.isArray(v))
			return v
				.map((x) =>
					typeof x === 'object' && x && 'name' in x
						? `${(x as { name: string }).name} (${(x as { type: string }).type})`
						: String(x)
				)
				.join(', ');
		return String(v);
	}
</script>

<section
	class="glass flex flex-col gap-[14px] p-[18px]"
	style="border-color: var(--color-accent-border)"
>
	<header class="flex items-center justify-between gap-3">
		<div class="flex flex-col gap-1">
			<span class="eyebrow">Review · {candidates.length} candidates · nothing saved yet</span>
			<h3 class="font-heading text-[22px] leading-[1.2]">
				Pick a candidate, or cherry-pick per field
			</h3>
		</div>
		<div class="flex gap-2">
			<button type="button" class="btn btn-sm" disabled={busy} onclick={onMore}
				>{busy ? 'generating…' : 'another batch'}</button
			>
			<button type="button" class="btn btn-sm btn-ghost" onclick={onDiscard}>discard all</button>
		</div>
	</header>
	<div
		class="grid gap-[12px]"
		style="grid-template-columns: repeat({candidates.length}, minmax(0, 1fr))"
	>
		{#each candidates as c, i (i)}
			<div class="glass-card flex flex-col gap-[10px] p-[14px]">
				<div class="flex items-center justify-between">
					<span class="mono text-[10.5px] text-text-faint">candidate {i + 1}</span>
					<button type="button" class="btn btn-sm btn-primary" onclick={() => onAccept(c)}
						>use all</button
					>
				</div>
				{#each fields as f (f.key)}
					<div class="flex flex-col gap-[3px]">
						<div class="flex items-center justify-between">
							<span class="eyebrow">{f.label}</span>
							<button
								type="button"
								class="btn btn-ghost mono !px-[6px] !py-[2px] !text-[10px]"
								onclick={() => onPickField(f.key, c[f.key])}>use</button
							>
						</div>
						<p
							class="text-[12px] leading-[1.55] text-text-muted"
							class:truncate-2={f.kind !== 'textarea'}
						>
							{display(c[f.key])}
						</p>
					</div>
				{/each}
			</div>
		{/each}
	</div>
</section>
