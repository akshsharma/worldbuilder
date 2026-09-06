/**
 * Prompt templates. One system prompt (stable → cacheable), one user prompt
 * builder that folds in structured context, current state, locks and steering.
 */
import { ENTITIES, type EntityType } from '$lib/domain/entities';
import type { ContextBundle } from '../services/context';

export const SYSTEM_PROMPT = `You are the lore engine inside a 5e D&D world-building tool. You produce content for one entity at a time.

The tool's whole value is internal consistency. You will be given a structured snapshot of the world this entity lives in: its pantheon, calendar, history, kingdoms, factions, towns, and related NPCs, each with numeric ids. Everything you write must fit that snapshot: reference real deities by their actual names and domains, place years inside real eras and never past the calendar's current year, respect kingdom/faction stances and town faction presence, and reuse established names rather than inventing parallel ones. When a field is a reference (a *_Id field) answer with an id that appears in the snapshot, or null.

Rules:
- Fields the user has already filled or locked are hard constraints. Build around them; never contradict them.
- Only produce the fields you are asked for. Do not restate constraints.
- Write specific, concrete prose with texture (names, materials, smells, habits). No generic fantasy filler, no clichés like "shrouded in mystery".
- Keep each candidate distinct from the others in premise, not just wording.
- Match the world's genre tags and tone notes. If the tone says grim, be grim.
- Use 5e vocabulary correctly (alignments as two-letter codes like LG/CN/NE, cleric domains, class names).`;

export type PromptInput = {
	type: EntityType;
	context: ContextBundle;
	current: Record<string, unknown>;
	openFields: string[];
	lockedFields: string[];
	steeringNotes?: string;
	count: number;
};

export function buildEntityPrompt(input: PromptInput): string {
	const def = ENTITIES[input.type];
	const fieldDocs = def.fields
		.filter((f) => input.openFields.includes(f.key))
		.map(
			(f) =>
				`- ${f.key} (${f.kind}${f.options ? `: one of ${f.options.join('|')}` : ''}${f.ref ? `: id of a ${f.ref} from the snapshot, or null` : ''})${f.hint ? ` — ${f.hint}` : ''}`
		)
		.join('\n');
	const known = Object.entries(input.current)
		.filter(
			([k, v]) =>
				def.fields.some((f) => f.key === k) &&
				v !== null &&
				v !== undefined &&
				v !== '' &&
				!(Array.isArray(v) && v.length === 0)
		)
		.map(
			([k, v]) => `- ${k}${input.lockedFields.includes(k) ? ' (locked)' : ''}: ${JSON.stringify(v)}`
		)
		.join('\n');

	const parts = [
		`# Task\nGenerate ${input.count} distinct candidates for a ${def.label.toLowerCase()} in the world "${input.context.world.name}". Return them as {"candidates": [...]}, each candidate an object containing exactly these fields:\n${fieldDocs}`,
		`# Already decided (hard constraints)\n${known || '(nothing yet — this is a blank entity)'}`
	];
	if (input.steeringNotes?.trim())
		parts.push(`# Steering from the user\n${input.steeringNotes.trim()}`);
	parts.push(`# World snapshot\n${renderContext(input.context, input.type)}`);
	return parts.join('\n\n');
}

function renderContext(ctx: ContextBundle, type: EntityType): string {
	const out: string[] = [];
	out.push(
		`World: ${ctx.world.name}\nGenre tags: ${ctx.world.genreTags.join(', ') || 'none'}\nTone notes: ${ctx.world.toneNotes || 'none'}`
	);
	if (ctx.pantheon)
		out.push(
			section(
				'Pantheon',
				ctx.pantheon.length
					? ctx.pantheon.map(
							(d) =>
								`[${d.id}] ${d.name}${d.titles?.length ? ` (${d.titles.join(', ')})` : ''} — ${d.alignment ?? '?'}; domains: ${d.domains?.join(', ') || '?'}${d.tenets ? `; tenets: ${trim(d.tenets, 160)}` : ''}`
						)
					: ['(empty)']
			)
		);
	if (ctx.calendar !== undefined) {
		out.push(
			ctx.calendar
				? section('Calendar', [
						`${ctx.calendar.name}: ${ctx.calendar.months.length} months (${ctx.calendar.months.map((m) => `${m.name} ${m.days}d`).join(', ')}); current year ${ctx.calendar.currentYear ?? 1}`,
						...ctx.calendar.holyDays.map(
							(h) =>
								`holy day: ${h.name} on month ${h.monthIndex + 1} day ${h.day}${h.deityId ? ` (deity ${h.deityId})` : ''}`
						)
					])
				: section('Calendar', ['(none defined — avoid naming months)'])
		);
	}
	if (ctx.eras)
		out.push(
			section(
				'Eras',
				ctx.eras.length
					? ctx.eras.map(
							(e) =>
								`[${e.id}] ${e.name}: ${e.startYear ?? '?'}–${e.endYear ?? 'present'}${e.description ? ` — ${trim(e.description, 140)}` : ''}`
						)
					: ['(none)']
			)
		);
	if (ctx.events)
		out.push(
			section(
				'Events',
				ctx.events.length
					? ctx.events.map(
							(e) =>
								`[${e.id}] year ${e.year ?? '?'}: ${e.name}${refs({ era: e.eraId, deity: e.deityId, kingdom: e.kingdomId, faction: e.factionId })} — ${trim(e.description ?? '', 140)}`
						)
					: ['(none)']
			)
		);
	if (ctx.kingdoms)
		out.push(
			section(
				'Kingdoms',
				ctx.kingdoms.length
					? ctx.kingdoms.map(
							(k) =>
								`[${k.id}] ${k.name} — ${k.governmentType ?? '?'}, ${k.alignment ?? '?'}, founded ${k.foundingYear ?? '?'}${refs({ patronDeity: k.patronDeityId, capitalTown: k.capitalTownId })} — ${trim(k.description ?? '', 160)}`
						)
					: ['(none)']
			)
		);
	if (ctx.factions)
		out.push(
			section(
				'Factions',
				ctx.factions.length
					? ctx.factions.map(
							(f) =>
								`[${f.id}] ${f.name} — ${f.factionType ?? '?'}, ${f.alignment ?? '?'}${refs({ patronDeity: f.patronDeityId, hqTown: f.headquartersTownId })}; goals: ${trim(f.goals ?? '', 120)}; methods: ${trim(f.methods ?? '', 100)}${f.stances?.length ? `; stances: ${f.stances.map((st) => `kingdom ${st.kingdomId}=${st.stance}`).join(', ')}` : ''}`
						)
					: ['(none)']
			)
		);
	if (ctx.towns)
		out.push(
			section(
				'Towns',
				ctx.towns.length
					? ctx.towns.map(
							(t) =>
								`[${t.id}] ${t.name} — ${t.size ?? '?'}, pop ${t.population ?? '?'}, ${t.government ?? '?'}${refs({ kingdom: t.kingdomId })}${t.factionPresence?.length ? `; factions: ${t.factionPresence.map((p) => `${p.factionId}=${p.presenceLevel}`).join(', ')}` : ''}${t.notableLocations?.length ? `; places: ${t.notableLocations.map((l) => `${l.name} (${l.type})`).join(', ')}` : ''} — ${trim(t.description ?? '', 140)}`
						)
					: ['(none)']
			)
		);
	if (ctx.npcs)
		out.push(
			section(
				type === 'encounter' ? 'NPCs (hook NPC includes their secret)' : 'Nearby NPCs',
				ctx.npcs.length
					? ctx.npcs.map(
							(n) =>
								`[${n.id}] ${n.name} — ${n.race ?? '?'} ${n.role ?? ''}${refs({ town: n.townId, faction: n.factionId })}; ${trim(n.personalityTraits ?? n.description ?? '', 120)}${n.secret ? `; SECRET: ${trim(n.secret, 200)}` : ''}`
						)
					: ['(none)']
			)
		);
	return out.join('\n\n');
}

function section(title: string, lines: string[]): string {
	return `## ${title}\n${lines.join('\n')}`;
}
function refs(map: Record<string, number | null | undefined>): string {
	const parts = Object.entries(map)
		.filter(([, v]) => typeof v === 'number')
		.map(([k, v]) => `${k}=${v}`);
	return parts.length ? ` [${parts.join(', ')}]` : '';
}
function trim(s: string, n: number): string {
	return s.length > n ? s.slice(0, n - 1) + '…' : s;
}
