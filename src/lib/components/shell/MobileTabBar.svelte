<!-- Mobile bottom tab bar (handoff README → Mobile): World / Chain / Maps / Search. Hidden ≥ 640px. -->
<script lang="ts">
	import { page } from '$app/state';
	let { worldId, nextRoute }: { worldId: number; nextRoute: string } = $props();
	const base = $derived(`/worlds/${worldId}`);
	const path = $derived(page.url.pathname);
	const tabs = $derived([
		{ label: 'World', href: base, active: path === base },
		{
			label: 'Chain',
			href: `${base}/${nextRoute}`,
			active: path !== base && !path.includes('/maps/')
		},
		{ label: 'Maps', href: `${base}/maps/hex`, active: path.includes('/maps/') },
		{ label: 'Search', href: `${base}/npcs`, active: false }
	]);
</script>

<nav
	class="chrome fixed inset-x-0 bottom-0 z-30 hidden grid-cols-4 border-t border-border pb-[env(safe-area-inset-bottom)] max-[640px]:grid"
>
	{#each tabs as t (t.label)}
		<a
			href={t.href}
			class="m-1 flex min-h-[48px] flex-col items-center justify-center gap-[4px] rounded-[8px] text-text-primary no-underline"
			class:bg-surface-hover={t.active}
		>
			<span
				class="h-[16px] w-[16px] rounded-[4px]"
				style="background: {t.active ? 'var(--color-accent)' : 'var(--color-empty-dot)'}"
			></span>
			<span class="text-[10px] font-medium">{t.label}</span>
		</a>
	{/each}
</nav>
