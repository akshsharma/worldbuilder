import { describe, expect, it } from 'vitest';
import { ENTITIES, entityInputSchema, generationOutputSchema, openFieldKeys } from './entities';

describe('entity registry', () => {
	it('every generatable entity has a required name and a description', () => {
		for (const def of Object.values(ENTITIES)) {
			expect(def.fields.find((f) => f.key === 'name')?.required).toBe(true);
			if (def.generatable) expect(def.fields.some((f) => f.generatable)).toBe(true);
		}
	});

	it('create schema requires name; patch schema does not', () => {
		expect(() => entityInputSchema('deity', 'create').parse({ alignment: 'LG' })).toThrow();
		expect(entityInputSchema('deity', 'patch').parse({ alignment: 'LG' })).toEqual({
			alignment: 'LG'
		});
		expect(() => entityInputSchema('deity', 'patch').parse({ alignment: 'Lawful Good' })).toThrow();
		expect(() =>
			entityInputSchema('town', 'create').parse({ name: 'X', size: 'megacity' })
		).toThrow();
		expect(() => entityInputSchema('npc', 'create').parse({ name: 'X', bogus: 1 })).toThrow();
	});

	it('openFieldKeys excludes locked and filled fields (fill-the-blanks)', () => {
		const open = openFieldKeys('npc', { name: 'Ilse', race: '', secret: 'x' }, ['flaws']);
		expect(open).not.toContain('name');
		expect(open).not.toContain('secret');
		expect(open).not.toContain('flaws');
		expect(open).toContain('race');
		expect(open).toContain('description');
		// with overwrite, filled fields are open again but locks still hold
		const all = openFieldKeys('npc', { name: 'Ilse' }, ['flaws'], { onlyEmpty: false });
		expect(all).toContain('name');
		expect(all).not.toContain('flaws');
	});

	it('generation output schema contains exactly the open fields and rejects extras', () => {
		const schema = generationOutputSchema('kingdom', ['name', 'governmentType', 'patronDeityId']);
		expect(Object.keys(schema.shape).sort()).toEqual(['governmentType', 'name', 'patronDeityId']);
		expect(
			schema.parse({ name: 'Corvel', governmentType: 'monarchy', patronDeityId: null })
		).toBeTruthy();
		expect(() => schema.parse({ name: 'Corvel', governmentType: 'monarchy' })).toThrow();
		// non-generatable fields are never in the output schema even if requested
		expect(
			Object.keys(generationOutputSchema('encounter', ['partyLevel', 'narrativeHook']).shape)
		).toEqual(['narrativeHook']);
	});
});
