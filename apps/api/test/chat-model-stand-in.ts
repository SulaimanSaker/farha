// The language model for tests: answers as each test says, and keeps what it was asked.
// No test reaches OpenAI.
import {
  type Chat,
  type ChatModel,
  ChatModelError,
  type ChatStep,
  type NewChat,
  type NextStep,
} from '../src/farfoor/chat-model.js';

const usage = { inputTokens: 100, outputTokens: 10 };

export const search = (asked: object | string = {}): ChatStep => ({
  type: 'search',
  arguments:
    typeof asked === 'string'
      ? asked
      : JSON.stringify({
          recipient: null,
          occasion: null,
          mood: null,
          maxPriceAed: null,
          ...asked,
        }),
  usage,
});

export const answer = (reply: string, slugs: string[] = []): ChatStep => ({
  type: 'answer',
  reply,
  slugs,
  usage,
});

export const refusal = (): ChatStep => ({ type: 'refused', usage });

export class ChatModelStandIn implements ChatModel {
  readonly moderated: string[][] = [];
  readonly chats: NewChat[] = [];
  readonly steps: NextStep[] = [];
  /** The steps to give, in turn. The last one is repeated. */
  script: ChatStep[] = [answer('Hello!')];
  flagged = false;
  moderationFails = false;
  /** While set, every step fails with it. */
  failure: string | null = null;
  /** While true, no step is given until the caller stops waiting. */
  silent = false;

  reset(): void {
    this.moderated.length = 0;
    this.chats.length = 0;
    this.steps.length = 0;
    this.script = [answer('Hello!')];
    this.flagged = false;
    this.moderationFails = false;
    this.failure = null;
    this.silent = false;
  }

  /** What the last search gave the model. */
  get found(): {
    gifts?: { slug: string; priceAed: string; name: string; description: string }[];
    error?: string;
  } {
    return JSON.parse(this.steps.findLast((step) => step.found)?.found ?? '{}') as object;
  }

  async isFlagged(texts: string[]): Promise<boolean> {
    this.moderated.push(texts);
    if (this.moderationFails) throw new ChatModelError('status_500');
    return this.flagged;
  }

  startChat(chat: NewChat): Chat {
    this.chats.push(chat);
    let given = 0;
    return {
      next: async (step) => {
        this.steps.push(step);
        if (this.failure) throw new ChatModelError(this.failure);
        if (this.silent) {
          await new Promise((resolve) => step.signal.addEventListener('abort', resolve));
          throw new ChatModelError('timeout');
        }
        const next = this.script[Math.min(given, this.script.length - 1)];
        given += 1;
        return next as ChatStep;
      },
    };
  }
}
