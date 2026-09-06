/** Contract between a page's load() and the world layout's contextual sidebar. */
import type { EntityType } from './domain/entities';
import type { ContextRow } from './server/services/context';

export type Gap = { title: string; rows: string[]; href: string };

export type SidebarBlock =
	| { kind: 'gaps'; gaps: Gap[] }
	| { kind: 'context'; rows: ContextRow[]; entity: EntityType; generateHref: string }
	| {
			kind: 'filters';
			towns: { id: number; name: string; count: number }[];
			factions: { id: number; name: string; count: number }[];
	  }
	| { kind: 'tools'; scale: 'hex' | 'town' | 'building' }
	| { kind: 'none' };

export type SidebarSpec = { title: string; sub: string; block: SidebarBlock };
