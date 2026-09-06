<!--
  Generic create/edit form for any entity in the registry. Built entirely from
  AiField, so every module gets fill-the-blanks, locks, steering, candidates
  and per-field regeneration for free (spec §5).
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { api, ApiError } from '$lib/api';
	import {
		ENTITIES,
		isEmptyValue,
		openFieldKeys,
		type EntityType,
		type FieldDef,
		type RefTarget
	} from '$lib/domain/entities';
	import AiField from './AiField.svelte';
	import CandidateReview from './CandidateReview.svelte';

	type RefOption = { id: number; name: string };
	type Row = Record<string, unknown> & { id?: number; userEditedFields?: string[] };
	type GenMeta = { model: string; promptContext: unknown };

	let {
		type,
		worldId,
		row = {},
		refs = {},
		llmEnabled = true,
		afterSave,
		onCancel,
		initialSteering = '',
		compact = false
	}: {
		type: EntityType;
		worldId: number;
		row?: Row;
		refs?: Partial<Record<RefTarget, RefOption[]>>;
		llmEnabled?: boolean;
		afterSave?: (row: Row) => void;
		onCancel?: () => void;
		initialSteering?: string;
		compact?: boolean;
	} = $props();

	const def = $derived(ENTITIES[type]);
	const isEdit = $derived(typeof row.id === 'number');
	const base = $derived(`/api/worlds/${worldId}/${type}`);

	// Form state — deliberately seeded from the initial `row`; parents re-key the form when the row changes.
	// svelte-ignore state_referenced_locally
	let values = $state<Record<string, unknown>>(initialValues(row));
	// svelte-ignore state_referenced_locally
	let locked = $state<Record<string, boolean>>(
		Object.fromEntries((row.userEditedFields ?? []).map((k) => [k, true]))
	);
	let manual = $state<Set<string>>(new Set());
	let generated = $state<Record<string, GenMeta>>({});
	// svelte-ignore state_referenced_locally
	let steering = $state(initialSteering);
	let errors = $state<Record<string, string>>({});
	let formError = $state('');
	let saving = $state(false);
	let generating = $state(false);
	let fieldBusy = $state<string | null>(null);
	let review = $state<{
		candidates: Record<string, unknown>[];
		openFields: string[];
		meta: GenMeta;
	} | null>(null);
	let fieldCandidates = $state<Record<string, { values: unknown[]; meta: GenMeta } | undefined>>(
		{}
	);

	function initialValues(r: Row): Record<string, unknown> {
		const v: Record<string, unknown> = {};
		for (const f of def.fields)
			v[f.key] = r[f.key] ?? (f.kind === 'tags' || f.kind === 'locations' ? [] : null);
		return v;
	}

	const lockedKeys = $derived(Object.keys(locked).filter((k) => locked[k]));
	const openCount = $derived(openFieldKeys(type, values, lockedKeys).length);
	const editedKeys = $derived(new Set([...(row.userEditedFields ?? []), ...manual]));

	function onInput(f: FieldDef) {
		manual = new Set([...manual, f.key]);
		if (generated[f.key]) {
			const g = { ...generated };
			delete g[f.key];
			generated = g;
		}
		if (errors[f.key]) {
			const e = { ...errors };
			delete e[f.key];
			errors = e;
		}
	}

	async function generateAll() {
		formError = '';
		generating = true;
		try {
			const res = await api<{
				candidates: Record<string, unknown>[];
				openFields: string[];
				model: string;
				promptContext: unknown;
			}>(`${base}/generate`, {
				method: 'POST',
				body: {
					current: values,
					lockedFields: [...new Set([...lockedKeys, ...manual])],
					steeringNotes: steering || undefined
				}
			});
			review = {
				candidates: res.candidates,
				openFields: res.openFields,
				meta: { model: res.model, promptContext: res.promptContext }
			};
		} catch (e) {
			formError = e instanceof Error ? e.message : String(e);
		} finally {
			generating = false;
		}
	}

	function acceptCandidate(c: Record<string, unknown>) {
		if (!review) return;
		for (const k of review.openFields) pickField(k, c[k]);
		review = null;
	}
	function pickField(k: string, v: unknown) {
		if (!review) return;
		values = { ...values, [k]: v };
		generated = { ...generated, [k]: review.meta };
		manual = new Set([...manual].filter((m) => m !== k));
	}

	async function regenerateField(f: FieldDef) {
		formError = '';
		fieldBusy = f.key;
		try {
			const body = {
				fields: [f.key],
				current: values,
				steeringNotes: steering || undefined,
				force: true,
				lockedFields: lockedKeys.filter((k) => k !== f.key)
			};
			const res = isEdit
				? await api<{
						candidates: Record<string, unknown>[];
						model: string;
						promptContext: unknown;
					}>(`${base}/${row.id}/regenerate-field`, { method: 'POST', body })
				: await api<{
						candidates: Record<string, unknown>[];
						model: string;
						promptContext: unknown;
					}>(`${base}/generate`, { method: 'POST', body: { ...body, overwrite: true } });
			fieldCandidates = {
				...fieldCandidates,
				[f.key]: {
					values: res.candidates.map((c) => c[f.key]),
					meta: { model: res.model, promptContext: res.promptContext }
				}
			};
		} catch (e) {
			formError = e instanceof Error ? e.message : String(e);
		} finally {
			fieldBusy = null;
		}
	}
	function pickFieldCandidate(f: FieldDef, v: unknown) {
		const fc = fieldCandidates[f.key];
		if (!fc) return;
		values = { ...values, [f.key]: v };
		generated = { ...generated, [f.key]: fc.meta };
		manual = new Set([...manual].filter((m) => m !== f.key));
		locked = { ...locked, [f.key]: false };
		discardFieldCandidates(f);
	}
	function discardFieldCandidates(f: FieldDef) {
		const fc = { ...fieldCandidates };
		delete fc[f.key];
		fieldCandidates = fc;
	}

	function applyIssues(e: unknown) {
		if (e instanceof ApiError) {
			const map: Record<string, string> = {};
			for (const i of e.issues) map[i.path || '_'] = i.message;
			errors = map;
			formError = e.issues.length ? 'Fix the highlighted fields.' : e.message;
		} else formError = e instanceof Error ? e.message : String(e);
	}

	function cleanValues(): Record<string, unknown> {
		const out: Record<string, unknown> = {};
		for (const f of def.fields) {
			const v = values[f.key];
			out[f.key] = isEmptyValue(v) && f.kind !== 'tags' && f.kind !== 'locations' ? null : v;
		}
		return out;
	}

	async function save() {
		saving = true;
		formError = '';
		errors = {};
		try {
			const clean = cleanValues();
			const genKeys = Object.keys(generated);
			const anyGen = genKeys.length > 0;
			const meta = anyGen ? generated[genKeys[0]] : undefined;
			let saved: Row;
			if (isEdit) {
				// Generated fields first (unlocks them), then manual/locked changes.
				const genPatch: Record<string, unknown> = {};
				for (const k of genKeys) genPatch[k] = clean[k];
				if (anyGen)
					await api(`${base}/${row.id}`, {
						method: 'PATCH',
						body: { ...genPatch, _generation: meta }
					});
				const manualPatch: Record<string, unknown> = {};
				for (const k of Object.keys(clean))
					if (!genKeys.includes(k) && JSON.stringify(clean[k]) !== JSON.stringify(row[k] ?? null))
						manualPatch[k] = clean[k];
				const explicitLocks = lockedKeys.filter((k) => !(row.userEditedFields ?? []).includes(k));
				const explicitUnlocks = (row.userEditedFields ?? []).filter((k) => !locked[k]);
				saved = await api<Row>(`${base}/${row.id}`, {
					method: 'PATCH',
					body: { ...manualPatch, _lock: explicitLocks, _unlock: explicitUnlocks }
				});
			} else {
				const manualFields = [...new Set([...manual, ...lockedKeys])].filter(
					(k) => !isEmptyValue(clean[k])
				);
				saved = await api<Row>(base, {
					method: 'POST',
					body: { ...clean, _generation: meta, _manualFields: anyGen ? manualFields : undefined }
				});
			}
			afterSave ? afterSave(saved) : goto(`/worlds/${worldId}/${def.route}/${saved.id}`);
		} catch (e) {
			applyIssues(e);
		} finally {
			saving = false;
		}
	}
</script>

<form
	class="flex flex-col gap-[16px]"
	onsubmit={(e) => {
		e.preventDefault();
		save();
	}}
>
	{#if review}
		<CandidateReview
			{def}
			candidates={review.candidates}
			openFields={review.openFields}
			onAccept={acceptCandidate}
			onPickField={pickField}
			onDiscard={() => (review = null)}
			onMore={generateAll}
			busy={generating}
		/>
	{/if}

	{#if def.generatable}
		<div class="glass-card flex flex-col gap-[8px] p-[12px]">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<span class="eyebrow">Steering · optional</span>
				<span class="mono text-[10.5px] text-text-faint"
					>{openCount} open field{openCount === 1 ? '' : 's'} · {lockedKeys.length} locked</span
				>
			</div>
			<textarea
				class="field-input min-h-[44px]"
				placeholder="e.g. make this NPC suspicious of the party; matriarchal and isolationist; ties back to the Sundering"
				bind:value={steering}></textarea>
			<div class="flex flex-wrap items-center gap-2">
				<button
					type="button"
					class="btn btn-gradient"
					disabled={generating || !llmEnabled || openCount === 0}
					onclick={generateAll}
				>
					{generating
						? 'Generating…'
						: `Generate ${openCount} open field${openCount === 1 ? '' : 's'}`}
				</button>
				{#if !llmEnabled}<span class="text-[11px] text-text-dim"
						>Set ANTHROPIC_API_KEY to enable generation. Manual entry works without it.</span
					>{/if}
				{#if openCount === 0 && llmEnabled}<span class="text-[11px] text-text-dim"
						>Every generatable field is filled or locked. Use per-field regenerate to redo one.</span
					>{/if}
			</div>
		</div>
	{/if}

	<div
		class="grid gap-[14px] max-[640px]:!grid-cols-1"
		class:grid-cols-2={!compact}
		class:grid-cols-1={compact}
	>
		{#each def.fields as f (f.key)}
			<div class:col-span-2={!compact && (f.kind === 'textarea' || f.kind === 'locations')}>
				<AiField
					field={f}
					bind:value={values[f.key]}
					bind:locked={
						() => locked[f.key] ?? false,
						(v) => {
							locked = { ...locked, [f.key]: v };
						}
					}
					edited={editedKeys.has(f.key)}
					generated={Boolean(generated[f.key])}
					refOptions={f.ref ? (refs[f.ref] ?? []) : []}
					error={errors[f.key]}
					candidates={fieldCandidates[f.key]?.values ?? null}
					busy={fieldBusy === f.key}
					onRegenerate={def.generatable && llmEnabled ? regenerateField : undefined}
					onPick={pickFieldCandidate}
					onDiscard={discardFieldCandidates}
					{onInput}
				/>
			</div>
		{/each}
	</div>

	{#if formError}<p class="text-[12px]" style="color: var(--color-danger)">{formError}</p>{/if}

	<div class="flex items-center justify-end gap-2">
		{#if onCancel}<button type="button" class="btn btn-ghost" onclick={onCancel}>Cancel</button
			>{/if}
		<button type="submit" class="btn btn-primary" disabled={saving}
			>{saving ? 'Saving…' : isEdit ? 'Save changes' : `Create ${def.label.toLowerCase()}`}</button
		>
	</div>
</form>
