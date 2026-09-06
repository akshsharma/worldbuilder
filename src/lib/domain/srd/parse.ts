/**
 * 5etools bestiary → our stat-block shape. Pure, no I/O.
 * Only creatures flagged `srd` (SRD 5.1, 2014) or `srd52` (SRD 5.2, 2024) are kept.
 */
import { xpForCr } from '../xp.ts';

export type RawMonster = Record<string, unknown> & { name: string; source: string };
export type StatAction = { name: string; description: string };

export type ParsedCreature = {
	name: string;
	source: string;
	page: number | null;
	srdVersion: '5.1' | '5.2';
	size: string;
	creatureType: string;
	typeTags: string[];
	alignment: string;
	cr: string | null;
	xp: number;
	environment: string[];
	resist: string[];
	immune: string[];
	vulnerable: string[];
	conditionImmune: string[];
	bonusActions: StatAction[];
	reactions: StatAction[];
	acNote: string | null;
	isNamedCreature: boolean;
	statBlock: {
		challengeRating: string | null;
		armorClass: number | null;
		hitPoints: number | null;
		hitDice: string | null;
		speed: Record<string, number>;
		abilityScores: { str: number; dex: number; con: number; int: number; wis: number; cha: number };
		savingThrows: Record<string, number>;
		skills: Record<string, number>;
		senses: string | null;
		languages: string | null;
		traits: StatAction[];
		actions: StatAction[];
		legendaryActions: StatAction[];
	};
};

export function isSrd(m: RawMonster): boolean {
	return Boolean(m.srd) || Boolean(m.srd52);
}

export function filterSrd(monsters: RawMonster[]): RawMonster[] {
	return monsters.filter(isSrd);
}

const ATK: Record<string, string> = {
	mw: 'Melee Weapon Attack:',
	rw: 'Ranged Weapon Attack:',
	'mw,rw': 'Melee or Ranged Weapon Attack:',
	ms: 'Melee Spell Attack:',
	rs: 'Ranged Spell Attack:',
	'ms,rs': 'Melee or Ranged Spell Attack:',
	mp: 'Melee Power Attack:',
	rp: 'Ranged Power Attack:'
};
const ATKR: Record<string, string> = {
	m: 'Melee Attack Roll:',
	r: 'Ranged Attack Roll:',
	'm,r': 'Melee or Ranged Attack Roll:'
};
const ABILITY: Record<string, string> = {
	str: 'Strength',
	dex: 'Dexterity',
	con: 'Constitution',
	int: 'Intelligence',
	wis: 'Wisdom',
	cha: 'Charisma'
};

/** `{@tag body|source|display}` → readable text. Innermost tags are resolved first, so nesting works. */
export function renderMarkup(text: string): string {
	let out = text;
	const re = /\{@(\w+)(?:\s+([^{}]*))?\}/;
	for (let i = 0; i < 50 && re.test(out); i++) {
		out = out.replace(re, (_, tag: string, body: string | undefined) =>
			renderTag(tag, (body ?? '').trim())
		);
	}
	return out
		.replace(/\s+([,.;:])/g, '$1')
		.replace(/[ \t]{2,}/g, ' ')
		.trim();
}

function renderTag(tag: string, body: string): string {
	const parts = body.split('|');
	const display = parts.length >= 3 && parts[2] ? parts[2] : parts[0];
	switch (tag) {
		case 'atk':
			return ATK[body] ?? 'Attack:';
		case 'atkr':
			return ATKR[body] ?? 'Attack Roll:';
		case 'hit':
			return body.startsWith('-') ? body : `+${body}`;
		case 'h':
			return 'Hit: ';
		case 'hom':
			return 'Hit or Miss: ';
		case 'dc':
			return `DC ${body}`;
		case 'damage':
		case 'dice':
		case 'd20':
			return display;
		case 'recharge':
			return body ? `(Recharge ${body}–6)` : '(Recharge 6)';
		case 'actSave':
			return `${ABILITY[body] ?? body} Saving Throw:`;
		case 'actSaveFail':
			return 'Failure:';
		case 'actSaveSuccess':
			return 'Success:';
		case 'actSaveSuccessOrFail':
			return 'Failure or Success:';
		case 'actSaveFailBy':
			return `Failure by ${body} or More:`;
		case 'actTrigger':
			return 'Trigger:';
		case 'actResponse':
			return 'Response:';
		case 'hitYourSpellAttack':
			return 'your spell attack modifier';
		case 'b':
		case 'bold':
		case 'i':
		case 'italic':
		case 'u':
			return display;
		default:
			// condition, spell, item, creature, skill, action, status, hazard, variantrule, quickref, sense, book…
			return display;
	}
}

type Entry =
	string | { type?: string; name?: string; entries?: Entry[]; items?: Entry[]; entry?: Entry };

export function renderEntries(entries: Entry[] | undefined): string {
	if (!entries) return '';
	const lines: string[] = [];
	for (const e of entries) {
		if (typeof e === 'string') lines.push(renderMarkup(e));
		else if (e.type === 'list' && e.items) {
			for (const it of e.items) {
				if (typeof it === 'string') lines.push(`• ${renderMarkup(it)}`);
				else if (it.entry !== undefined)
					lines.push(
						`• ${it.name ? `${renderMarkup(it.name)}: ` : ''}${renderEntries([it.entry])}`
					);
				else
					lines.push(
						`• ${it.name ? `${renderMarkup(it.name)}: ` : ''}${renderEntries(it.entries)}`
					);
			}
		} else if (e.entries)
			lines.push(`${e.name ? `${renderMarkup(e.name)}. ` : ''}${renderEntries(e.entries)}`);
		else if (e.entry !== undefined) lines.push(renderEntries([e.entry]));
	}
	return lines.join('\n');
}

function actions(list: unknown): StatAction[] {
	if (!Array.isArray(list)) return [];
	return list
		.filter((t): t is { name?: string; entries?: Entry[] } => typeof t === 'object' && t !== null)
		.map((t) => ({ name: renderMarkup(t.name ?? ''), description: renderEntries(t.entries) }));
}

/** "1/4" → "0.25" so it fits the NUMERIC stat_blocks.challenge_rating column. */
export function crDecimal(cr: string | null): string | null {
	if (cr == null) return null;
	if (cr.includes('/')) {
		const [a, b] = cr.split('/').map(Number);
		return String(a / b);
	}
	return cr;
}

export function parseCr(cr: unknown): { cr: string | null; xp: number } {
	if (typeof cr === 'string') return { cr, xp: xpForCr(cr) };
	if (cr && typeof cr === 'object') {
		const o = cr as { cr?: string; xp?: number };
		const c = o.cr ?? null;
		return { cr: c, xp: typeof o.xp === 'number' ? o.xp : xpForCr(c) };
	}
	return { cr: null, xp: 0 };
}

const SIZE: Record<string, string> = {
	T: 'Tiny',
	S: 'Small',
	M: 'Medium',
	L: 'Large',
	H: 'Huge',
	G: 'Gargantuan'
};

export function parseAlignment(a: unknown): string {
	if (!Array.isArray(a) || a.length === 0) return 'unaligned';
	const strs = a.filter((x): x is string => typeof x === 'string');
	if (strs.length === 0) {
		const alts = a
			.filter(
				(x): x is { alignment: string[] } => typeof x === 'object' && x !== null && 'alignment' in x
			)
			.map((x) => parseAlignment(x.alignment));
		return alts.join(' or ') || 'unaligned';
	}
	if (strs.includes('U')) return 'unaligned';
	if (strs.includes('A')) return 'any alignment';
	const axis1 =
		strs.find((s) => s === 'L' || s === 'C') ?? (strs.includes('NX') || strs.length > 1 ? 'N' : '');
	const axis2 =
		strs.find((s) => s === 'G' || s === 'E') ?? (strs.includes('NY') || strs.length > 1 ? 'N' : '');
	const code = `${axis1}${axis2}`;
	return code === 'NN' || code === '' ? 'N' : code;
}

function modNumber(v: unknown): number {
	if (typeof v === 'number') return v;
	if (typeof v === 'string') return Number(v.replace(/\s/g, '')) || 0;
	return 0;
}

function numberMap(obj: unknown): Record<string, number> {
	const out: Record<string, number> = {};
	if (obj && typeof obj === 'object')
		for (const [k, v] of Object.entries(obj as Record<string, unknown>))
			if (typeof v !== 'object') out[k] = modNumber(v);
	return out;
}

function speed(obj: unknown): Record<string, number> {
	const out: Record<string, number> = {};
	if (obj && typeof obj === 'object') {
		for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
			if (typeof v === 'number') out[k] = v;
			else if (v && typeof v === 'object' && typeof (v as { number?: number }).number === 'number')
				out[k] = (v as { number: number }).number;
		}
	}
	return out;
}

function flatList(list: unknown): string[] {
	if (!Array.isArray(list)) return [];
	const out: string[] = [];
	for (const x of list) {
		if (typeof x === 'string') out.push(x);
		else if (x && typeof x === 'object') {
			const o = x as { special?: string; note?: string; preNote?: string } & Record<
				string,
				unknown
			>;
			if (o.special) out.push(renderMarkup(o.special));
			else {
				const key = ['resist', 'immune', 'vulnerable', 'conditionImmune'].find((k) =>
					Array.isArray(o[k])
				);
				const inner = key ? flatList(o[key]) : [];
				out.push(
					[o.preNote, inner.join(', '), o.note]
						.filter(Boolean)
						.map((s) => renderMarkup(String(s)))
						.join(' ')
				);
			}
		}
	}
	return out.filter(Boolean);
}

function spellcastingTraits(list: unknown): StatAction[] {
	if (!Array.isArray(list)) return [];
	return list.map((s) => {
		const o = s as Record<string, unknown>;
		const lines: string[] = [];
		if (Array.isArray(o.headerEntries)) lines.push(renderEntries(o.headerEntries as Entry[]));
		const spellList = (arr: unknown) =>
			Array.isArray(arr) ? arr.map((x) => renderMarkup(String(x))).join(', ') : '';
		if (o.will) lines.push(`At will: ${spellList(o.will)}`);
		for (const [k, v] of Object.entries((o.daily as Record<string, unknown>) ?? {}))
			lines.push(`${k.replace('e', '')}/day${k.endsWith('e') ? ' each' : ''}: ${spellList(v)}`);
		for (const [k, v] of Object.entries((o.restLong as Record<string, unknown>) ?? {}))
			lines.push(`${k.replace('e', '')}/long rest: ${spellList(v)}`);
		for (const [k, v] of Object.entries((o.recharge as Record<string, unknown>) ?? {}))
			lines.push(`Recharge ${k}–6: ${spellList(v)}`);
		for (const [lvl, v] of Object.entries(
			(o.spells as Record<string, { slots?: number; spells?: unknown }>) ?? {}
		)) {
			lines.push(
				`${lvl === '0' ? 'Cantrips (at will)' : `Level ${lvl}${v.slots ? ` (${v.slots} slots)` : ''}`}: ${spellList(v.spells)}`
			);
		}
		if (Array.isArray(o.footerEntries)) lines.push(renderEntries(o.footerEntries as Entry[]));
		return {
			name: renderMarkup(String(o.name ?? 'Spellcasting')),
			description: lines.filter(Boolean).join('\n')
		};
	});
}

export function parseMonster(m: RawMonster): ParsedCreature {
	const { cr, xp } = parseCr(m.cr);
	const hp = (m.hp ?? {}) as { average?: number; formula?: string; special?: string };
	const acList = Array.isArray(m.ac) ? m.ac : [];
	const first = acList[0];
	const armorClass =
		typeof first === 'number'
			? first
			: first && typeof first === 'object'
				? ((first as { ac?: number }).ac ?? null)
				: null;
	const acNotes = acList
		.map((a) =>
			a && typeof a === 'object'
				? [
						(a as { from?: string[] }).from?.map(renderMarkup).join(', '),
						(a as { condition?: string }).condition
							? renderMarkup((a as { condition: string }).condition)
							: null
					]
						.filter(Boolean)
						.join(' ')
				: null
		)
		.filter((s): s is string => Boolean(s));
	const typeRaw = m.type;
	const typeObj =
		typeRaw && typeof typeRaw === 'object'
			? (typeRaw as { type?: unknown; tags?: unknown[]; swarmSize?: string })
			: null;
	const creatureType =
		typeof typeRaw === 'string'
			? typeRaw
			: typeof typeObj?.type === 'string'
				? typeObj.type
				: typeObj?.type && typeof typeObj.type === 'object'
					? ((typeObj.type as { choose?: string[] }).choose?.join(' or ') ?? 'unknown')
					: 'unknown';
	const typeTags = (typeObj?.tags ?? []).map((t) =>
		typeof t === 'string' ? t : String((t as { tag?: string }).tag ?? '')
	);
	const sizes = Array.isArray(m.size) ? (m.size as string[]).map((s) => SIZE[s] ?? s) : [];
	const senses = [
		...(Array.isArray(m.senses) ? (m.senses as string[]).map(renderMarkup) : []),
		typeof m.passive === 'number' ? `passive Perception ${m.passive}` : null
	]
		.filter(Boolean)
		.join(', ');
	const languages = Array.isArray(m.languages)
		? (m.languages as string[]).map(renderMarkup).join(', ')
		: null;
	const ability = (k: string) => (typeof m[k] === 'number' ? (m[k] as number) : 10);

	return {
		name: m.name,
		source: m.source,
		page: typeof m.page === 'number' ? m.page : null,
		srdVersion: m.srd52 ? '5.2' : '5.1',
		size: sizes.join(' or ') || 'Medium',
		creatureType: typeObj?.swarmSize
			? `swarm of ${SIZE[typeObj.swarmSize] ?? typeObj.swarmSize} ${creatureType}s`
			: creatureType,
		typeTags,
		alignment: parseAlignment(m.alignment),
		cr,
		xp,
		environment: Array.isArray(m.environment) ? (m.environment as string[]) : [],
		resist: flatList(m.resist),
		immune: flatList(m.immune),
		vulnerable: flatList(m.vulnerable),
		conditionImmune: flatList(m.conditionImmune),
		bonusActions: actions(m.bonus),
		reactions: actions(m.reaction),
		acNote: acNotes.length ? acNotes.join('; ') : null,
		isNamedCreature: Boolean(m.isNamedCreature),
		statBlock: {
			challengeRating: crDecimal(cr),
			armorClass,
			hitPoints: typeof hp.average === 'number' ? hp.average : null,
			hitDice: hp.formula ?? hp.special ?? null,
			speed: speed(m.speed),
			abilityScores: {
				str: ability('str'),
				dex: ability('dex'),
				con: ability('con'),
				int: ability('int'),
				wis: ability('wis'),
				cha: ability('cha')
			},
			savingThrows: numberMap(m.save),
			skills: numberMap(m.skill),
			senses: senses || null,
			languages,
			traits: [...actions(m.trait), ...spellcastingTraits(m.spellcasting)],
			actions: actions(m.action),
			legendaryActions: actions(m.legendary)
		}
	};
}
