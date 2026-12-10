// The language model for the browser tests. It exists only in test code, so that no
// browser test calls OpenAI. Needs "pnpm build".
//
// It searches once with no filters, then suggests the first two gifts found. Its reply
// says how many turns it was sent, so that a test can see the conversation arrive.
const usage = { inputTokens: 100, outputTokens: 10 };

const REPLIES = {
  en: (turns) => `Here are two ideas (${turns}).`,
  ar: (turns) => `إليك فكرتان (${turns}).`,
};

export const e2eChatModel = {
  async isFlagged() {
    return false;
  },

  startChat({ instructions, turns }) {
    const reply = instructions.includes('Arabic') ? REPLIES.ar : REPLIES.en;
    return {
      async next({ found }) {
        if (found === undefined) {
          const nothing = { recipient: null, occasion: null, mood: null, maxPriceAed: null };
          return { type: 'search', arguments: JSON.stringify(nothing), usage };
        }
        const slugs = (JSON.parse(found).gifts ?? []).slice(0, 2).map((gift) => gift.slug);
        return { type: 'answer', reply: reply(turns.length), slugs, usage };
      },
    };
  },
};
