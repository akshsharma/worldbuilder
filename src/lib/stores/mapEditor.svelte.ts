/** Shared state between a map editor page and the sidebar's Tools block. */
export type HexTool = 'select' | 'paint' | 'river' | 'erase' | 'settlement' | 'measure';
export type TownTool = 'select' | 'add-plot' | 'add-road' | 'erase';
export type BuildingTool = 'select' | 'add-door' | 'erase';

type State = {
	tool: string;
	paintBiome: string;
	params: Record<string, number | string | boolean>;
	seed: number;
	dirty: boolean;
	info: string;
	onReroll?: () => void;
	onSave?: () => void;
	onParamsChange?: () => void;
};

const state = $state<State>({
	tool: 'select',
	paintBiome: 'forest',
	params: {},
	seed: 0,
	dirty: false,
	info: ''
});

export const mapEditor = state;

export function resetMapEditor(partial: Partial<State>) {
	state.tool = partial.tool ?? 'select';
	state.paintBiome = partial.paintBiome ?? 'forest';
	state.params = partial.params ?? {};
	state.seed = partial.seed ?? 0;
	state.dirty = false;
	state.info = partial.info ?? '';
	state.onReroll = partial.onReroll;
	state.onSave = partial.onSave;
	state.onParamsChange = partial.onParamsChange;
}
