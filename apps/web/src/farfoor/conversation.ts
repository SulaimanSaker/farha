// The conversation as the form carries it. The page holds it, so whatever comes back is
// read as anything at all: what it can change is only the sender's own page.
import type { ProductSummary } from '../api/catalog';
import { MAX_MESSAGE_LENGTH } from '../cart/state';
import type { Locale } from '../i18n/config';
import { getDictionary } from '../i18n/dictionaries';
import { formatPrice, joinList } from '../i18n/format';
import {
  BUDGETS_AED,
  MAX_CHOICE_CHARACTERS,
  MAX_GIFTS,
  MAX_QUESTIONS,
  MAX_REPLY_CHARACTERS,
  MAX_SHOPPER_CHARACTERS,
  type Said,
  SENT_TURNS,
  type Typed,
} from './state';

const SLUG = /^[a-z0-9-]{1,255}$/;
// Our own pictures only, so that no other site's address is ever put in the page.
const IMAGE_PATH = /^\/images\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\.(?:svg|png|jpg|webp)$/;
const MAX_NAME_CHARACTERS = 200;

const LINE_BREAKS_AND_TABS = /[\t\n\v\f\r\u0085\u2028\u2029]+/g;
const UNPRINTABLE = /[\p{Cc}\p{Cs}]/gu;

// Invisible formatting characters stay inside a text, as emoji and Arabic use them, but a
// text of nothing else is empty.
const NOTHING_TO_SEE = /^[\p{Cf}\s]*$/u;

/** One line of printable characters, or nothing, as the API cleans it. */
export function cleanLine(text: string): string {
  const cleaned = text.replace(LINE_BREAKS_AND_TABS, ' ').replace(UNPRINTABLE, '').trim();
  return NOTHING_TO_SEE.test(cleaned) ? '' : cleaned;
}

/** Counted as the API counts, where an emoji is not two characters. */
export const countCharacters = (text: string): number => [...text].length;

/**
 * A card message as the gift box keeps it, or null when the box would change or refuse
 * it: one line of printable characters, at most 120.
 */
export function asCardMessage(text: string): string | null {
  const trimmed = text.trim();
  const line = cleanLine(trimmed);
  if (!line || line !== trimmed) return null;
  return countCharacters(line) <= MAX_MESSAGE_LENGTH ? line : null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isText = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.length > 0 && countCharacters(value) <= max;

/** A gift as a card shows it, or null when anything about it is not as the API sends it. */
export function readGift(value: unknown): ProductSummary | null {
  if (!isRecord(value)) return null;
  const { slug, name, priceFils, image, inStock } = value;
  if (typeof slug !== 'string' || !SLUG.test(slug)) return null;
  if (!isText(name, MAX_NAME_CHARACTERS) || typeof inStock !== 'boolean') return null;
  if (!Number.isSafeInteger(priceFils) || (priceFils as number) < 0) return null;
  const picture =
    isRecord(image) &&
    typeof image['path'] === 'string' &&
    IMAGE_PATH.test(image['path']) &&
    typeof image['alt'] === 'string' &&
    countCharacters(image['alt']) <= MAX_NAME_CHARACTERS
      ? { path: image['path'], alt: image['alt'] }
      : null;
  return { slug, name, priceFils: priceFils as number, image: picture, inStock };
}

/** Up to three gifts, leaving out any that cannot be read. */
export function readGifts(value: unknown): ProductSummary[] {
  if (!Array.isArray(value)) return [];
  return value
    .map(readGift)
    .filter((gift) => gift !== null)
    .slice(0, MAX_GIFTS);
}

function readSaid(value: unknown): Said | null {
  if (!isRecord(value)) return null;
  const { from, text, gifts } = value;
  if (from === 'shopper') {
    return isText(text, MAX_SHOPPER_CHARACTERS) ? { from, text, gifts: [] } : null;
  }
  if (from === 'farfoor' && isText(text, MAX_REPLY_CHARACTERS)) {
    return { from, text, gifts: readGifts(gifts) };
  }
  return null;
}

/** The conversation the form sent back, or a new one when it cannot all be read. */
export function readConversation(raw: string): Said[] {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(value) || value.length > MAX_QUESTIONS * 2) return [];
  const conversation = value.map(readSaid);
  return conversation.every((said) => said !== null) ? conversation : [];
}

const choice = (value: string) => {
  const cleaned = cleanLine(value);
  return countCharacters(cleaned) <= MAX_CHOICE_CHARACTERS ? cleaned : '';
};

const budgetAed = (value: string) => BUDGETS_AED.find((budget) => String(budget) === value);

/**
 * The shopper's message: the quick choices, which only the first message has, then what
 * was typed. Empty when there is neither.
 */
export function composeQuestion(typed: Typed, withChoices: boolean, locale: Locale): string {
  const text = getDictionary(locale);
  const parts: string[] = [];
  if (withChoices) {
    const recipient = choice(typed.recipient);
    const occasion = choice(typed.occasion);
    const budget = budgetAed(typed.budget);
    if (recipient) parts.push(text.farfoorQuestionFor.replace('{value}', recipient));
    if (occasion) parts.push(text.farfoorQuestionOccasion.replace('{value}', occasion));
    if (budget) {
      const price = formatPrice(budget * 100, locale);
      parts.push(text.farfoorQuestionBudget.replace('{price}', price));
    }
  }
  const written = cleanLine(typed.text);
  if (written) parts.push(written);
  return joinList(parts, locale);
}

/** The last turns, as the API takes them: the new question last. */
export const turnsToSend = (conversation: Said[], question: string) =>
  [...conversation, { from: 'shopper', text: question }]
    .slice(-SENT_TURNS)
    .map(({ from, text }) => ({ from, text }));
