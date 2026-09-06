<script lang="ts">
	let {
		value = $bindable<string[]>([]),
		placeholder = 'Add…',
		disabled = false,
		onchange
	}: {
		value?: string[];
		placeholder?: string;
		disabled?: boolean;
		onchange?: () => void;
	} = $props();
	let draft = $state('');
	function add() {
		const v = draft.trim();
		if (!v) return;
		if (!value.includes(v)) value = [...value, v];
		draft = '';
		onchange?.();
	}
	function remove(i: number) {
		value = value.filter((_, k) => k !== i);
		onchange?.();
	}
</script>

<div class="field-input flex flex-wrap items-center gap-[6px] !py-[6px]">
	{#each value as tag, i (tag)}
		<span class="chip">
			{tag}
			{#if !disabled}<button
					type="button"
					class="opacity-60 hover:opacity-100"
					onclick={() => remove(i)}
					aria-label="Remove {tag}">×</button
				>{/if}
		</span>
	{/each}
	<input
		class="min-w-[80px] flex-1 bg-transparent text-[12.5px] outline-none"
		bind:value={draft}
		{placeholder}
		{disabled}
		onkeydown={(e) => {
			if (e.key === 'Enter' || e.key === ',') {
				e.preventDefault();
				add();
			} else if (e.key === 'Backspace' && draft === '' && value.length) remove(value.length - 1);
		}}
		onblur={add}
	/>
</div>
