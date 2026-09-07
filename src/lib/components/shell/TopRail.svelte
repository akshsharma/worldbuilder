<script lang="ts">
	import { theme } from '$lib/stores/theme.svelte';
	import { THEMES, type Theme } from '$lib/domain/types';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';

	let {
		worlds,
		activeWorldId,
		user = null
	}: {
		worlds: { id: number; name: string }[];
		activeWorldId: number | null;
		user?: { id: number; name: string; email: string | null; avatarUrl: string | null } | null;
	} = $props();
	let userOpen = $state(false);
	const active = $derived(worlds.find((w) => w.id === activeWorldId) ?? null);
	let switcherOpen = $state(false);
	let searchOpen = $state(false);
	let query = $state('');
	const labels: Record<Theme, string> = {
		'glass-dark': 'glass',
		light: 'light',
		fantasy: 'fantasy'
	};

	const jumpTargets = $derived.by(() => {
		if (!activeWorldId) return [];
		const b = `/worlds/${activeWorldId}`;
		return [
			{ label: 'Dashboard', href: b },
			{ label: 'Pantheon', href: `${b}/pantheon` },
			{ label: 'Calendar', href: `${b}/calendar` },
			{ label: 'History', href: `${b}/history` },
			{ label: 'Kingdoms', href: `${b}/kingdoms` },
			{ label: 'Factions', href: `${b}/factions` },
			{ label: 'Towns', href: `${b}/towns` },
			{ label: 'NPCs', href: `${b}/npcs` },
			{ label: 'Encounters', href: `${b}/encounters` },
			{ label: 'World / Region map', href: `${b}/maps/hex` },
			{ label: 'Town map', href: `${b}/maps/town` },
			{ label: 'Building map', href: `${b}/maps/building` }
		];
	});
	const matches = $derived(
		jumpTargets.filter((t) => t.label.toLowerCase().includes(query.toLowerCase())).slice(0, 8)
	);

	function onKey(e: KeyboardEvent) {
		if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
			e.preventDefault();
			searchOpen = !searchOpen;
			query = '';
		} else if (e.key === 'Escape') {
			searchOpen = false;
			switcherOpen = false;
			userOpen = false;
		}
	}
</script>

<svelte:window onkeydown={onKey} />

<div
	class="chrome relative z-20 flex h-[54px] items-center gap-[18px] border-b border-border px-5 max-[640px]:gap-[10px] max-[640px]:px-3"
>
	<a href="/" class="flex items-center gap-[10px] text-text-primary no-underline">
		<span
			class="h-[22px] w-[22px] rounded-[6px]"
			style="background: linear-gradient(140deg, var(--color-accent), var(--color-accent-2))"
		></span>
		<span class="font-heading text-[14px] !font-medium tracking-[.01em] max-[640px]:hidden"
			>World Builder</span
		>
	</a>

	{#if user}
		<div class="relative">
			<button
				type="button"
				class="btn !px-[11px] !py-[6px]"
				onclick={() => (switcherOpen = !switcherOpen)}
			>
				<span class="h-[6px] w-[6px] rounded-full" style="background: var(--color-accent-2)"></span>
				{active?.name ?? 'No world'}
				<span class="text-[10px] text-text-dim">▾</span>
			</button>
			{#if switcherOpen}
				<button
					type="button"
					class="fixed inset-0 z-30 cursor-default"
					aria-label="Close world menu"
					onclick={() => (switcherOpen = false)}
				></button>
				<div
					class="popover absolute top-[38px] left-0 z-40 flex min-w-[240px] flex-col gap-[2px] rounded-[var(--radius-control)] p-[6px]"
					role="menu"
				>
					<span class="eyebrow px-[10px] pt-[6px] pb-[4px]">Worlds · {worlds.length}</span>
					{#each worlds as w (w.id)}
						<a
							href="/worlds/{w.id}"
							role="menuitem"
							class="flex items-center gap-[9px] rounded-[7px] px-[10px] py-[8px] text-[12.5px] text-text-primary no-underline hover:bg-surface-hover"
							class:bg-surface-hover={w.id === activeWorldId}
							class:font-medium={w.id === activeWorldId}
							onclick={() => (switcherOpen = false)}
						>
							<span
								class="dot"
								style="background: {w.id === activeWorldId
									? 'var(--color-accent-2)'
									: 'var(--color-empty-dot)'}"
							></span>
							<span class="flex-1 truncate">{w.name}</span>
							{#if w.id === activeWorldId}<span class="mono text-[10px] text-text-dim">current</span
								>{/if}
						</a>
					{/each}
					<a
						href="/new"
						role="menuitem"
						class="mt-1 border-t border-border-soft px-[10px] pt-[9px] pb-[6px] text-[12px] text-text-muted no-underline hover:text-text-primary"
						onclick={() => (switcherOpen = false)}>+ New world</a
					>
				</div>
			{/if}
		</div>

		<div class="flex flex-1 justify-center max-[640px]:hidden">
			<button
				type="button"
				class="flex w-[340px] max-w-full cursor-text items-center gap-[9px] rounded-[var(--radius-control)] border border-border bg-surface-2 px-3 py-[6px] text-left text-[12.5px] text-text-dim"
				onclick={() => {
					searchOpen = true;
					query = '';
				}}
			>
				<span class="mono text-[11px]">⌘K</span> Search world · jump to entity
			</button>
		</div>
	{:else}
		<span class="flex-1"></span>
	{/if}

	<div
		class="flex items-center gap-[6px] rounded-[var(--radius-control)] border border-border bg-surface-2 p-[3px]"
	>
		{#each THEMES as t (t)}
			<button
				type="button"
				class="mono rounded-[6px] px-[9px] py-[4px] text-[11px] transition-colors"
				class:bg-surface-hover={theme.value === t}
				class:font-medium={theme.value === t}
				class:text-text-dim={theme.value !== t}
				onclick={() => theme.set(t)}>{labels[t]}</button
			>
		{/each}
	</div>
	{#if user}
		<div class="relative">
			<button
				type="button"
				class="flex h-[26px] w-[26px] items-center justify-center overflow-hidden rounded-full border border-border bg-surface text-[11px] font-medium"
				title={user.email ?? user.name}
				aria-label="Account menu"
				onclick={() => (userOpen = !userOpen)}
			>
				{#if user.avatarUrl}<img
						src={user.avatarUrl}
						alt=""
						class="h-full w-full object-cover"
					/>{:else}{user.name.slice(0, 1).toUpperCase()}{/if}
			</button>
			{#if userOpen}
				<button
					type="button"
					class="fixed inset-0 z-30 cursor-default"
					aria-label="Close account menu"
					onclick={() => (userOpen = false)}
				></button>
				<div
					class="popover absolute top-[36px] right-0 z-40 flex min-w-[220px] flex-col gap-[6px] rounded-[var(--radius-control)] p-[10px]"
				>
					<div class="flex flex-col gap-[2px] px-[4px]">
						<span class="text-[12.5px] font-medium">{user.name}</span>
						{#if user.email}<span class="mono text-[10.5px] text-text-muted">{user.email}</span
							>{/if}
					</div>
					<p class="px-[4px] text-[11px] text-text-dim">Only you can see the worlds you create.</p>
					<form method="POST" action="/auth/logout" class="border-t border-border-soft pt-[6px]">
						<button type="submit" class="btn btn-ghost w-full justify-start !px-[4px]"
							>Sign out</button
						>
					</form>
				</div>
			{/if}
		</div>
	{/if}
</div>

{#if searchOpen}
	<div
		class="fixed inset-0 z-50 flex items-start justify-center pt-[12vh]"
		role="dialog"
		aria-modal="true"
	>
		<button
			type="button"
			class="absolute inset-0 bg-black/40"
			aria-label="Close"
			onclick={() => (searchOpen = false)}
		></button>
		<div
			class="popover relative flex w-[520px] max-w-[92vw] flex-col gap-[6px] rounded-[var(--radius-base)] p-[10px]"
		>
			<!-- svelte-ignore a11y_autofocus -->
			<input
				class="field-input !text-[14px]"
				placeholder="Jump to…"
				bind:value={query}
				autofocus
				onkeydown={(e) => {
					if (e.key === 'Enter' && matches[0]) {
						goto(matches[0].href);
						searchOpen = false;
					}
				}}
			/>
			{#each matches as m (m.href)}
				<a
					href={m.href}
					class="rounded-[7px] px-[10px] py-[8px] text-[12.5px] text-text-primary no-underline hover:bg-surface-hover"
					class:bg-surface-hover={page.url.pathname === m.href}
					onclick={() => (searchOpen = false)}>{m.label}</a
				>
			{/each}
			{#if !activeWorldId}<p class="px-[10px] py-[6px] text-[12px] text-text-dim">
					Open a world to search it.
				</p>{/if}
		</div>
	</div>
{/if}
