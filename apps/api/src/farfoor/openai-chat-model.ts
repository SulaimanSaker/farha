import OpenAI from 'openai';
import { toResponseInputItems } from 'openai/lib/responses/ResponseInputItems.js';
import type { Response, ResponseInputItem } from 'openai/resources/responses/responses.js';
import {
  type Chat,
  type ChatModel,
  ChatModelError,
  type ChatStep,
  type NewChat,
  type NextStep,
  type Usage,
  type Writing,
  type Written,
} from './chat-model.js';

const MODEL = 'gpt-6-luna';
const MODERATION_MODEL = 'omni-moderation-latest';
/** For each call, reasoning included. */
const MAX_OUTPUT_TOKENS = 500;
// Given explicitly, so that OPENAI_BASE_URL cannot send shoppers' words elsewhere.
const API_URL = 'https://api.openai.com/v1';
const SEARCH_TOOL = 'search_gifts';

const ANSWER_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string', description: 'What Farfoor says to the shopper.' },
    gifts: {
      type: 'array',
      items: { type: 'string' },
      description: 'Slugs of the suggested gifts, from a search. Empty when suggesting none.',
    },
  },
  required: ['reply', 'gifts'],
  additionalProperties: false,
};

const CARD_MESSAGE_SCHEMA = {
  type: 'object',
  properties: { message: { type: 'string', description: 'The card message, on one line.' } },
  required: ['message'],
  additionalProperties: false,
};

export type ReasoningEffort = 'none' | 'low';

export class OpenAiChatModel implements ChatModel {
  private readonly client: OpenAI;
  private readonly effort: ReasoningEffort;

  constructor(
    apiKey: string,
    { baseURL = API_URL, effort = 'low' }: { baseURL?: string; effort?: ReasoningEffort } = {},
  ) {
    this.effort = effort;
    this.client = new OpenAI({
      apiKey,
      baseURL,
      // Each retry would cost again, while the shopper waits.
      maxRetries: 0,
      // So that OPENAI_LOG cannot write what a shopper typed.
      logLevel: 'off',
    });
  }

  async isFlagged(texts: string[], signal: AbortSignal): Promise<boolean> {
    try {
      const { results } = await this.client.moderations.create(
        { model: MODERATION_MODEL, input: texts },
        { signal },
      );
      // A text without a verdict has not been checked.
      if (results.length !== texts.length) throw new ChatModelError('moderation_incomplete');
      return results.some((result) => result.flagged);
    } catch (error) {
      throw toChatModelError(error, signal);
    }
  }

  startChat(chat: NewChat): Chat {
    const input: ResponseInputItem[] = chat.turns.map((turn) => ({
      role: turn.from === 'shopper' ? 'user' : 'assistant',
      content: turn.text,
    }));
    let callId = '';

    return {
      next: async ({ found, maySearch, signal }: NextStep): Promise<ChatStep> => {
        if (found !== undefined) {
          input.push({ type: 'function_call_output', call_id: callId, output: found });
        }
        const response = await this.ask(chat, input, maySearch, signal);
        try {
          // Reasoning items must go back with the search's result.
          input.push(...toResponseInputItems(response.output));
          const call = response.output.find((item) => item.type === 'function_call');
          callId = call?.call_id ?? '';
          return toStep(response, signal);
        } catch (error) {
          // A reply of a shape the SDK does not know is a failed answer too.
          throw toChatModelError(error, signal);
        }
      },
    };
  }

  async write({ instructions, input, safetyId, signal }: Writing): Promise<Written> {
    let response: Response;
    try {
      response = await this.client.responses.create(
        {
          model: MODEL,
          instructions,
          input,
          store: false,
          reasoning: { effort: this.effort },
          max_output_tokens: MAX_OUTPUT_TOKENS,
          text: {
            format: {
              type: 'json_schema',
              name: 'farfoor_card_message',
              schema: CARD_MESSAGE_SCHEMA,
              strict: true,
            },
          },
          ...(safetyId && { safety_identifier: safetyId }),
        },
        { signal },
      );
    } catch (error) {
      throw toChatModelError(error, signal);
    }
    try {
      return toWritten(response, signal);
    } catch (error) {
      throw toChatModelError(error, signal);
    }
  }

  private async ask(
    { instructions, searchParameters, safetyId }: NewChat,
    input: ResponseInputItem[],
    maySearch: boolean,
    signal: AbortSignal,
  ): Promise<Response> {
    try {
      return await this.client.responses.create(
        {
          model: MODEL,
          instructions,
          input,
          // Nothing of the conversation is kept as application state.
          store: false,
          reasoning: { effort: this.effort },
          max_output_tokens: MAX_OUTPUT_TOKENS,
          tools: [
            {
              type: 'function',
              name: SEARCH_TOOL,
              description: "Find gifts that are in stock in Farha's catalog.",
              parameters: searchParameters,
              strict: true,
            },
          ],
          tool_choice: maySearch ? 'auto' : 'none',
          parallel_tool_calls: false,
          text: {
            format: {
              type: 'json_schema',
              name: 'farfoor_answer',
              schema: ANSWER_SCHEMA,
              strict: true,
            },
          },
          ...(safetyId && { safety_identifier: safetyId }),
        },
        { signal },
      );
    } catch (error) {
      throw toChatModelError(error, signal);
    }
  }
}

const usageOf = (response: Response): Usage => ({
  inputTokens: response.usage?.input_tokens ?? 0,
  outputTokens: response.usage?.output_tokens ?? 0,
});

/** False when the provider's filter stopped the reply. Throws when it did not finish. */
function finished(response: Response, signal: AbortSignal): boolean {
  const reason = response.incomplete_details?.reason;
  if (reason === 'content_filter') return false;
  if (response.status !== 'completed') {
    const code = reason ? `incomplete_${reason}` : (response.error?.code ?? 'not_completed');
    throw toChatModelError({ code }, signal);
  }
  return true;
}

/** The text of the last message, or null when the model refused. */
function lastMessage(response: Response): string | null {
  // Only the last message: remarks can come before the answer.
  const content = response.output.findLast((item) => item.type === 'message')?.content ?? [];
  if (content.some((part) => part.type === 'refusal')) return null;
  return content.map((part) => (part.type === 'output_text' ? part.text : '')).join('');
}

function toStep(response: Response, signal: AbortSignal): ChatStep {
  const usage = usageOf(response);
  if (!finished(response, signal)) return { type: 'refused', usage };

  const call = response.output.find((item) => item.type === 'function_call');
  if (call) {
    if (call.name !== SEARCH_TOOL) throw new ChatModelError('unknown_tool');
    return { type: 'search', arguments: call.arguments, usage };
  }
  const text = lastMessage(response);
  if (text === null) return { type: 'refused', usage };
  return { type: 'answer', ...parseAnswer(text), usage };
}

function toWritten(response: Response, signal: AbortSignal): Written {
  const usage = usageOf(response);
  if (!finished(response, signal)) return { type: 'refused', usage };
  const text = lastMessage(response);
  if (text === null) return { type: 'refused', usage };
  const { message } = readJson(text) as { message?: unknown };
  if (typeof message !== 'string') throw new ChatModelError('unreadable_answer');
  return { type: 'text', text: message, usage };
}

function readJson(text: string): object {
  try {
    return (JSON.parse(text) as object | null) ?? {};
  } catch {
    throw new ChatModelError('unreadable_answer');
  }
}

function parseAnswer(text: string): { reply: string; slugs: string[] } {
  const { reply, gifts } = readJson(text) as { reply?: unknown; gifts?: unknown };
  if (typeof reply !== 'string' || !Array.isArray(gifts)) {
    throw new ChatModelError('unreadable_answer');
  }
  return { reply, slugs: gifts.filter((slug) => typeof slug === 'string') };
}

// Only a short identifier of what went wrong, never the provider's message.
function toChatModelError(error: unknown, signal: AbortSignal): ChatModelError {
  if (error instanceof ChatModelError) return error;
  if (signal.aborted) return new ChatModelError('timeout');
  const { code, type, status, name } = (error ?? {}) as Record<string, unknown>;
  const known = [code, type, status && `status_${String(status)}`, name].find(
    (value) => typeof value === 'string' && /^[\w.-]{1,60}$/.test(value),
  );
  return new ChatModelError(typeof known === 'string' ? known : 'unknown');
}
