// Everything the shop asks of the language model. Tests put a stand-in here, so none of
// them calls OpenAI.

export const SPEAKERS = ['shopper', 'farfoor'] as const;

export interface Turn {
  from: (typeof SPEAKERS)[number];
  text: string;
}

export interface NewChat {
  instructions: string;
  turns: Turn[];
  /** The JSON schema of what a search may ask for. */
  searchParameters: Record<string, unknown>;
  /** A one-way mark of the visitor, for the provider to recognise misuse. */
  safetyId: string | null;
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
}

export type ChatStep = { usage: Usage } & (
  | { type: 'search'; arguments: string }
  | { type: 'answer'; reply: string; slugs: string[] }
  | { type: 'refused' }
);

export interface NextStep {
  /** The result of the search the last step asked for. */
  found?: string;
  maySearch: boolean;
  signal: AbortSignal;
}

export interface Chat {
  next(step: NextStep): Promise<ChatStep>;
}

export interface ChatModel {
  /** Whether moderation objects to any of the texts. */
  isFlagged(texts: string[], signal: AbortSignal): Promise<boolean>;
  startChat(chat: NewChat): Chat;
}

/**
 * A failed request to the model. The provider's own message is left behind, because it can
 * quote what was sent, keys included.
 */
export class ChatModelError extends Error {
  constructor(readonly code: string) {
    super('A request to the language model failed');
  }
}
