import type { ParamMatcher } from '@sveltejs/kit';
import { ENTITY_TYPES } from '$lib/domain/entities';

export const match: ParamMatcher = (param) => (ENTITY_TYPES as readonly string[]).includes(param);
