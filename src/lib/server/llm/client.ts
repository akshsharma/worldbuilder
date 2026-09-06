/**
 * LLM layer — the only place the Anthropic SDK is imported.
 * Server-side only. Used for lore/NPC/encounter flavor text, never for maps.
 */
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { env } from '$env/dynamic/private';
import type { z } from 'zod';

export const DEFAULT_MODEL = 'claude-opus-5';

export class LlmUnavailableError extends Error {
	constructor() {
		super(
			'ANTHROPIC_API_KEY is not set. Add it to .env to enable generation; manual entry works without it.'
		);
		this.name = 'LlmUnavailableError';
	}
}

let client: Anthropic | undefined;

export function llmConfigured(): boolean {
	return Boolean(env.ANTHROPIC_API_KEY);
}

function getClient(): Anthropic {
	if (!env.ANTHROPIC_API_KEY) throw new LlmUnavailableError();
	client ??= new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
	return client;
}

export function modelId(): string {
	return env.ANTHROPIC_MODEL ?? DEFAULT_MODEL;
}

export type StructuredResult<T> = {
	value: T;
	model: string;
	usage: { input: number; output: number };
};

/**
 * One structured-output call. The response is validated against `schema`
 * before it is returned; a schema failure throws with the zod issues attached.
 */
export async function generateStructured<S extends z.ZodTypeAny>(opts: {
	system: string;
	prompt: string;
	schema: S;
	effort?: 'low' | 'medium' | 'high';
}): Promise<StructuredResult<z.infer<S>>> {
	const anthropic = getClient();
	const model = modelId();
	const response = await anthropic.messages.parse({
		model,
		max_tokens: 16000,
		system: [{ type: 'text', text: opts.system, cache_control: { type: 'ephemeral' } }],
		messages: [{ role: 'user', content: opts.prompt }],
		thinking: { type: 'adaptive' },
		output_config: { effort: opts.effort ?? 'medium', format: zodOutputFormat(opts.schema) }
	});
	if (response.stop_reason === 'refusal') {
		throw new Error(
			`The model declined this request${response.stop_details?.explanation ? `: ${response.stop_details.explanation}` : '.'}`
		);
	}
	if (response.parsed_output === null || response.parsed_output === undefined) {
		throw new Error('Model output failed schema validation.');
	}
	return {
		value: response.parsed_output,
		model,
		usage: { input: response.usage.input_tokens, output: response.usage.output_tokens }
	};
}

export { Anthropic };
