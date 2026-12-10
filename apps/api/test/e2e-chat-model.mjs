// The language model for the browser tests. It exists only in test code, so that no
// browser test calls OpenAI. Needs "pnpm build".
//
// It searches once with no filters, then suggests the first two gifts found. Its reply
// says how many turns it was sent, so that a test can see the conversation arrive. A card
// message names the gift it was asked about, and how many it has written, so that each
// differs.
const usage = { inputTokens: 100, outputTokens: 10 };

const REPLIES = {
  en: (turns) => `Here are two ideas (${turns}).`,
  ar: (turns) => `إليك فكرتان (${turns}).`,
};

const CARDS = {
  en: (gift, count) => `Enjoy your ${gift}! (${count})`,
  ar: (gift, count) => `استمتع بهديتك: ${gift} (${count})`,
};
let cardsWritten = 0;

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

  async write({ instructions, input }) {
    const card = instructions.includes('Arabic') ? CARDS.ar : CARDS.en;
    const gift = input.split('\n')[0].replace('Gift: ', '');
    cardsWritten += 1;
    return { type: 'text', text: card(gift, cardsWritten), usage };
  },
};
