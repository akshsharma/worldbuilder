<!--
  The one reusable "AI-assisted field" (spec §5.7): wraps an input with the
  current value, lock/unlock, regenerate, an "edited" marker, and an inline
  candidate list for single-field regeneration.
-->
<script lang="ts">
	import type { FieldDef } from '$lib/domain/entities';
	import TagsInput from './TagsInput.svelte';
	import LocationsInput from './LocationsInput.svelte';

	type RefOption = { id: number; name: string };

	let {
		field,
		value = $bindable(),
		locked = $bindable(false),
		edited = false,
		generated = false,
		refOptions = [],
		disabled = false,
		error,
		candidates = null,
		busy = false,
		onRegenerate,
		onPick,
		onDiscard,
		onInput
	}: {
		field: FieldDef;
		value: unknown;
		locked?: boolean;
		edited?: boolean;
		generated?: boolean;
		refOptions?: RefOption[];
		disabled?: boolean;
		error?: string;
		candidates?: unknown[] | null;
		busy?: boolean;
		onRegenerate?: (field: FieldDef) => void;
		onPick?: (field: FieldDef, value: unknown) => void;
		onDiscard?: (field: FieldDef) => void;
		onInput?: (field: FieldDef) => void;
	} = $props();

	let revealed = $state(false);
	const inputId = $derived(`f-${field.key}`);

	function setText(v: string) {
		value = v === '' ? null : v;
		onInput?.(field);
	}
	function setNumber(v: string) {
		value = v === '' ? null : Number(v);
		onInput?.(field);
	}
	function setRef(v: string) {
		value = v === '' ? null : Number(v);
		onInput?.(field);
	}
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
		if (field.kind === 'ref') return refOptions.find((o) => o.id === v)?.name ?? `#${v}`;
		return String(v);
	}
	const stringValue = $derived(
		typeof value === 'string' ? value : value == null ? '' : String(value)
	);
	const tagsValue = $derived(Array.isArray(value) ? (value as string[]) : []);
	const locsValue = $derived(
		Array.isArray(value) ? (value as { name: string; type: string }[]) : []
	);
</script>

<div class="flex flex-col gap-[6px]" class:opacity-80={locked && !disabled}>
	<div class="flex items-center justify-between gap-2">
		<label for={inputId} class="flex items-center gap-[7px] text-[11.5px] font-medium">
			{field.label}
			{#if field.required}<span class="text-text-faint">*</span>{/if}
			{#if edited}<span class="chip chip-teal !px-[6px] !py-[1px] !text-[9.5px]">edited</span>{/if}
			{#if generated && !edited}<span class="chip chip-violet !px-[6px] !py-[1px] !text-[9.5px]"
					>ai</span
				>{/if}
			{#if locked}<span class="mono text-[9.5px] tracking-[.1em] text-text-dim uppercase"
					>locked</span
				>{/if}
		</label>
		{#if field.generatable && !disabled}
			<div class="flex items-center gap-[4px]">
				<button
					type="button"
					class="btn btn-ghost mono !px-[7px] !py-[3px] !text-[10.5px]"
					onclick={() => (locked = !locked)}
					title={locked
						? 'Unlock: allow regeneration to overwrite this field'
						: 'Lock: protect this field from regeneration'}
				>
					{locked ? 'unlock' : 'lock'}
				</button>
				{#if onRegenerate}
					<button
						type="button"
						class="btn !px-[8px] !py-[3px] !text-[10.5px] text-accent-ink"
						style="background: var(--color-accent-tint); border-color: var(--color-accent-border)"
						disabled={busy}
						onclick={() => onRegenerate?.(field)}
					>
						{busy ? 'generating…' : 'regenerate'}
					</button>
				{/if}
			</div>
		{/if}
	</div>

	{#if field.dmOnly && disabled}
		<button
			type="button"
			class="flex flex-col gap-[8px] rounded-[var(--radius-row)] border border-dashed p-[12px] text-left"
			onclick={() => (revealed = !revealed)}
		>
			{#if revealed}
				<span class="text-[12.5px] leading-[1.6]">{stringValue || '—'}</span>
			{:else}
				<span class="masked-bar w-[92%]"></span><span class="masked-bar w-[68%]"></span>
				<span class="eyebrow">click to reveal</span>
			{/if}
		</button>
	{:else if field.kind === 'textarea'}
		<textarea
			id={inputId}
			class="field-input min-h-[74px] resize-y"
			placeholder={field.placeholder ?? field.hint ?? ''}
			value={stringValue}
			{disabled}
			oninput={(e) => setText(e.currentTarget.value)}></textarea>
	{:else if field.kind === 'text'}
		<input
			id={inputId}
			class="field-input"
			placeholder={field.placeholder ?? field.hint ?? ''}
			value={stringValue}
			{disabled}
			oninput={(e) => setText(e.currentTarget.value)}
		/>
	{:else if field.kind === 'number'}
		<input
			id={inputId}
			type="number"
			class="field-input"
			placeholder={field.hint ?? ''}
			value={stringValue}
			{disabled}
			oninput={(e) => setNumber(e.currentTarget.value)}
		/>
	{:else if field.kind === 'select'}
		<select
			id={inputId}
			class="field-input"
			value={stringValue}
			{disabled}
			onchange={(e) => setText(e.currentTarget.value)}
		>
			<option value="">—</option>
			{#each field.options ?? [] as opt (opt)}<option value={opt}>{opt}</option>{/each}
		</select>
	{:else if field.kind === 'ref'}
		<select
			id={inputId}
			class="field-input"
			value={value == null ? '' : String(value)}
			{disabled}
			onchange={(e) => setRef(e.currentTarget.value)}
		>
			<option value="">— none —</option>
			{#each refOptions as opt (opt.id)}<option value={String(opt.id)}>{opt.name}</option>{/each}
		</select>
	{:else if field.kind === 'tags'}
		<TagsInput
			bind:value={
				() => tagsValue,
				(v) => {
					value = v;
				}
			}
			placeholder={field.hint ?? 'Add…'}
			{disabled}
			onchange={() => onInput?.(field)}
		/>
	{:else if field.kind === 'locations'}
		<LocationsInput
			bind:value={
				() => locsValue,
				(v) => {
					value = v;
				}
			}
			{disabled}
			onchange={() => onInput?.(field)}
		/>
	{/if}

	{#if error}<p class="text-[11px]" style="color: var(--color-danger)">{error}</p>{/if}

	{#if candidates && candidates.length}
		<div
			class="glass-card flex flex-col gap-[8px] p-[10px]"
			style="border-color: var(--color-accent-border)"
		>
			<div class="flex items-center justify-between">
				<span class="eyebrow">{candidates.length} candidates · pick one or discard</span>
				<button type="button" class="btn btn-ghost btn-sm" onclick={() => onDiscard?.(field)}
					>discard</button
				>
			</div>
			{#each candidates as c, i (i)}
				<div
					class="flex items-start justify-between gap-3 rounded-[var(--radius-row)] bg-surface-2 p-[8px]"
				>
					<span class="text-[12px] leading-[1.55]">{display(c)}</span>
					<button type="button" class="btn btn-sm shrink-0" onclick={() => onPick?.(field, c)}
						>use</button
					>
				</div>
			{/each}
		</div>
	{/if}
</div>
