<script lang="ts">
	import { enhance } from '$app/forms';
	let { data, form } = $props();
	// svelte-ignore state_referenced_locally
	let mode = $state<'login' | 'signup'>(data.initialMode);
	$effect(() => {
		if (form?.mode) mode = form.mode;
	});
	let busy = $state(false);
	const external = $derived(data.providers.filter((p) => p.id !== 'dev'));
	const dev = $derived(data.providers.find((p) => p.id === 'dev'));
	const withNext = (id: string) =>
		`/auth/${id}${data.next ? `?next=${encodeURIComponent(data.next)}` : ''}`;
	const fieldError = (f: string) => (form?.field === f ? form.error : '');
</script>

<svelte:head
	><title>{mode === 'login' ? 'Sign in' : 'Create account'} · World Builder</title></svelte:head
>

<div class="flex flex-1 items-center justify-center overflow-y-auto p-6">
	<section
		class="glass flex w-[440px] max-w-full flex-col gap-[18px] p-[28px]"
		style="border-radius: 16px; backdrop-filter: blur(20px)"
	>
		<div class="flex items-center gap-[10px]">
			<span
				class="h-[22px] w-[22px] rounded-[6px]"
				style="background: linear-gradient(140deg, var(--color-accent), var(--color-accent-2))"
			></span>
			<span class="font-heading text-[14px] !font-medium tracking-[.01em]">World Builder</span>
		</div>

		<div
			class="flex items-center gap-[4px] self-start rounded-[var(--radius-control)] border border-border bg-surface-2 p-[3px]"
		>
			<button
				type="button"
				class="mono rounded-[6px] px-[10px] py-[5px] text-[11px]"
				class:bg-surface-hover={mode === 'login'}
				class:text-text-dim={mode !== 'login'}
				onclick={() => (mode = 'login')}>sign in</button
			>
			<button
				type="button"
				class="mono rounded-[6px] px-[10px] py-[5px] text-[11px]"
				class:bg-surface-hover={mode === 'signup'}
				class:text-text-dim={mode !== 'signup'}
				onclick={() => (mode = 'signup')}>create account</button
			>
		</div>

		<div class="flex flex-col gap-2">
			<h1 class="font-heading text-[30px] leading-[1.1]">
				{mode === 'login' ? 'Sign in' : 'Create an account'}
			</h1>
			<p class="text-[12.5px] text-text-muted">
				Your worlds are private to your account. {mode === 'login'
					? 'Welcome back.'
					: 'Email and a password is all it takes.'}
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

		<form
			method="POST"
			action={mode === 'login' ? '?/login' : '?/signup'}
			class="flex flex-col gap-[10px]"
			use:enhance={() => {
				busy = true;
				return async ({ update }) => {
					busy = false;
					await update({ reset: false });
				};
			}}
		>
			<input type="hidden" name="next" value={data.next} />
			{#if mode === 'signup'}
				<label class="flex flex-col gap-1">
					<span class="text-[11.5px] font-medium"
						>Name <span class="text-text-faint">optional</span></span
					>
					<input class="field-input" name="name" autocomplete="name" value={form?.name ?? ''} />
					{#if fieldError('name')}<span class="text-[11px]" style="color: var(--color-danger)"
							>{fieldError('name')}</span
						>{/if}
				</label>
			{/if}
			<label class="flex flex-col gap-1">
				<span class="text-[11.5px] font-medium">Email</span>
				<input
					class="field-input"
					type="email"
					name="email"
					autocomplete="email"
					required
					value={form?.email ?? ''}
				/>
				{#if fieldError('email')}<span class="text-[11px]" style="color: var(--color-danger)"
						>{fieldError('email')}</span
					>{/if}
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-[11.5px] font-medium"
					>Password{#if mode === 'signup'}
						<span class="text-text-faint">10+ characters</span>{/if}</span
				>
				<input
					class="field-input"
					type="password"
					name="password"
					autocomplete={mode === 'login' ? 'current-password' : 'new-password'}
					required
					minlength={mode === 'signup' ? 10 : undefined}
				/>
				{#if fieldError('password')}<span class="text-[11px]" style="color: var(--color-danger)"
						>{fieldError('password')}</span
					>{/if}
			</label>
			{#if form?.error && form.field === 'form'}<p
					class="text-[12px]"
					style="color: var(--color-danger)"
				>
					{form.error}
				</p>{/if}
			<button type="submit" class="btn btn-primary mt-1 w-full" disabled={busy}
				>{busy ? '…' : mode === 'login' ? 'Sign in' : 'Create account'}</button
			>
		</form>

		{#if external.length || dev}
			<div class="flex items-center gap-3">
				<span class="h-px flex-1 bg-border-soft"></span><span class="eyebrow">or continue with</span
				><span class="h-px flex-1 bg-border-soft"></span>
			</div>
			<div class="flex flex-col gap-[8px]">
				{#each external as p (p.id)}
					<a href={withNext(p.id)} class="btn w-full no-underline" data-sveltekit-reload
						>{p.label}</a
					>
				{/each}
				{#if dev}
					<a href={withNext('dev')} class="btn btn-dashed w-full no-underline" data-sveltekit-reload
						>Local dev account</a
					>
					<p class="mono text-[10px] text-text-dim">AUTH_DEV_LOGIN=true · development only</p>
				{/if}
			</div>
		{/if}
	</section>
</div>
