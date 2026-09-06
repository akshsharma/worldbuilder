import { describe, expect, it } from 'vitest';
import {
	filterSrd,
	parseAlignment,
	parseCr,
	parseMonster,
	renderEntries,
	renderMarkup
} from './parse.ts';

const goblin = {
	name: 'Goblin',
	source: 'MM',
	page: 166,
	srd: true,
	size: ['S'],
	type: { type: 'humanoid', tags: ['goblinoid'] },
	alignment: ['N', 'E'],
	ac: [{ ac: 15, from: ['{@item leather armor|phb}', '{@item shield|phb}'] }],
	hp: { average: 7, formula: '2d6' },
	speed: { walk: 30 },
	str: 8,
	dex: 14,
	con: 10,
	int: 10,
	wis: 8,
	cha: 8,
	skill: { stealth: '+6' },
	senses: ['darkvision 60 ft.'],
	passive: 9,
	languages: ['Common', 'Goblin'],
	cr: '1/4',
	trait: [
		{
			name: 'Nimble Escape',
			entries: [
				'The goblin can take the {@action Disengage} or {@action Hide} action as a bonus action on each of its turns.'
			]
		}
	],
	action: [
		{
			name: 'Scimitar',
			entries: [
				'{@atk mw} {@hit 4} to hit, reach 5 ft., one target. {@h}5 ({@damage 1d6 + 2}) slashing damage.'
			]
		}
	],
	environment: ['forest', 'hill']
};

const dragon2024 = {
	name: 'Adult Red Dragon',
	source: 'XMM',
	srd52: true,
	size: ['H'],
	type: 'dragon',
	alignment: ['C', 'E'],
	ac: [19],
	hp: { average: 256, formula: '19d12 + 133' },
	speed: { walk: 40, climb: 40, fly: { number: 80, condition: '(hover)' }, canHover: true },
	str: 27,
	dex: 10,
	con: 25,
	int: 16,
	wis: 13,
	cha: 23,
	save: { dex: '+6', wis: '+7' },
	cr: { cr: '17', xpLair: 20000 },
	action: [
		{
			name: 'Fire Breath {@recharge 5}',
			entries: [
				'{@actSave dex} {@dc 21}, each creature in a 60-foot {@variantrule Cone [Area of Effect]|XPHB|Cone}. {@actSaveFail} 56 ({@damage 16d6}) Fire damage. {@actSaveSuccess} Half damage.'
			]
		}
	],
	legendary: [
		{
			name: 'Commanding Presence',
			entries: ['The dragon uses Spellcasting to cast {@spell Command|XPHB} (level 2 version).']
		}
	],
	spellcasting: [
		{
			name: 'Spellcasting',
			headerEntries: ['The dragon casts one of the following spells (spell save {@dc 19}):'],
			will: ['{@spell Command|XPHB}', '{@spell Detect Magic|XPHB}'],
			daily: { '1e': ['{@spell Fireball|XPHB}'] },
			ability: 'cha'
		}
	],
	resist: ['fire', { resist: ['bludgeoning'], note: 'from nonmagical attacks', cond: true }]
};

describe('5etools markup', () => {
	it('renders attack, hit, damage and reference tags to plain text', () => {
		expect(
			renderMarkup(
				'{@atk mw} {@hit 4} to hit, reach 5 ft., one target. {@h}5 ({@damage 1d6 + 2}) slashing damage.'
			)
		).toBe(
			'Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 5 (1d6 + 2) slashing damage.'
		);
		expect(
			renderMarkup('{@condition Charmed|XPHB} or {@variantrule Cone [Area of Effect]|XPHB|Cone}')
		).toBe('Charmed or Cone');
		expect(
			renderMarkup(
				'{@actSave dex} {@dc 21}. {@actSaveFail} 56 ({@damage 16d6}) Fire damage. {@actSaveSuccess} Half damage.'
			)
		).toBe('Dexterity Saving Throw: DC 21. Failure: 56 (16d6) Fire damage. Success: Half damage.');
		expect(renderMarkup('Acid Breath {@recharge 5}')).toBe('Acid Breath (Recharge 5–6)');
		expect(renderMarkup('Spray {@recharge}')).toBe('Spray (Recharge 6)');
	});

	it('renders list entries as bullets', () => {
		expect(
			renderEntries([
				'Roll a {@dice d8}:',
				{
					type: 'list',
					items: [{ type: 'item', name: '1-4', entry: 'Nothing.' }, 'Something else']
				}
			])
		).toBe('Roll a d8:\n• 1-4: Nothing.\n• Something else');
	});
});

describe('parseMonster', () => {
	it('keeps only SRD-flagged creatures', () => {
		expect(filterSrd([goblin, dragon2024, { name: 'X', source: 'Y' }]).map((m) => m.name)).toEqual([
			'Goblin',
			'Adult Red Dragon'
		]);
	});

	it('parses a 2014 SRD monster into a stat block', () => {
		const g = parseMonster(goblin);
		expect(g.srdVersion).toBe('5.1');
		expect(g.size).toBe('Small');
		expect(g.creatureType).toBe('humanoid');
		expect(g.typeTags).toEqual(['goblinoid']);
		expect(g.alignment).toBe('NE');
		expect(g.cr).toBe('1/4');
		expect(g.xp).toBe(50);
		expect(g.acNote).toBe('leather armor, shield');
		expect(g.statBlock).toMatchObject({
			challengeRating: '0.25',
			armorClass: 15,
			hitPoints: 7,
			hitDice: '2d6',
			speed: { walk: 30 },
			skills: { stealth: 6 },
			senses: 'darkvision 60 ft., passive Perception 9',
			languages: 'Common, Goblin'
		});
		expect(g.statBlock.traits[0].description).toBe(
			'The goblin can take the Disengage or Hide action as a bonus action on each of its turns.'
		);
		expect(g.statBlock.actions[0].name).toBe('Scimitar');
	});

	it('parses a 2024 SRD monster with object CR, conditional speed, spellcasting and mixed resistances', () => {
		const d = parseMonster(dragon2024);
		expect(d.srdVersion).toBe('5.2');
		expect(d.cr).toBe('17');
		expect(d.xp).toBe(18000);
		expect(d.alignment).toBe('CE');
		expect(d.statBlock.speed).toEqual({ walk: 40, climb: 40, fly: 80 });
		expect(d.statBlock.savingThrows).toEqual({ dex: 6, wis: 7 });
		expect(d.statBlock.actions[0].name).toBe('Fire Breath (Recharge 5–6)');
		expect(d.statBlock.legendaryActions).toHaveLength(1);
		const sc = d.statBlock.traits.find((t) => t.name === 'Spellcasting')!;
		expect(sc.description).toContain('At will: Command, Detect Magic');
		expect(sc.description).toContain('1/day each: Fireball');
		expect(d.resist).toEqual(['fire', 'bludgeoning from nonmagical attacks']);
	});

	it('handles CR and alignment edge cases', () => {
		expect(parseCr(undefined)).toEqual({ cr: null, xp: 0 });
		expect(parseCr({ cr: '5', xp: 9999 })).toEqual({ cr: '5', xp: 9999 });
		expect(parseAlignment(['U'])).toBe('unaligned');
		expect(parseAlignment(['A'])).toBe('any alignment');
		expect(parseAlignment(['N'])).toBe('N');
		expect(parseAlignment(['L', 'G'])).toBe('LG');
		expect(
			parseAlignment([
				{ alignment: ['N', 'G'], chance: 50 },
				{ alignment: ['N', 'E'], chance: 50 }
			])
		).toBe('NG or NE');
		expect(
			parseMonster({ ...goblin, hp: { special: 'half its summoner' } }).statBlock
		).toMatchObject({ hitPoints: null, hitDice: 'half its summoner' });
	});
});
