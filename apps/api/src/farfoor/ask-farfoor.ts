// One message to Farfoor: moderation, then the model with its searches, then only the gifts
// that a search really returned.
import type { EntityManager } from '@mikro-orm/postgresql';
import type { Lang } from '../catalog/dto/lang.query.js';
import type { ProductSummaryResponse } from '../catalog/dto/responses.js';
import type { Product } from '../catalog/entities/index.js';
import { toProductSummary } from '../catalog/to-response.js';
import { cleanLine } from '../common/text.js';
import { type ChatModel, ChatModelError, type Turn, type Usage } from './chat-model.js';
import { MAX_GIFTS, MAX_REPLY_CHARACTERS, MAX_SEARCHES } from './farfoor-limits.js';
import { instructions } from './instructions.js';
import {
  describeGift,
  parseSearch,
  searchGifts,
  searchParameters,
  type TagSlugs,
  tagSlugs,
} from './search-gifts.js';

export interface Question {
  turns: Turn[];
  lang: Lang;
  safetyId: string | null;
}

export type Outcome = { usage: Usage } & (
  { type: 'answer'; reply: string; gifts: ProductSummaryResponse[] } | { type: 'cannot_help' }
);

export async function askFarfoor(
  em: EntityManager,
  model: ChatModel,
  { turns, lang, safetyId }: Question,
  signal: AbortSignal,
): Promise<Outcome> {
  const usage: Usage = { inputTokens: 0, outputTokens: 0 };
  // Earlier replies too: the page sends them, so anyone can write them.
  const texts = turns.map((turn) => turn.text);
  if (await model.isFlagged(texts, signal)) return { type: 'cannot_help', usage };

  const tags = await tagSlugs(em);
  const chat = model.startChat({
    instructions: instructions(lang),
    turns,
    searchParameters: searchParameters(tags),
    safetyId,
  });
  const found = new Map<string, Product>();
  let result: string | undefined;

  for (let searches = 0; ; searches += 1) {
    const maySearch = searches < MAX_SEARCHES;
    const step = await chat.next({ found: result, maySearch, signal });
    usage.inputTokens += step.usage.inputTokens;
    usage.outputTokens += step.usage.outputTokens;

    if (step.type === 'refused') return { type: 'cannot_help', usage };
    if (step.type === 'answer') {
      const gifts = [...new Set(step.slugs)]
        .flatMap((slug) => found.get(slug) ?? [])
        .slice(0, MAX_GIFTS)
        .map((product) => toProductSummary(product, lang));
      return { type: 'answer', reply: toReply(step.reply), gifts, usage };
    }
    if (!maySearch) throw new ChatModelError('too_many_searches');
    result = await runSearch(em, step.arguments, tags, lang, found);
  }
}

async function runSearch(
  em: EntityManager,
  asked: string,
  tags: TagSlugs,
  lang: Lang,
  found: Map<string, Product>,
): Promise<string> {
  const search = parseSearch(asked, tags);
  if (!search) return JSON.stringify({ error: 'The search could not be read.' });
  const products = await searchGifts(em, search);
  for (const product of products) found.set(product.slug, product);
  return JSON.stringify({ gifts: products.map((product) => describeGift(product, lang)) });
}

/** One line of plain text, short enough to be sent back with the next message. */
function toReply(text: string): string {
  const line = cleanLine(text);
  if (line === null) throw new ChatModelError('empty_answer');
  return [...line].slice(0, MAX_REPLY_CHARACTERS).join('').trim();
}
