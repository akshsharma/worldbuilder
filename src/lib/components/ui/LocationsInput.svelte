<script lang="ts">
	type Loc = { name: string; type: string };
	let {
		value = $bindable<Loc[]>([]),
		disabled = false,
		onchange
	}: { value?: Loc[]; disabled?: boolean; onchange?: () => void } = $props();
	function update(i: number, patch: Partial<Loc>) {
		value = value.map((l, k) => (k === i ? { ...l, ...patch } : l));
		onchange?.();
	}
</script>

<div class="flex flex-col gap-[6px]">
	{#each value as loc, i (i)}
		<div class="grid grid-cols-[1fr_120px_auto] items-center gap-[6px]">
			<input
				class="field-input"
				placeholder="Name"
				value={loc.name}
				{disabled}
				oninput={(e) => update(i, { name: e.currentTarget.value })}
			/>
			<input
				class="field-input"
				placeholder="type"
				value={loc.type}
				{disabled}
				oninput={(e) => update(i, { type: e.currentTarget.value })}
			/>
			<button
				type="button"
				class="btn btn-sm btn-ghost"
				{disabled}
				onclick={() => {
					value = value.filter((_, k) => k !== i);
					onchange?.();
				}}>×</button
			>
		</div>
	{/each}
	{#if !disabled}
		<button
			type="button"
			class="btn btn-sm btn-dashed self-start"
			onclick={() => {
				value = [...value, { name: '', type: '' }];
				onchange?.();
			}}>+ Add location</button
		>
	{/if}
</div>
