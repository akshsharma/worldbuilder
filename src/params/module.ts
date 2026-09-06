import type { ParamMatcher } from '@sveltejs/kit';
export const match: ParamMatcher = (param) =>
	['pantheon', 'kingdoms', 'factions', 'towns'].includes(param);
