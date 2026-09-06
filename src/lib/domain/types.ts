/** Shared literal unions (kept free of server imports so the client can use them). */
export const DIFFICULTIES = ['easy', 'medium', 'hard', 'deadly'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const CREATURE_ROLES = ['boss', 'minion', 'hazard', 'ally'] as const;
export type CreatureRole = (typeof CREATURE_ROLES)[number];
export const TOWN_SIZES = ['thorp', 'hamlet', 'village', 'town', 'city', 'metropolis'] as const;
export type TownSize = (typeof TOWN_SIZES)[number];
export const STANCES = [
	'allied',
	'opposed',
	'neutral',
	'outlawed',
	'infiltrating',
	'vassal'
] as const;
export type Stance = (typeof STANCES)[number];
export const PRESENCE_LEVELS = ['dominant', 'notable', 'minor', 'secret'] as const;
export type PresenceLevel = (typeof PRESENCE_LEVELS)[number];
export const MAP_SCALES = ['world', 'continent', 'region', 'town', 'building'] as const;
export type MapScale = (typeof MAP_SCALES)[number];
export const ALIGNMENTS = ['LG', 'NG', 'CG', 'LN', 'N', 'CN', 'LE', 'NE', 'CE'] as const;
export const THEMES = ['glass-dark', 'light', 'fantasy'] as const;
export type Theme = (typeof THEMES)[number];
