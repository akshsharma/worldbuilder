import { describe, expect, it } from 'vitest';
import {
	abilityModifier,
	computeEncounterXp,
	encounterMultiplier,
	partyThresholds,
	xpBudget,
	xpForCr
} from './xp';

describe('DMG XP tables', () => {
	it('maps CR to XP, including fractional CRs in either notation', () => {
		expect(xpForCr(0)).toBe(10);
		expect(xpForCr('1/4')).toBe(50);
		expect(xpForCr('0.25')).toBe(50);
		expect(xpForCr(0.5)).toBe(100);
		expect(xpForCr('5')).toBe(1800);
		expect(xpForCr(30)).toBe(155000);
		expect(xpForCr(null)).toBe(0);
		expect(xpForCr('garbage')).toBe(0);
	});

	it('scales per-character thresholds by party size', () => {
		expect(partyThresholds(5, 4)).toEqual({ easy: 1000, medium: 2000, hard: 3000, deadly: 4400 });
		expect(xpBudget(1, 1, 'deadly')).toBe(100);
		expect(xpBudget(20, 6, 'easy')).toBe(2800 * 6);
	});

	it('applies the monster-count multiplier with party-size shifts', () => {
		expect(encounterMultiplier(1, 4)).toBe(1);
		expect(encounterMultiplier(2, 4)).toBe(1.5);
		expect(encounterMultiplier(5, 4)).toBe(2);
		expect(encounterMultiplier(8, 4)).toBe(2.5);
		expect(encounterMultiplier(12, 4)).toBe(3);
		expect(encounterMultiplier(15, 4)).toBe(4);
		// fewer than 3 PCs → one row up; 6+ → one row down
		expect(encounterMultiplier(1, 2)).toBe(1.5);
		expect(encounterMultiplier(5, 6)).toBe(1.5);
		expect(encounterMultiplier(15, 2)).toBe(4);
		expect(encounterMultiplier(1, 6)).toBe(1);
	});

	it('computes an encounter: 5 creatures, party 4 × level 5, hard', () => {
		// 1 boss CR3 (700) + 4 minions CR1/2 (100 each) = 1100 raw, ×2 for 5 monsters = 2200 → medium
		const xp = computeEncounterXp(
			[
				{ challengeRating: 3, quantity: 1, role: 'boss' },
				{ challengeRating: '0.5', quantity: 4, role: 'minion' },
				{ challengeRating: 5, quantity: 1, role: 'ally' } // allies don't count
			],
			5,
			4,
			'hard'
		);
		expect(xp.baseXp).toBe(1100);
		expect(xp.monsterCount).toBe(5);
		expect(xp.multiplier).toBe(2);
		expect(xp.adjustedXp).toBe(2200);
		expect(xp.budget).toBe(3000);
		expect(xp.actualDifficulty).toBe('medium');
	});

	it('flags trivial encounters as null difficulty', () => {
		expect(
			computeEncounterXp([{ challengeRating: 0, quantity: 1 }], 10, 4, 'easy').actualDifficulty
		).toBeNull();
	});

	it('ability modifiers follow floor((score-10)/2)', () => {
		expect(abilityModifier(10)).toBe(0);
		expect(abilityModifier(11)).toBe(0);
		expect(abilityModifier(8)).toBe(-1);
		expect(abilityModifier(20)).toBe(5);
		expect(abilityModifier(1)).toBe(-5);
	});
});
