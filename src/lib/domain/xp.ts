/**
 * 5e DMG encounter-building math. Deterministic, no LLM.
 * Tables: DMG p.82 (XP thresholds by character level), p.274–275 (XP by CR),
 * p.82 (encounter multipliers by monster count, adjusted for party size).
 */
import type { Difficulty } from './types.ts';

export const XP_THRESHOLDS: Record<number, Record<Difficulty, number>> = {
	1: { easy: 25, medium: 50, hard: 75, deadly: 100 },
	2: { easy: 50, medium: 100, hard: 150, deadly: 200 },
	3: { easy: 75, medium: 150, hard: 225, deadly: 400 },
	4: { easy: 125, medium: 250, hard: 375, deadly: 500 },
	5: { easy: 250, medium: 500, hard: 750, deadly: 1100 },
	6: { easy: 300, medium: 600, hard: 900, deadly: 1400 },
	7: { easy: 350, medium: 750, hard: 1100, deadly: 1700 },
	8: { easy: 450, medium: 900, hard: 1400, deadly: 2100 },
	9: { easy: 550, medium: 1100, hard: 1600, deadly: 2400 },
	10: { easy: 600, medium: 1200, hard: 1900, deadly: 2800 },
	11: { easy: 800, medium: 1600, hard: 2400, deadly: 3600 },
	12: { easy: 1000, medium: 2000, hard: 3000, deadly: 4500 },
	13: { easy: 1100, medium: 2200, hard: 3400, deadly: 5100 },
	14: { easy: 1250, medium: 2500, hard: 3800, deadly: 5700 },
	15: { easy: 1400, medium: 2800, hard: 4300, deadly: 6400 },
	16: { easy: 1600, medium: 3200, hard: 4800, deadly: 7200 },
	17: { easy: 2000, medium: 3900, hard: 5900, deadly: 8800 },
	18: { easy: 2100, medium: 4200, hard: 6300, deadly: 9500 },
	19: { easy: 2400, medium: 4900, hard: 7300, deadly: 10900 },
	20: { easy: 2800, medium: 5700, hard: 8500, deadly: 12700 }
};

export const CR_XP: Record<string, number> = {
	'0': 10,
	'0.125': 25,
	'0.25': 50,
	'0.5': 100,
	'1': 200,
	'2': 450,
	'3': 700,
	'4': 1100,
	'5': 1800,
	'6': 2300,
	'7': 2900,
	'8': 3900,
	'9': 5000,
	'10': 5900,
	'11': 7200,
	'12': 8400,
	'13': 10000,
	'14': 11500,
	'15': 13000,
	'16': 15000,
	'17': 18000,
	'18': 20000,
	'19': 22000,
	'20': 25000,
	'21': 33000,
	'22': 41000,
	'23': 50000,
	'24': 62000,
	'25': 75000,
	'26': 90000,
	'27': 105000,
	'28': 120000,
	'29': 135000,
	'30': 155000
};

export const CR_OPTIONS = Object.keys(CR_XP);

/** XP for a single creature of the given CR. Accepts "1/4", "0.25", 0.25. */
export function xpForCr(cr: string | number | null | undefined): number {
	if (cr === null || cr === undefined || cr === '') return 0;
	let n: number;
	if (typeof cr === 'number') n = cr;
	else if (cr.includes('/')) {
		const [a, b] = cr.split('/').map(Number);
		n = a / b;
	} else n = Number(cr);
	if (!Number.isFinite(n)) return 0;
	return CR_XP[String(n)] ?? 0;
}

/** Party XP threshold for one difficulty = per-character threshold × party size. */
export function partyThresholds(partyLevel: number, partySize: number): Record<Difficulty, number> {
	const lvl = Math.min(20, Math.max(1, Math.round(partyLevel)));
	const row = XP_THRESHOLDS[lvl];
	const size = Math.max(1, partySize);
	return {
		easy: row.easy * size,
		medium: row.medium * size,
		hard: row.hard * size,
		deadly: row.deadly * size
	};
}

export function xpBudget(partyLevel: number, partySize: number, difficulty: Difficulty): number {
	return partyThresholds(partyLevel, partySize)[difficulty];
}

/**
 * Encounter multiplier from monster count (DMG p.82). Party size shifts one
 * row: fewer than 3 characters → next higher multiplier; 6 or more → next lower.
 */
const MULTIPLIER_ROWS = [1, 1.5, 2, 2.5, 3, 4] as const;

function multiplierRowIndex(count: number): number {
	if (count <= 1) return 0;
	if (count === 2) return 1;
	if (count <= 6) return 2;
	if (count <= 10) return 3;
	if (count <= 14) return 4;
	return 5;
}

export function encounterMultiplier(monsterCount: number, partySize: number): number {
	if (monsterCount <= 0) return 1;
	let idx = multiplierRowIndex(monsterCount);
	if (partySize < 3) idx = Math.min(MULTIPLIER_ROWS.length - 1, idx + 1);
	else if (partySize >= 6) idx = Math.max(0, idx - 1);
	return MULTIPLIER_ROWS[idx];
}

export type CreatureLine = {
	challengeRating: string | number | null | undefined;
	quantity: number;
	/** Allies and hazards don't count toward the party's XP load. */
	role?: 'boss' | 'minion' | 'hazard' | 'ally' | null;
};

export type EncounterXp = {
	/** Raw XP sum of hostile creatures. */
	baseXp: number;
	monsterCount: number;
	multiplier: number;
	/** baseXp × multiplier — the number compared against the budget. */
	adjustedXp: number;
	thresholds: Record<Difficulty, number>;
	budget: number;
	/** Difficulty tier the adjusted XP actually lands in (null = trivial). */
	actualDifficulty: Difficulty | null;
};

export function computeEncounterXp(
	creatures: CreatureLine[],
	partyLevel: number,
	partySize: number,
	targetDifficulty: Difficulty
): EncounterXp {
	const hostile = creatures.filter((c) => c.role !== 'ally' && c.role !== 'hazard');
	const monsterCount = hostile.reduce((n, c) => n + Math.max(0, c.quantity), 0);
	const baseXp = hostile.reduce(
		(n, c) => n + xpForCr(c.challengeRating) * Math.max(0, c.quantity),
		0
	);
	const multiplier = encounterMultiplier(monsterCount, partySize);
	const adjustedXp = Math.round(baseXp * multiplier);
	const thresholds = partyThresholds(partyLevel, partySize);
	let actualDifficulty: Difficulty | null = null;
	if (adjustedXp >= thresholds.deadly) actualDifficulty = 'deadly';
	else if (adjustedXp >= thresholds.hard) actualDifficulty = 'hard';
	else if (adjustedXp >= thresholds.medium) actualDifficulty = 'medium';
	else if (adjustedXp >= thresholds.easy) actualDifficulty = 'easy';
	return {
		baseXp,
		monsterCount,
		multiplier,
		adjustedXp,
		thresholds,
		budget: thresholds[targetDifficulty],
		actualDifficulty
	};
}

export function abilityModifier(score: number): number {
	return Math.floor((score - 10) / 2);
}

export function formatModifier(mod: number): string {
	return mod >= 0 ? `+${mod}` : `${mod}`;
}
