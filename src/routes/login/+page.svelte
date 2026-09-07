<script lang="ts">
	let { data } = $props();
	const external = $derived(data.providers.filter((p) => p.id !== 'dev'));
	const dev = $derived(data.providers.find((p) => p.id === 'dev'));
	const withNext = (id: string) =>
		`/auth/${id}${data.next ? `?next=${encodeURIComponent(data.next)}` : ''}`;
</script>

<svelte:head><title>Sign in · World Builder</title></svelte:head>

<div class="flex flex-1 items-center justify-center overflow-y-auto p-6">
	<section
		class="glass flex w-[440px] max-w-full flex-col gap-[20px] p-[28px]"
		style="border-radius: 16px; backdrop-filter: blur(20px)"
	>
		<div class="flex items-center gap-[10px]">
			<span
				class="h-[22px] w-[22px] rounded-[6px]"
				style="background: linear-gradient(140deg, var(--color-accent), var(--color-accent-2))"
			></span>
			<span class="font-heading text-[14px] !font-medium tracking-[.01em]">World Builder</span>
		</div>
		<div class="flex flex-col gap-2">
			<h1 class="font-heading text-[30px] leading-[1.1]">Sign in</h1>
			<p class="text-[12.5px] text-text-muted">
				Your worlds are private to your account. Sign in with a provider to open them or start a new
				one.
			</p>
		</div>

		{#if data.error}
			<p
				class="rounded-[var(--radius-row)] border p-[10px] text-[12px]"
				style="color: var(--color-danger); border-color: var(--color-danger)"
			>
				{data.error}
			</p>
		{/if}

		<div class="flex flex-col gap-[8px]">
			{#each external as p (p.id)}
				<a href={withNext(p.id)} class="btn btn-primary w-full no-underline" data-sveltekit-reload
					>Continue with {p.label}</a
				>
			{/each}
			{#if external.length === 0}
				<div class="glass-card flex flex-col gap-[6px] p-[12px] text-[12px] text-text-muted">
					<span class="eyebrow">No OAuth provider configured</span>
					<span
						>Add <span class="mono">GITHUB_CLIENT_ID</span> /
						<span class="mono">GITHUB_CLIENT_SECRET</span>
						or <span class="mono">GOOGLE_CLIENT_ID</span> /
						<span class="mono">GOOGLE_CLIENT_SECRET</span>
						to <span class="mono">.env</span>. The callback URL is
						<span class="mono">{'{origin}'}/auth/{'{provider}'}/callback</span>.</span
					>
				</div>
			{/if}
			{#if dev}
				<a href={withNext('dev')} class="btn btn-dashed w-full no-underline" data-sveltekit-reload
					>Continue as local dev account</a
				>
				<p class="mono text-[10px] text-text-dim">AUTH_DEV_LOGIN=true · development only</p>
			{/if}
		</div>
	</section>
</div>
